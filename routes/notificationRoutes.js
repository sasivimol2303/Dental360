const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { ensureAuthenticated } = require('../middlewares/authMiddleware');
const db = require('../routes/db-config');

// Handle regular notification viewing - determine appropriate redirect
router.get('/notification/:id', ensureAuthenticated, async (req, res) => {
    try {
        const notificationId = req.params.id;
        const userId = req.session.user.id;
        const notification = await Notification.getById(notificationId);
        
        if (!notification) {
            req.flash('error', 'ไม่พบการแจ้งเตือนที่คุณเลือก');
            return res.redirect('/notificationAll');
        }
        
        // Mark notification as read
        await Notification.markAsRead(notificationId);
        
        // Update notification count in session
        const unreadNotifications = await Notification.getUnreadByUserId(userId);
        req.session.notificationCount = unreadNotifications.length;
        
        // Save session before redirecting
        req.session.save(err => {
            if (err) console.error('Error saving session:', err);
            
            // Check notification type and redirect accordingly
            if (Notification.isChatNotification(notification)) {
                // Chat notifications redirect to chat page
                res.redirect('/chat');
            } else if (notification.type === 'admin_announcement') {
                // Admin announcements go to detail page
                res.redirect(`/notification/detail/${notificationId}`);
            } else {
                // All other notifications go to detail page by default
                res.redirect(`/notification/detail/${notificationId}`);
            }
        });
    } catch (error) {
        console.error('Error handling notification:', error);
        req.flash('error', 'เกิดข้อผิดพลาดในการแสดงการแจ้งเตือน');
        res.status(500).redirect('/notificationAll');
    }
});

// Add route to view notification details with improved styling
router.get('/notification/detail/:id', ensureAuthenticated, async (req, res) => {
    try {
        const notificationId = req.params.id;
        const userId = req.session.user.id;
        const notification = await Notification.getById(notificationId);
        
        if (!notification) {
            req.flash('error', 'ไม่พบการแจ้งเตือนที่คุณเลือก');
            return res.redirect('/notificationAll');
        }
        
        // Mark as read if it isn't already
        if (!notification.is_read) {
            await Notification.markAsRead(notificationId);
            
            // Update notification count
            const unreadNotifications = await Notification.getUnreadByUserId(userId);
            req.session.notificationCount = unreadNotifications.length;
        }
        
        // Get sender info if available
        let sender = null;
        if (notification.sender_id) {
            try {
                const [senderResult] = await db.query(
                    'SELECT id, name, username, image, role FROM users WHERE id = ?', 
                    [notification.sender_id]
                );
                
                if (senderResult && senderResult.length > 0) {
                    sender = senderResult[0];
                    
                    // Ensure image path is correctly formatted
                    if (sender.image) {
                        // If image doesn't start with '/' and isn't an absolute URL, add '/'
                        if (!sender.image.startsWith('/') && !sender.image.startsWith('http')) {
                            sender.image = '/' + sender.image;
                        }
                    } else {
                        // Set default image if none is provided
                        sender.image = '/uploads/default-user.png';
                    }
                }
            } catch (err) {
                console.log('Error fetching sender info:', err.message);
            }
        }
        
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
        
        // Get fresh notifications for the sidebar
        const notifications = await Notification.getByUserId(userId);
        const notificationCount = notifications.filter(n => !n.is_read).length;
        
        // Update session notification count
        req.session.notificationCount = notificationCount;
        
        // Determine notification type for UI customization
        let notificationType = 'general';
        
        if (Notification.isChatNotification(notification)) {
            notificationType = 'chat';
        } else if (notification.title.includes('แอดมิน') || (sender && sender.role === 'admin')) {
            notificationType = 'admin';
        } else if (notification.title.includes('ระบบ')) {
            notificationType = 'system';
        }
        
        res.render('notificationDetail', { 
            notification,
            user: user,
            sender: sender,
            notifications: notifications,
            notificationType: notificationType,
            notificationCount: notificationCount,
            isAuthenticated: true,
            messages: req.flash()
        });
    } catch (error) {
        console.error('Error displaying notification detail:', error);
        req.flash('error', 'เกิดข้อผิดพลาดในการแสดงรายละเอียดการแจ้งเตือน');
        res.status(500).redirect('/map1');
    }
});

// Handle chat notification - redirect to chat and mark as read
router.get('/chat-notification/:id', ensureAuthenticated, async (req, res) => {
    try {
        const notificationId = req.params.id;
        const userId = req.session.user.id;
        
        // Get notification details before marking as read
        const notification = await Notification.getById(notificationId);
        
        if (!notification) {
            req.flash('error', 'ไม่พบการแจ้งเตือนแชทที่คุณเลือก');
            return res.redirect('/notificationAll');
        }
        
        // Mark this specific notification as read
        await Notification.markAsRead(notificationId);
        
        // Also mark all other chat notifications as read
        await Notification.markChatNotificationsAsRead(userId);
        
        // Get updated notification count after marking as read
        const unreadNotifications = await Notification.getUnreadByUserId(userId);
        req.session.notificationCount = unreadNotifications.length;
        
        // Find sender profile info if this is a chat notification and sender_id exists
        if (notification && notification.sender_id) {
            try {
                // Get the sender's profile image to display in chat
                const [senderResult] = await db.query(
                    'SELECT id, name, username, image, role FROM users WHERE id = ?', 
                    [notification.sender_id]
                );
                
                // Only store sender info if query returns data
                if (senderResult && senderResult.length > 0) {
                    // Store sender info in session for use in chat page
                    req.session.currentChatSender = {
                        id: notification.sender_id,
                        name: senderResult[0].name || senderResult[0].username,
                        image: senderResult[0].image || '/uploads/default-user.png',
                        role: senderResult[0].role
                    };
                }
            } catch (err) {
                // Log error but don't fail the request
                console.error('Error getting sender info:', err);
            }
        }
        
        // Save session changes
        req.session.save(err => {
            if (err) console.error('Error saving session:', err);
            // Redirect to chat page
            res.redirect('/chat');
        });
    } catch (error) {
        console.error('Error handling chat notification:', error);
        req.flash('error', 'เกิดข้อผิดพลาดในการเข้าสู่ห้องแชท');
        res.status(500).redirect('/chat');
    }
});

// New route to mark all chat notifications as read
router.post('/chat-notification/mark-all-read', ensureAuthenticated, async (req, res) => {
    try {
        const userId = req.session.user.id;
        
        // Get unread chat notification count before marking as read
        const unreadNotifications = await Notification.getUnreadByUserId(userId);
        const chatNotifications = unreadNotifications.filter(notification => 
            Notification.isChatNotification(notification)
        );
        const unreadCount = chatNotifications.length;
        
        // Mark all chat notifications as read
        await Notification.markChatNotificationsAsRead(userId);
        
        res.json({
            success: true, 
            message: 'All chat notifications marked as read',
            reducedCount: unreadCount
        });
    } catch (error) {
        console.error('Error marking chat notifications as read:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to mark chat notifications as read'
        });
    }
});

// Enhanced Admin route to create notification for all users
router.post('/admin/create-notification', ensureAuthenticated, async (req, res) => {
    try {
        const { title, message, image_url, type } = req.body;
        
        // Verify user is admin
        if (!req.session.user || req.session.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'เฉพาะแอดมินเท่านั้นที่สามารถสร้างการแจ้งเตือนได้'
            });
        }
        
        // Set notification type - default to admin_announcement if not specified
        const notificationType = type || 'admin_announcement';
        
        // Store admin info as sender
        const adminId = req.session.user.id;
        const adminName = req.session.user.name || req.session.user.username;
        
        // Save notification for all users
        await Notification.saveForAllUsers({
            title, 
            message, 
            image_url,
            type: notificationType,
            sender_id: adminId,
            sender_name: adminName
        });
        
        // Send real-time notification to all connected users via socket.io
        if (req.app.get('io')) {
            const io = req.app.get('io');
            io.emit('newAdminNotification', {
                title,
                message,
                image_url,
                type: notificationType,
                sender: {
                    id: adminId,
                    name: adminName
                },
                timestamp: new Date()
            });
        }
        
        res.json({
            success: true, 
            message: 'การแจ้งเตือนถูกส่งให้ผู้ใช้ทุกคนแล้ว'
        });
    } catch (error) {
        console.error('Error creating notification:', error);
        res.status(500).json({
            success: false,
            message: 'เกิดข้อผิดพลาดในการสร้างการแจ้งเตือน'
        });
    }
});

// Add route to view all notifications
router.get('/notificationAll', ensureAuthenticated, async (req, res) => {
    try {
        const userId = req.session.user.id;
        
        // Get all notifications for this user
        const notifications = await Notification.getByUserId(userId);
        
        // Get unread notifications count
        const unreadNotifications = await Notification.getUnreadByUserId(userId);
        req.session.notificationCount = unreadNotifications.length;

        // Format timestamps for each notification
        const formattedNotifications = notifications.map(notification => ({
            ...notification,
            formattedDate: new Date(notification.sent_at).toLocaleString('th-TH', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            })
        }));

        res.render('notificationAll', {
            user: req.session.user,
            notifications: formattedNotifications,
            notificationCount: req.session.notificationCount,
            messages: req.flash()
        });
    } catch (error) {
        console.error('Error fetching notifications:', error);
        req.flash('error', 'เกิดข้อผิดพลาดในการดึงข้อมูลการแจ้งเตือน');
        res.redirect('/map1');
    }
});

module.exports = router;
