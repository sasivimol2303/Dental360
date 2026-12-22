const Notification = require('../models/Notification');
// Fix the import path to the database configuration
const db = require('../routes/db-config');

// Middleware to add notification data to every request
const addNotificationData = async (req, res, next) => {
    try {
        // Only process for authenticated users
        if (req.session && req.session.user) {
            const userId = req.session.user.id;
            const isAdmin = req.session.user.role === 'admin';
            
            if (isAdmin) {
                // Get unread chat notifications for admin
                const [unreadChatNotifications] = await db.execute(`
                    SELECT COUNT(*) as count
                    FROM notifications
                    WHERE user_id = ?
                    AND is_read = 0
                    AND deleted_at IS NULL
                    AND (title LIKE '%แชท%' OR title LIKE '%ข้อความ%')
                `, [userId]);
                
                const chatCount = unreadChatNotifications[0].count;
                
                // Only add chat notifications to count for admin
                res.locals.notificationCount = chatCount;
                
                // Get latest chat notifications for the dropdown
                const [latestChats] = await db.execute(`
                    SELECT *
                    FROM notifications 
                    WHERE user_id = ? 
                    AND (title LIKE '%แชท%' OR title LIKE '%ข้อความ%')
                    AND deleted_at IS NULL 
                    ORDER BY sent_at DESC 
                    LIMIT 5
                `, [userId]);
                
                res.locals.latestNotifications = latestChats;
            } else {
                // Regular user - get all unread notifications
                const unreadNotifications = await Notification.getUnreadByUserId(userId);
                const notificationCount = unreadNotifications.length;
                
                // Add to res.locals for use in templates
                res.locals.notificationCount = notificationCount;
                res.locals.notifications = unreadNotifications;
                
                // Get latest few notifications for the dropdown
                const latestNotifications = await Notification.getLatestByUserId(userId, 5);
                res.locals.latestNotifications = latestNotifications;
            }
            
            // Store in session for use elsewhere
            req.session.notificationCount = res.locals.notificationCount;
        } else {
            // Default values for non-authenticated users
            res.locals.notificationCount = 0;
            res.locals.notifications = [];
            res.locals.latestNotifications = [];
        }
    } catch (error) {
        console.error('Error loading notification data:', error);
        // Don't fail the request, just continue with empty notification data
        res.locals.notificationCount = 0;
        res.locals.notifications = [];
        res.locals.latestNotifications = [];
    }
    
    next();
};

module.exports = {
    addNotificationData
};
