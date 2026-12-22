const express = require('express');
const router = express.Router();
const Advice = require('../../models/Advice');
const db = require('../db-config');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { isAdmin, isAuthenticated } = require('../../middlewares/authMiddleware');

// GET routes
router.get('/advicetwo', isAdmin, async function(req, res, next) {
    try {
        const advices = await Advice.getAll();
        res.render('advicetwo', {
            user: req.session.user,
            advices: advices
        });
    } catch (error) {
        next(error);
    }
});


// GET route createAdvice
router.get('/advicetwo/add', (req, res) => {
    if (req.session.user && req.session.user.role === 'admin') {
        res.render('addAdvice',{ user: req.session.user });
    } else {
        res.redirect('/login');
    }
});



// Configure multer for image uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = 'public/uploads/advice';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        if (extname && mimetype) {
            return cb(null, true);
        }
        cb(new Error('Only image files are allowed!'));
    }
});

// Route for image uploads from TinyMCE
router.post('/upload-image', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }
    
    const imageUrl = `/uploads/advice/${req.file.filename}`;
    
    // Store image information in the database
    const query = 'INSERT INTO advice_images (image_path) VALUES (?)';
    db.query(query, [imageUrl])
        .then(() => {
            res.json({
                location: imageUrl // TinyMCE expects the image URL in the 'location' field
            });
        })
        .catch(error => {
            console.error('Database error:', error);
            res.status(500).json({ error: 'Failed to save image information' });
        });
});

// Save advice route
router.post('/save-advice', isAdmin, async (req, res) => {
    try {
        const { title, content } = req.body;
        
        // Extract first image URL from content if present
        const imgRegex = /<img[^>]+src="([^">]+)"/g;
        let firstImage = null;
        const match = content.match(imgRegex);
        if (match) {
            const firstMatch = imgRegex.exec(match[0]);
            firstImage = firstMatch ? firstMatch[1] : null;
        }
        
        const newAdvice = new Advice({
            placeName: title,
            initialDescription: content.replace(/<[^>]*>/g, '').substring(0, 200) + '...',
            fullDescription: content,
            image: firstImage,
            viewCount: 0,
            likes: 0
        });

        await newAdvice.save();
        
                                           // แจ้งเตือนความสำเร็จ
        res.redirect('/advicetwo?notification=' + encodeURIComponent('เพิ่มคำแนะนำเรียบร้อยแล้ว') + '&type=success');
    } catch (error) {
        console.error('Save advice error:', error);
        res.status(500).send('Error saving advice');
    }
});




// GET route for edit page
router.get('/advicetwo/edit/:id', isAdmin, async (req, res) => {
    try {
        const advice = await Advice.getById(req.params.id);
        res.render('edittwoAdvice', {
            user: req.session.user,
            advice: advice
        });
    } catch (error) {
        console.error('Edit page error:', error);
        res.status(500).send('Error loading edit page');
    }
});

// POST route for updating advice
router.post('/advicetwo/update/:id', isAdmin, async (req, res) => {
    try {
        const { title, content } = req.body;
        
        // Extract first image URL from content if present
        const imgRegex = /<img[^>]+src="([^">]+)"/g;
        let firstImage = null;
        const match = content.match(imgRegex);
        if (match) {
            const firstMatch = imgRegex.exec(match[0]);
            firstImage = firstMatch ? firstMatch[1] : null;
        }
        
        await Advice.update(req.params.id, {
            placeName: title,
            initialDescription: content.replace(/<[^>]*>/g, '').substring(0, 200) + '...',
            fullDescription: content,
            image: firstImage
        });

        res.redirect('/advicetwo?notification=' + encodeURIComponent('แก้ไขคำแนะนำเรียบร้อยแล้ว') + '&type=success');
    } catch (error) {
        console.error('Update advice error:', error);
        res.status(500).send('Error updating advice');
    }
});

// DELETE route for soft delete
router.delete('/advicetwo/delete/:id', isAdmin, async (req, res) => {
    try {
        await Advice.softDelete(req.params.id);
        res.json({ success: true });
    } catch (error) {
        console.error('Delete advice error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});


router.get('/advicetwo/search', isAdmin, async function(req, res, next) {
    const query = req.query.query; // รับคำค้นหา
    try {
        const advices = await Advice.searchByPlaceName(query); // ค้นหาข้อมูล
        res.render('advicetwo', { 
            advices, 
            query, 
            user: req.session.user, // ส่งข้อมูลผู้ใช้งานไปยัง view
            isSearchResult: true // เพิ่มตัวแปรเพื่อระบุว่าเป็นผลการค้นหา
        });
    } catch (error) {
        res.status(500).send('Error searching for advices: ' + error.message);
    }
});

// GET route for detailed advice view
router.get('/advicetwo/detail/:id', isAdmin, async (req, res) => {
    try {
        const advice = await Advice.getById(req.params.id);
        res.render('detailAdviceAdmin', {
            user: req.session.user,
            advice: advice
        });
    } catch (error) {
        console.error('Detail page error:', error);
        res.status(500).send('Error loading detail page');
    }
});

module.exports = router;