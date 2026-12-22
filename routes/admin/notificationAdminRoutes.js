const express = require('express');
const router = express.Router();
const Notification = require('../../models/Notification');
const User = require('../../models/User'); // Add this import
const db = require('../../routes/db-config');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const io = require('socket.io-client')('http://localhost:3306'); // Ensure this matches the port your server is using
const { isAdmin, isAuthenticated } = require('../../middlewares/authMiddleware');

// ตรวจสอบให้แน่ใจว่าไดเรกทอรีสำหรับการอัปโหลดไฟล์มีอยู่
const uploadsDir = path.join(__dirname, '../../public/uploads/');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// กำหนดค่า multer สำหรับการอัปโหลดไฟล์
const storage = multer.diskStorage({
  destination: function(req, file, cb) {
    cb(null, uploadsDir); // ใช้ไดเรกทอรี uploads สำหรับจัดเก็บไฟล์
  },
  filename: function(req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname)); // สร้างชื่อไฟล์ที่ไม่ซ้ำกัน
  }
});

const upload = multer({ storage: storage });


// GET route for notification form
router.get('/notificationAdmin', isAdmin, function(req, res, next) {
  res.render('notificationAdmin', { user: req.session.user }); // ส่งข้อมูลผู้ใช้ไปยังเทมเพลต
});

// admin
// แก้ไข route หน้าหลัก
router.get('/notificationAdminAll', isAdmin, async (req, res) => {
  try {
      const query = req.query.query || '';
      const notifications = await Notification.getAllNotifications();
      
      res.render('notiAdminAll', {
          user: req.session.user,
          notifications: notifications,
          query: query
      });
  } catch (error) {
      console.error('Error:', error);
      res.status(500).send('Server error');
  }
});

// แก้ไข route การค้นหา
router.get('/searchnoti', isAdmin, async (req, res) => {
  try {
      const query = req.query.query || '';
      let notifications;
      
      if (query) {
          notifications = await Notification.searchNotifications(query);
      } else {
          notifications = await Notification.getAllNotifications();
      }

      res.render('notiAdminAll', {
          user: req.session.user,
          notifications: notifications,
          query: query
      });
  } catch (error) {
      console.error('Error during search:', error);
      res.status(500).send('Server error');
  }
});

// แสดงฟอร์มค้นหาและการแก้ไขการแจ้งเตือน
router.get('/editnoti', isAdmin, async (req, res) => {
    try {
        const { title } = req.query;  // รับค่าจาก query string ที่ชื่อว่า 'title'
        let notifications = []; // สร้างตัวแปรเพื่อเก็บผลลัพธ์

        if (title) {
            // ค้นหาการแจ้งเตือนตาม title (ฟังก์ชัน searchByTitle ที่เราปรับปรุงแล้วจะไม่รวมรายการที่ถูก soft delete)
            notifications = await Notification.searchByTitle(title);
            console.log(`Found ${notifications.length} notifications matching title: ${title}`);
        }

        res.render('editNotiTitle', { user: req.session.user, notifications, title });
    } catch (error) {
        handleServerError(res, error, 'เกิดข้อผิดพลาดในการโหลดฟอร์มแก้ไข');
    }
});

router.get('/editnoti/bulk', isAdmin, async (req, res) => {
    const selectedOption = req.query.editOption;
    const selectedNotifications = req.query.selectedNotifications;  // รับค่าหลายค่าในรูปแบบ array
    const deleteFlag = req.query.delete === 'true';  // ตรวจสอบว่ามีการลบหรือไม่
    const searchTitle = req.query.searchTitle || ''; // Get the search title if it exists

    try {
        if (deleteFlag && selectedNotifications && selectedNotifications.length > 0) {
            // หากเลือกลบการแจ้งเตือนที่เลือก
            await Notification.softDeleteNotifications(selectedNotifications);
            console.log('Successfully soft deleted notifications:', selectedNotifications);

            // Get the io instance and emit events for each deleted notification
            const io = req.app.get('io');
            if (io) {
                for (const id of selectedNotifications) {
                    io.emit('notificationDeleted', { id });
                }
            }
            
            // Redirect back to the editnoti page with the search term if it exists
            if (searchTitle) {
                return res.redirect(`/editnoti?title=${encodeURIComponent(searchTitle)}`);
            } else {
                return res.redirect('/editnoti');
            }
        }

        if (selectedOption === 'Selected' && selectedNotifications && selectedNotifications.length > 0) {
            // หากเลือกแก้ไขเฉพาะการแจ้งเตือนที่เลือก
            const notifications = await Notification.getById(selectedNotifications); // ดึงข้อมูลการแจ้งเตือนตาม ID ที่เลือก
            res.render('editNotification', { 
                user: req.session.user, 
                notifications, 
                selectedNotifications 
            });
        } else if (selectedOption === 'all') {
            // หากเลือกแก้ไขทั้งหมด
            const notifications = await Notification.getAllNotifications();
            res.render('editNotification', { 
                user: req.session.user, 
                notifications, 
                selectedNotifications 
            });
        } else {
            res.status(400).send('Invalid option');
        }
    } catch (error) {
        console.error('Error processing bulk action:', error);
        res.status(500).send('Server error');
    }
});



router.post('/editnoti/update', upload.single('image'), async (req, res) => {
    const { title, message, selectedNotifications } = req.body;
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : req.body.imageUrl;  // ถ้ามีไฟล์อัปโหลดให้ใช้ URL ที่อัปโหลด
    const notificationsToUpdate = selectedNotifications.split(',');  // แปลงค่าที่ส่งมาเป็น array

    try {
        for (let id of notificationsToUpdate) {
            await Notification.updateNotification(id, title, message, imageUrl);  // อัปเดตการแจ้งเตือนแต่ละตัว
        }
        res.redirect('/notificationAdminAll');
    } catch (error) {
        console.error('Failed to update notification:', error);
        res.status(500).send('Failed to update notification');
    }
});

// POST route to handle notification creation
router.post('/send-notification', isAdmin, upload.single('image'), async (req, res) => {
    const { title, message } = req.body;
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : '/uploads/admin-notification.png';

    try {
        console.log('Creating notification with title:', title);
        
        // Get all users to send notifications to - without filtering by status
        const [users] = await db.query('SELECT id FROM users');
        
        if (!users || users.length === 0) {
            return res.status(400).json({ message: 'No users found' });
        }
        
        console.log(`Found ${users.length} users to notify`);
        
        // Save notification for each user
        const notifications = [];
        
        for (const user of users) {
            // Only include fields that exist in the database
            const notificationData = {
                user_id: user.id,
                title,
                message,
                image_url: imageUrl
            };
            
            const newNotification = await Notification.create(notificationData);
            notifications.push(newNotification);
            
            // Get the socket instance
            const io = req.app.get('io');
            
            // If io is available, emit to user's room
            if (io) {
                io.to(`user_${user.id}`).emit('notification', {
                    id: newNotification.id,
                    title,
                    message,
                    image_url: imageUrl,
                    sent_at: new Date()
                });
            }
        }
        
        console.log(`Successfully created ${notifications.length} notifications`);
        
        // Return success response
        res.status(201).json({ 
            message: 'Notifications created successfully', 
            notification: {
                id: notifications[0]?.id,
                title,
                message,
                image_url: imageUrl,
                sent_at: new Date()
            } 
        });
    } catch (error) {
        console.error('Error creating notifications:', error);
        res.status(500).json({ message: 'Failed to create notifications: ' + error.message });
    }
});

// Add this route for handling soft deletion
router.post('/soft-delete-notifications', isAdmin, async (req, res) => {
    try {
        const { ids } = req.body;
        
        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'No notification IDs provided for deletion' 
            });
        }
        
        await Notification.softDeleteNotifications(ids);
        
        // Emit notification deleted events
        const io = req.app.get('io');
        if (io) {
            ids.forEach(id => {
                io.emit('notificationDeleted', { id });
            });
        }
        
        res.json({ success: true, message: 'Notifications deleted successfully' });
    } catch (error) {
        console.error('Error soft deleting notifications:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to delete notifications: ' + error.message 
        });
    }
});

// Update the API endpoint to get chat notifications - increased limit and added moment
router.get('/api/admin/notifications/chat', isAdmin, async (req, res) => {
    try {
        const adminId = req.session.user.id;
        const moment = require('moment');
        
        // Get ALL notifications related to chat with increased limit to 100
        const [chatNotifications] = await db.execute(`
            SELECT n.*, u.name as sender_name, u.username as sender_username, u.image as sender_image
            FROM notifications n
            LEFT JOIN users u ON n.sender_id = u.id
            WHERE n.user_id = ? 
            AND (n.title LIKE '%แชท%' OR n.title LIKE '%ข้อความ%')
            AND n.deleted_at IS NULL
            ORDER BY n.sent_at DESC
            LIMIT 100
        `, [adminId]);
        
        // Get count of unread notifications - ALL types
        const [unreadResult] = await db.execute(`
            SELECT COUNT(*) as count
            FROM notifications
            WHERE user_id = ?
            AND is_read = 0
            AND deleted_at IS NULL
        `, [adminId]);
        
        // Get count of unread CHAT notifications only
        const [unreadChatResult] = await db.execute(`
            SELECT COUNT(*) as count
            FROM notifications
            WHERE user_id = ?
            AND is_read = 0
            AND deleted_at IS NULL
            AND (title LIKE '%แชท%' OR title LIKE '%ข้อความ%')
        `, [adminId]);
        
        const unreadCount = unreadResult[0].count;
        const unreadChatCount = unreadChatResult[0].count;
        
        // Process notifications with relative times
        const notifications = chatNotifications.map(notification => {
            return {
                ...notification,
                timeElapsed: moment(notification.sent_at).fromNow(),
                // Add ISO string formats for better date handling
                created_at: notification.sent_at ? new Date(notification.sent_at).toISOString() : new Date().toISOString(),
                sent_at: notification.sent_at ? new Date(notification.sent_at).toISOString() : new Date().toISOString()
            };
        });
        
        res.json({
            success: true,
            notifications,
            unreadCount,
            unreadChatCount, // Add the chat-only count
            timestamp: new Date().toISOString() // Add a timestamp for cache validation
        });
    } catch (error) {
        console.error('Error fetching chat notifications:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch chat notifications'
        });
    }
});

module.exports = router;
