const express = require('express');
const multer = require('multer');
const router = express.Router();
const db = require('./db-config');
const path = require('path'); // เพิ่มบรรทัดนี้เพื่อใช้งานโมดูล path
const fs = require('fs'); // เพิ่มบรรทัดนี้เพื่อใช้งานโมดูล fs
const Notification = require('../models/Notification'); // Add Notification model import

const { findUserById } = require('../routes/userUtils');

const upload = multer({ dest: 'uploads/' });

router.get('/profile', async (req, res) => {
    try {
        // Check if the user is logged in
        if (!req.session || !req.session.user || !req.session.user.id) {
            return res.redirect('/loginGroup'); // Redirect to login page if not logged in
        }
        
        // Fetch the user details if logged in
        const user = await findUserById(req.session.user.id);
        const userImageURL = user && user.image ? '/' + user.image.replace(/\\/g, '/') : '/images/profile.png';
        
        // Fetch notifications for the user
        let notifications = [];
        let notificationCount = 0;
        
        try {
            notifications = await Notification.getByUserId(req.session.user.id);
            notificationCount = notifications.filter(n => !n.is_read).length; // Count only unread notifications
        } catch (notifError) {
            console.warn('Could not load notifications:', notifError.message);
            // Continue with empty notifications
        }
        
        // Render the profile page with the user data and notifications
        res.render('profile', { 
            user, 
            userImageURL, 
            notifications, 
            notificationCount,
            isAuthenticated: true
        });
    } catch (error) {
        console.error('Error rendering profile:', error);
        res.status(500).send('Internal Server Error');
    }
});

// หน้าแก้ไขโปรไฟล์
router.get('/edit-profile', async function(req, res, next) {
    try {
        const user = req.session.user; // เรียกใช้ข้อมูลผู้ใช้จากเซสชัน
        
        // Fetch notifications for the user
        let notifications = [];
        let notificationCount = 0;
        
        try {
            notifications = await Notification.getByUserId(user.id);
            notificationCount = notifications.filter(n => !n.is_read).length; // Count only unread notifications
        } catch (notifError) {
            console.warn('Could not load notifications:', notifError.message);
            // Continue with empty notifications
        }
        
        res.render('edit-profile', { 
            user, 
            notifications, 
            notificationCount,
            isAuthenticated: true
        });
    } catch (error) {
        console.error('Error loading edit profile page:', error);
        res.status(500).send('Internal Server Error');
    }
});

router.post('/update-profile', upload.single('image'), async (req, res) => {
    try {
        const { username, phoneNumber, gender, birthdate } = req.body; // ข้อมูลที่ไม่เปลี่ยนหรือไม่เกี่ยวข้องกับภาพ
        let image = null; // กำหนดให้ค่าเริ่มต้นของรูปภาพเป็น null
        
        
        if (!req.file && !req.session.user.image) {
            image = '/images/profile.png';
        } else if (!req.file && req.session.user.image) {
            image = req.session.user.image;
        } else {
            image = '' + req.file.filename;
        }

        const userId = req.session.user.id; // เรียกใช้ ID ของผู้ใช้จากเซสชัน

        // อัปเดตข้อมูลผู้ใช้ในฐานข้อมูล
        const updateUserQuery = 'UPDATE users SET username = ?, phoneNumber = ?, gender = ?, birthdate = ?, image = ? WHERE id = ?';
        await db.query(updateUserQuery, [username, phoneNumber, gender, birthdate, image, userId]);

        res.redirect('/profile'); // ไปยังหน้าโปรไฟล์หลังจากอัปเดตเสร็จสิ้น
    } catch (error) {
        console.error('Error updating profile:', error);
        res.status(500).send('An error occurred while updating the profile.');
    }
});

module.exports = router;
