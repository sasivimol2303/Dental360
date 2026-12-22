const express = require('express');
const router = express.Router();
const Advice = require('../../models/Advice');
const db = require('../db-config');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

// ตั้งค่ามัลติเตอร์สำหรับจัดการการอัพโหลดไฟล์
const upload = multer({ dest: 'uploads/' });


router.get('/advice', async function(req, res, next) {
    try {
        // ตรวจสอบว่ามีการเข้าสู่ระบบและผู้ใช้มีบทบาทเป็น 'admin'
        if (req.session.user && req.session.user.role === 'admin') {
            // ดึงรายการคำแนะนำทั้งหมดจากฐานข้อมูล
            const adviceList = await Advice.getAll();
            console.log("Advice List:", adviceList); // แสดงรายการคำแนะนำในคอนโซลเพื่อตรวจสอบเนื้อหา
            
            // เรนเดอร์หน้า 'adviceAdmin' พร้อมกับข้อมูลผู้ใช้และรายการคำแนะนำ
            res.render('adviceAdmin', { user: req.session.user, adviceList });
        } else {
            res.redirect('/login');
        }
    } catch (error) {
        console.error('Error fetching advice:', error);
        res.status(500).send('Internal Server Error'); 
    }
});

// GET route createAdvice
router.get('/advice/add', (req, res) => {
    if (req.session.user && req.session.user.role === 'admin') {
        res.render('createAdvice',{ user: req.session.user });
    } else {
        res.redirect('/login');
    }
});


// POST /advice/add
router.post('/advice/add', upload.single('image'), async (req, res) => {
    try {
        if (req.session.user && req.session.user.role === 'admin') {
            // ดึงข้อมูลที่ได้รับจากฟอร์ม
            const { placeName, initialDescription, fullDescription } = req.body;
            const imageFileName = req.file.filename; // Multer บันทึกไฟล์ที่อัพโหลดและชื่อไฟล์
            

            // สร้างอินสแตนซ์ใหม่ของ Advice และบันทึกข้อมูล
            const newAdvice = new Advice({
                placeName,
                initialDescription,
                fullDescription,
                image: imageFileName
            });

            await newAdvice.save(); 

                                      // พร้อมข้อมูลผู้ใช้ที่เข้าสู่ระบบ
            res.render('createAdvice',{ user: req.session.user });
        } else {
            res.redirect('/login');
        }
    } catch (error) {
        console.error('Error adding advice:', error);
        res.status(500).send('Internal Server Error');
    }
});




router.get('/advice/edit/:id', async (req, res) => {
    try {
        if (req.session.user && req.session.user.role === 'admin') {
            // ดึงข้อมูลคำแนะนำที่ต้องการแก้ไขจากฐานข้อมูลโดยใช้ ID ที่ได้รับจาก URL
            const [rows] = await db.query('SELECT * FROM advices WHERE id = ?', [req.params.id]);

            // ตรวจสอบว่ามีคำแนะนำที่ตรงกับ ID ที่ให้ไว้
            if (rows.length) {
                // เรนเดอร์หน้า 'editAdvice' พร้อมข้อมูลของคำแนะนำและผู้ใช้ที่เข้าสู่ระบบ
                res.render('editAdvice', { user: req.session.user, advice: rows[0] });
            } else {
                // ถ้าหากไม่พบคำแนะนำที่ตรงกับ ID ที่ให้ไว้
                res.send('Advice not found!');
            }
        } else {
            res.redirect('/login');
        }
    } catch (error) {
        console.error('Error fetching advice for editing:', error);
        res.status(500).send('Internal Server Error');
    }
});


// POST route for updating advice
router.post('/advice/edit/:id', upload.single('image'), async (req, res) => {
    const { placeName, initialDescription, fullDescription } = req.body;
    let image = req.file ? req.file.filename : ""; 

    try {
        if (req.session.user && req.session.user.role === 'admin') {
            // เรียกใช้วิธีการอัปเดตของโมเดล Advice โดยส่ง ID คำแนะนำและข้อมูลใหม่ไปอัปเดต
            await Advice.update(req.params.id, { placeName, initialDescription, fullDescription, image });

            res.redirect('/advice');
        } else {
            res.redirect('/login');
        }
    } catch (error) {
        console.error('Error updating advice:', error);
        res.status(500).send('Internal Server Error');
    }
});




//delete advice
router.post('/advice/delete/:id', async (req, res) => {
    try {
        await Advice.delete(req.params.id);
        res.redirect('/advice');
    } catch (error) {
        console.error('Error deleting advice:', error);
        res.status(500).send('Internal Server Error');
    }
});




module.exports = router;