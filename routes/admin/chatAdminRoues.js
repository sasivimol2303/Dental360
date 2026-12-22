const express = require('express');
const router = express.Router();
const Chat = require('../../models/Chat'); // Import the Chat model
const Notification = require('../../models/Notification'); // Import the Notification model
const { ensureAuthenticated, isAdmin } = require('../../middlewares/authMiddleware');
const db = require('../../routes/db-config');
const moment = require('moment');
const upload = require('./adminUploadMiddleware');

// Admin chat interface
router.get('/adminChat', isAdmin, async (req, res) => {
    try {
        const chats = await Chat.getChatsForAdmin();
        
        // Add relative time for each chat
        const chatMessages = chats.map(chat => {
            const created = moment(chat.created_at);
            return {
                ...chat,
                relativeTime: created.fromNow()
            };
        });
        
        res.render('adminChat', { 
            user: req.session.user,
            chatMessages
        });
    } catch (error) {
        console.error('Error loading admin chat:', error);
        res.status(500).send('Error loading chat data');
    }
});

// Search users in chat
router.get('/adminChat/search', isAdmin, async (req, res) => {
    try {
        const searchQuery = req.query.query;
        
        if (!searchQuery) {
            return res.redirect('/adminChat');
        }
        
        const chats = await Chat.searchChatsBySenderName(searchQuery);
        
        // Add relative time for each chat
        const chatMessages = chats.map(chat => {
            const created = moment(chat.created_at);
            return {
                ...chat,
                relativeTime: created.fromNow()
            };
        });
        
        res.render('adminChat', { 
            user: req.session.user,
            chatMessages,
            searchQuery,
            isSearchResults: true
        });
    } catch (error) {
        console.error('Error searching chats:', error);
        res.status(500).send('Error searching chat data');
    }
});

// Chat with specific user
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

// API endpoint to get chat notifications
router.get('/api/admin/notifications/chat', isAdmin, async (req, res) => {
    try {
        const adminId = req.session.user.id;
        
        // Get unread notifications related to chat
        const [chatNotifications] = await db.execute(`
            SELECT n.*, u.name as sender_name, u.username as sender_username, u.image as sender_image
            FROM notifications n
            LEFT JOIN users u ON n.sender_id = u.id
            WHERE n.user_id = ? 
            AND n.title LIKE '%แชท%'
            AND n.deleted_at IS NULL
            ORDER BY n.sent_at DESC
            LIMIT 20
        `, [adminId]);
        
        // Get count of unread notifications
        const [unreadResult] = await db.execute(`
            SELECT COUNT(*) as count
            FROM notifications
            WHERE user_id = ?
            AND is_read = 0
            AND deleted_at IS NULL
        `, [adminId]);
        
        const unreadCount = unreadResult[0].count;
        
        // Process notifications with relative times
        const notifications = chatNotifications.map(notification => {
            return {
                ...notification,
                timeElapsed: moment(notification.sent_at).fromNow()
            };
        });
        
        res.json({
            success: true,
            notifications,
            unreadCount
        });
    } catch (error) {
        console.error('Error fetching chat notifications:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch chat notifications'
        });
    }
});

// Mark a notification as read
router.post('/api/admin/notifications/read', isAdmin, async (req, res) => {
    try {
        const { notificationId } = req.body;
        
        if (!notificationId) {
            return res.status(400).json({
                success: false,
                message: 'Notification ID is required'
            });
        }
        
        await Notification.markAsRead(notificationId);
        
        res.json({
            success: true,
            message: 'Notification marked as read'
        });
    } catch (error) {
        console.error('Error marking notification as read:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to mark notification as read'
        });
    }
});

// Add upload endpoint for admin chat images
router.post('/api/admin/chat/upload-image', isAdmin, upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No image uploaded' });
        }

        // Create relative path to image for storing in database
        const imagePath = `/${req.file.destination}/${req.file.filename}`;
        
        // Ensure the path is correctly formatted
        const formattedPath = imagePath.replace(/\\/g, '/');
        
        // Log successful upload
        console.log('Admin image uploaded successfully:', formattedPath);
        
        res.json({ 
            success: true, 
            message: 'Image uploaded successfully', 
            imageUrl: formattedPath 
        });
    } catch (error) {
        console.error('Error uploading admin image:', error);
        res.status(500).json({ success: false, message: 'Image upload failed: ' + error.message });
    }
});

module.exports = router;

