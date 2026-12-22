const express = require('express');
const router = express.Router();
const Chat = require('../../models/Chat');
const Notification = require('../../models/Notification');
const db = require('../../routes/db-config');
const { ensureAuthenticated, isAdmin } = require('../../middlewares/authMiddleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for image uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = 'public/uploads/chat';
        // Create directory if it doesn't exist
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, 'chat-' + uniqueSuffix + ext);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: function (req, file, cb) {
        const allowedTypes = /jpeg|jpg|png|gif/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (extname && mimetype) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files are allowed!'));
        }
    }
});

// Get chat with specific user
router.get('/adminChatID', isAdmin, async (req, res) => {
    try {
        const senderId = req.query.senderId;
        
        if (!senderId) {
            return res.redirect('/adminChat');
        }
        
        // Get messages with this user
        const messages = await Chat.getMessagesBySenderId(senderId);
        
        // Get user info
        const [userRows] = await db.execute('SELECT * FROM users WHERE id = ?', [senderId]);
        const user = userRows.length > 0 ? userRows[0] : null;
        
        // Mark messages as read
        await Chat.markMessagesAsRead(senderId, req.session.user.id);
        
        // *NEW* Mark all notifications from this user as read
        try {
            const [result] = await db.execute(
                `UPDATE notifications 
                 SET is_read = 1 
                 WHERE user_id = ? AND sender_id = ? AND is_read = 0`,
                [req.session.user.id, senderId]
            );
            
            console.log(`Marked ${result.affectedRows} notifications as read`);
            
            // Get Socket.io instance
            const io = req.app.get('io');
            if (io) {
                // Emit event to reset notification counter for all admins
                io.to('admin_room').emit('resetUserNotifications', { 
                    userId: senderId 
                });
            }
        } catch (error) {
            console.error('Error marking notifications as read:', error);
        }
        
        res.render('adminChatWithUser', {
            admin: req.session.user,
            user: user,
            messages: messages,
            senderId
        });
    } catch (error) {
        console.error('Error loading user chat:', error);
        res.status(500).send('Error loading chat data');
    }
});

// Send message from admin to user
router.post('/send-message', isAdmin, async (req, res) => {
    try {
        const { receiverId, message } = req.body;
        
        if (!receiverId || !message) {
            return res.status(400).json({
                success: false,
                message: 'Receiver ID and message are required'
            });
        }
        
        const admin = req.session.user;
        
        // Create chat message
        const chatData = {
            sender_id: admin.id,
            sender_username: admin.username,
            receiver_id: receiverId,
            receiver_type: 'user', // Message from admin to user
            message: message
        };
        
        const result = await Chat.createChat(chatData);
        
        // Create notification for the user
        try {
            // Get the admin's image
            const [adminInfo] = await db.execute('SELECT image FROM users WHERE id = ?', [admin.id]);
            const adminImage = adminInfo.length > 0 ? adminInfo[0].image : '/uploads/default-user.png';
            
            // Create notification
            await Notification.createAdminToUserChatNotification({
                userId: receiverId,
                adminId: admin.id,
                adminName: admin.name || admin.username,
                message: message,
                adminImage: adminImage,
                chatId: result.id
            });
            
            // Send real-time notification via socket
            const io = req.app.get('io');
            if (io) {
                io.to(`user_${receiverId}`).emit('newAdminChatNotification', {
                    id: result.id,
                    senderId: admin.id,
                    senderName: admin.name || admin.username,
                    senderImage: adminImage,
                    message: message,
                    timestamp: new Date()
                });
            }
        } catch (notifError) {
            console.error('Error creating notification:', notifError);
            // Continue execution even if notification creation fails
        }
        
        res.json({
            success: true,
            message: 'Message sent successfully',
            data: result
        });
    } catch (error) {
        console.error('Error sending message:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send message: ' + error.message
        });
    }
});

// Upload image for chat
router.post('/api/chat/upload-image', isAdmin, upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No image uploaded'
            });
        }
        
        // Return the image URL
        const imageUrl = `/uploads/chat/${req.file.filename}`;
        
        res.json({
            success: true,
            message: 'Image uploaded successfully',
            imageUrl: imageUrl
        });
    } catch (error) {
        console.error('Error uploading image:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to upload image: ' + error.message
        });
    }
});

// Mark messages as read by admin
router.post('/mark-messages-read', isAdmin, async (req, res) => {
    try {
        const { userId } = req.body;
        const adminId = req.session.user.id;
        
        if (!userId) {
            return res.status(400).json({
                success: false,
                message: 'User ID is required'
            });
        }
        
        const affectedRows = await Chat.markMessagesAsRead(userId, adminId);
        
        res.json({
            success: true,
            message: `${affectedRows} messages marked as read`,
            count: affectedRows
        });
    } catch (error) {
        console.error('Error marking messages as read:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to mark messages as read: ' + error.message
        });
    }
});

// Add new endpoint for users marking admin messages as read
router.post('/api/chat/mark-admin-messages-read', async (req, res) => {
    try {
        const { userId } = req.body;
        
        if (!userId) {
            return res.status(400).json({
                success: false,
                message: 'User ID is required'
            });
        }
        
        // Get the admin IDs to notify about read messages
        const [adminRows] = await db.execute('SELECT id FROM users WHERE role = "admin"');
        const adminIds = adminRows.map(row => row.id);
        
        // Mark messages from admin to this user as read
        const query = `
            UPDATE chats 
            SET is_read = true 
            WHERE receiver_id = ? 
            AND receiver_type = 'user' 
            AND is_read = false
        `;
        const [result] = await db.execute(query, [userId]);
        
        // Notify admins via Socket.io
        const io = req.app.get('io');
        if (io && result.affectedRows > 0) {
            adminIds.forEach(adminId => {
                io.to(`admin_${adminId}`).emit('userReadMessages', {
                    userId: userId,
                    count: result.affectedRows
                });
            });
        }
        
        res.json({
            success: true,
            message: `${result.affectedRows} messages marked as read`,
            count: result.affectedRows
        });
    } catch (error) {
        console.error('Error marking admin messages as read:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to mark messages as read: ' + error.message
        });
    }
});

module.exports = router;
