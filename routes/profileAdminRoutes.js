const express = require('express');
const multer = require('multer');
const router = express.Router();
const db = require('./db-config');
const path = require('path'); // เพิ่มบรรทัดนี้เพื่อใช้งานโมดูล path
const fs = require('fs'); // เพิ่มบรรทัดนี้เพื่อใช้งานโมดูล fs

const { findUserById } = require('../routes/userUtils');

const upload = multer({ dest: 'uploads/' });


router.get('/profileAdmin', async (req, res) => {
    try {
        // ตรวจสอบว่า session ถูกกำหนดค่าแล้วและมี user id ของผู้ใช้
        if (!req.session || !req.session.user || !req.session.user.id) {
            return res.redirect('/login'); 
        }
        
        const user = await findUserById(req.session.user.id); // ดึงข้อมูลผู้ใช้จากฐานข้อมูลโดยใช้ user id
        const userImageURL = user && user.image ? '/' + user.image.replace(/\\/g, '/') : '/images/profile.png'; // สร้าง URL ของรูปภาพโปรไฟล์

        res.render('profileAdmin', { user, userImageURL }); 
    } catch (error) {
        console.error('Error rendering profile:', error); 
        res.status(500).send('Internal Server Error'); 
    }
});


// หน้าแก้ไขโปรไฟล์
router.get('/edit-profileAdmin', function(req, res, next) {
    const user = req.session.user; // เรียกใช้ข้อมูลผู้ใช้จากเซสชัน
    res.render('edit-profileAdmin', { user: user });
});

router.post('/update-profileAdmin', upload.single('image'), async (req, res) => {
    try {
        const { username, phoneNumber, gender, birthdate } = req.body; // ข้อมูลที่ไม่เปลี่ยนหรือไม่เกี่ยวข้องกับภาพ
        let image = null; // กำหนดให้ค่าเริ่มต้นของรูปภาพเป็น null
        
        // ตรวจสอบสถานะของภาพที่อัปโหลด
        if (!req.file && !req.session.user.image) {
            image = '/images/profile.png'; // ถ้าไม่มีไฟล์ภาพใหม่และไม่มีภาพในเซสชัน ให้ใช้ภาพโปรไฟล์เริ่มต้น
        } else if (!req.file && req.session.user.image) {
            image = req.session.user.image; // ถ้าไม่มีไฟล์ภาพใหม่ แต่มีภาพในเซสชัน ให้ใช้ภาพในเซสชัน
        } else {
            image = '' + req.file.filename; // ถ้ามีไฟล์ภาพใหม่ ใช้ชื่อไฟล์ของภาพใหม่
        }

        const userId = req.session.user.id; // เรียกใช้ ID ของผู้ใช้จากเซสชัน

        // อัปเดตข้อมูลผู้ใช้ในฐานข้อมูล
        const updateUserQuery = 'UPDATE users SET username = ?, phoneNumber = ?, gender = ?, birthdate = ?, image = ? WHERE id = ?';
        await db.query(updateUserQuery, [username, phoneNumber, gender, birthdate, image, userId]);

        res.redirect('/profileAdmin'); 
    } catch (error) {
        console.error('Error updating profile:', error); 
        res.status(500).send('An error occurred while updating the profile.'); 
    }
});


module.exports = router;