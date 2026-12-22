// routes/commentRoutes.js

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const Comment = require('../models/Comment');
const User = require('../models/User'); 
const Advice = require('../models/Advice'); 
const io = require('socket.io'); // Assuming you've configured Socket.io


// Create a comment (user)
router.post('/commentAdvice/:id', authMiddleware.isAuthenticated, async function(req, res, next) {
    try {
        // รับค่า adviceId จาก URL parameter
        const adviceId = req.params.id;
        const userId = req.session.passport.user;
        const content = req.body.content;

        // ดึงข้อมูลของผู้ใช้จากฐานข้อมูล
        const user = await User.getById(userId); // Fetch user details
        // สร้างออบเจ็กต์ Comment ใหม่
        const comment = new Comment({ advice_id: adviceId, user_id: userId, content });
        // บันทึกคอมเมนต์ใหม่ในฐานข้อมูล
        await comment.save();
        // ดึงรายละเอียดของคำแนะนำ (advice) จากฐานข้อมูล
        const advice = await Advice.getById(adviceId); // Assuming you have a method to fetch advice by ID

        // หากไม่พบคำแนะนำ (advice) ให้ส่งสถานะ 404 (Not Found) และข้อความ
        if (!advice) {
            return res.status(404).json({ message: 'Advice not found' });
        }
        // ดึงคอมเมนต์ทั้งหมดที่เกี่ยวข้องกับคำแนะนำ (advice) นั้นๆ
        const comments = await Comment.getByAdviceId(adviceId);

        
        res.render('detailAdvice', { advice, user, comments });
    } catch (error) {
        console.error('Error commenting advice:', error);
        res.status(500).send('Internal Server Error');
    }
});

// Edit a comment (user)
router.post('/editComment/:id', authMiddleware.isAuthenticated, async function(req, res, next) {
    try {
        const commentId = req.params.id;
        const newContent = req.body.content; // สมมติว่า content ถูกส่งมาใน body ของคำขอ

        // เรียกใช้เมธอด editComment ของ Comment เพื่อแก้ไขคอมเมนต์ในฐานข้อมูล
        await Comment.editComment(commentId, newContent);
        // ส่งเหตุการณ์ 'commentEdited' ไปยังไคลเอนต์ทั้งหมดที่เชื่อมต่อ
        io.emit('commentEdited', { id: commentId, content: newContent });
        // ส่งสถานะ 200 (OK) พร้อมข้อความว่าแก้ไขคอมเมนต์สำเร็จ
        res.status(200).json({ message: 'Comment edited successfully' });
    } catch (error) {
        console.error('Error editing comment:', error);
        res.status(500).json({ message: error.message });
    }
});

// Delete a comment (user)
router.post('/deleteComment/:id', authMiddleware.isAuthenticated, async function(req, res, next) {
    try {
        const commentId = req.params.id;
        // เรียกใช้เมธอด deleteComment ของ Comment เพื่อลบคอมเมนต์จากฐานข้อมูล
        await Comment.deleteComment(commentId);

        // ส่งเหตุการณ์ 'commentDeleted' ไปยังไคลเอนต์ทั้งหมดที่เชื่อมต่อ
        io.emit('commentDeleted', commentId);

        res.status(200).json({ message: 'Comment deleted successfully' });
    } catch (error) {
        console.error('Error deleting comment:', error);
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;

