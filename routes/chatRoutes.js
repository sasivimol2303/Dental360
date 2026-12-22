const express = require('express');
const router = express.Router();
const Chat = require('../models/Chat');
const Notification = require('../models/Notification'); 
const { ensureAuthenticated } = require('../middlewares/authMiddleware');
const mysql = require('mysql2/promise');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = 'uploads/chat_images';
        
        // Create directory if it doesn't exist
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        // Create unique filename with timestamp and random string
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

// File filter to only allow image files
const fileFilter = (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else {
        cb(new Error('Only image files are allowed!'), false);
    }
};

const upload = multer({ 
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    }
});

// Route to render chat page - remove ensureAuthenticated middleware
router.get('/chat', async (req, res) => {
    try {
        // Check if user is authenticated
        const isAuthenticated = req.session.user ? true : false;
        
        if (isAuthenticated) {
            const userId = req.session.user.id;
            
            // Get user information with proper image path
            let user = req.session.user;
            
            // Ensure user image path is correctly formatted
            if (user && user.image) {
                // If user image doesn't start with '/' and isn't an absolute URL, add '/'
                if (!user.image.startsWith('/') && !user.image.startsWith('http')) {
                    user.image = '/' + user.image;
                }
            } else if (user) {
                // Set default image if none is provided
                user.image = user.image || '/uploads/default-user.png';
            }
            
            // Get all notifications for this user with proper formatting
            const notifications = await Notification.getByUserId(userId);
            
            // Process notifications to add formatted timestamps
            const processedNotifications = notifications.map(notification => {
                const sent_at = new Date(notification.sent_at);
                const now = new Date();
                const diffTime = Math.abs(now - sent_at);
                const diffMinutes = Math.floor(diffTime / (1000 * 60));
                const diffHours = Math.floor(diffTime / (1000 * 60 * 60));
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                
                // Add formatted timestamp
                if (diffMinutes < 60) {
                    notification.timeAgo = `${diffMinutes} นาทีที่แล้ว`;
                } else if (diffHours < 24) {
                    notification.timeAgo = `${diffHours} ชั่วโมงที่แล้ว`;
                } else {
                    notification.timeAgo = `${diffDays} วันที่แล้ว`;
                }
                
                return notification;
            });

            // Get unread notifications for count
            const unreadNotifications = await Notification.getUnreadByUserId(userId);
            const notificationCount = unreadNotifications.length;
            
            // Get unread chat messages count
            const unreadCount = await Chat.getUnreadMessagesCount(userId);

            // Store notification count in session
            req.session.notificationCount = notificationCount;
            
            // Save session before rendering
            await new Promise((resolve, reject) => {
                req.session.save(err => {
                    if (err) {
                        console.error('Error saving session:', err);
                    }
                    resolve();
                });
            });
            
            res.render('chat', { 
                user: user,
                title: 'Chat with Admin',
                notifications: processedNotifications,
                notificationCount: notificationCount,
                unreadChatCount: unreadCount || 0,
                isAuthenticated: true,
                messages: req.flash()
            });
        } else {
            // For non-authenticated users, render the chat page but with isAuthenticated set to false
            // This will trigger the Authentication Modal in the frontend
            res.render('chat', { 
                user: {},
                title: 'Chat with Admin',
                notifications: [],
                notificationCount: 0,
                unreadChatCount: 0,
                isAuthenticated: false,
                messages: req.flash()
            });
        }
    } catch (error) {
        console.error('Error fetching data for chat page:', error);
        
        // Even in error case, try to provide notification count if available in session
        const notificationCount = req.session.notificationCount || 0;
        const isAuthenticated = req.session.user ? true : false;
        
        res.render('chat', { 
            user: req.session.user || {},
            title: 'Chat with Admin',
            notifications: [],
            notificationCount: notificationCount,
            unreadChatCount: 0,
            isAuthenticated: isAuthenticated,
            messages: req.flash()
        });
    }
});

// Keep ensureAuthenticated middleware for API routes
router.get('/api/chat/history', ensureAuthenticated, async (req, res) => {
    try {
        const userId = req.session.user.id;
        const messages = await Chat.getMessagesBySenderId(userId);
        
        // Map messages to have the processed text and image URL
        const processedMessages = messages.map(msg => {
            let messageText = msg.message || '';
            let imageUrl = null;
            
            // Extract image URL if present in message text
            const imgMatch = messageText.match(/\[Image:\s*([^\]]+)\]/);
            if (imgMatch && imgMatch[1]) {
                imageUrl = imgMatch[1].trim();
                messageText = messageText.replace(/\[Image:\s*[^\]]+\]/, '').trim();
            }
            
            return {
                ...msg,
                message: messageText,
                image_url: imageUrl,
                read: msg.is_read === 1
            };
        });
        
        res.json({ success: true, messages: processedMessages });
    } catch (error) {
        console.error('Error fetching chat history:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch chat history' });
    }
});

// Route to upload chat image
router.post('/api/chat/upload-image', ensureAuthenticated, upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No image uploaded' });
        }

        // Create relative path to image for storing in database
        const imagePath = `/${req.file.destination}/${req.file.filename}`;
        
        // Ensure the path is correctly formatted
        const formattedPath = imagePath.replace(/\\/g, '/');
        
        // Log successful upload
        console.log('Image uploaded successfully:', formattedPath);
        
        res.json({ 
            success: true, 
            message: 'Image uploaded successfully', 
            imageUrl: formattedPath 
        });
    } catch (error) {
        console.error('Error uploading image:', error);
        res.status(500).json({ success: false, message: 'Image upload failed' });
    }
});

// Add a new route for admin image uploads
router.post('/api/admin/chat/upload-image', ensureAuthenticated, upload.single('image'), async (req, res) => {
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
        console.error('Error uploading image:', error);
        res.status(500).json({ success: false, message: 'Image upload failed' });
    }
});

module.exports = router;
