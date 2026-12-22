const express = require('express');
const router = express.Router();
const db = require('../routes/db-config'); // Add this line to import the database connection
const Advice = require('../models/Advice');
const authMiddleware = require('../middlewares/authMiddleware');
const Bookmark = require('../models/Bookmark');
const User = require('../models/User');
const Comment = require('../models/Comment');
const { isAuthenticated } = require('../middlewares/authMiddleware');
const Notification = require('../models/Notification');

// ดึงข้อมูล adviceUser ทั้งหมด (user)
router.get('/adviceUser', async function (req, res, next) {
    let notifications = [];
    let notificationCount = 0;
    let userLikes = [];
    let userBookmarks = []; // Add this line to store user bookmarks

    // Initialize 'user' here first
    const user = req.session.user || null;

    try {
        if (user) {
            notifications = await Notification.getByUserId(user.id);  // ดึงข้อมูลการแจ้งเตือน
            notificationCount = notifications.filter(n => !n.is_read).length;  // นับจำนวนการแจ้งเตือนที่ยังไม่ได้อ่าน
            
            // Get liked advices for this user
            const [likes] = await db.query('SELECT advice_id FROM user_likes WHERE user_id = ?', [user.id]);
            userLikes = likes.map(like => like.advice_id);
            
            // Get bookmarked advices for this user
            const [bookmarks] = await db.query('SELECT advice_id FROM bookmarks WHERE user_id = ?', [user.id]);
            userBookmarks = bookmarks.map(bookmark => bookmark.advice_id);
        }

        const query = req.query.query || '';  // Get the search query from the URL (if exists)
        const adviceList = await Advice.getAll(); // Fetch all advice items

        console.log("User:", user);
        console.log("Advice List:", adviceList);

        res.render('advice', { 
            user, 
            notifications, 
            notificationCount, 
            adviceList, 
            query,
            isAuthenticated: !!user,
            userLikes: userLikes || [],
            userBookmarks: userBookmarks || [] // Pass bookmarks to the view
        }); // Pass all needed data including authentication status and user likes
    } catch (error) {
        console.error('Error fetching advice details:', error);
        res.status(500).send('Internal Server Error');
    }
});

// Add an endpoint to check if user has liked a specific advice
router.get('/api/hasLiked/:id', authMiddleware.isAuthenticated, async (req, res) => {
    try {
        const adviceId = req.params.id;
        const userId = req.session.passport.user;
        
        const [results] = await db.query('SELECT * FROM user_likes WHERE user_id = ? AND advice_id = ?', [userId, adviceId]);
        
        res.json({ hasLiked: results.length > 0 });
    } catch (error) {
        console.error('Error checking like status:', error);
        res.status(500).json({ error: 'Failed to check like status' });
    }
});

// ดึงข้อมูล detail (user)
router.get('/detailAdvice/:id', async function(req, res, next) {
    try {
        const adviceId = req.params.id;  
        let user = null;
        let notifications = [];
        let notificationCount = 0;
        
        if (req.session && (req.session.user || (req.session.passport && req.session.passport.user))) {
            const userId = req.session.user ? req.session.user.id : req.session.passport.user;
            user = await User.getById(userId);
            
            // Ensure image path is correctly formatted
            if (user && user.image) {
                // If image doesn't start with '/' and isn't an absolute URL, add '/'
                if (!user.image.startsWith('/') && !user.image.startsWith('http')) {
                    user.image = '/' + user.image;
                }
            }
            
            notifications = await Notification.getByUserId(userId);
            notificationCount = notifications.filter(n => !n.is_read).length;
        }
        
        await Advice.incrementViewCount(adviceId);
        const advice = await Advice.getById(adviceId);
        
        // Fetch comments with user information
        const [comments] = await db.query(`
            SELECT comments.*, users.name, users.image
            FROM comments 
            LEFT JOIN users ON comments.user_id = users.id
            WHERE comments.advice_id = ?
            ORDER BY comments.createdAt DESC
        `, [adviceId]);
        
        res.render('detailAdvice', { 
            advice, 
            comments, 
            user, 
            notifications,
            notificationCount,
            isAuthenticated: !!user 
        });
    } catch (error) {
        console.error('Error fetching advice details:', error);
        res.status(500).send('Internal Server Error');
    }
});

// ดึงข้อมูล (bookmark) ของผู้ใช้ที่เข้าสู่ระบบแล้ว (user)
router.get('/bookmark', authMiddleware.isAuthenticated, async function(req, res, next) {
    try {
        const userId = req.session.passport.user;
        // ดึงข้อมูลของผู้ใช้
        const user = await User.getById(userId);

        // ดึงข้อมูล Bookmark ของผู้ใช้
        const bookmarks = await Bookmark.getBookmarksByUser(userId);
        
        // Get liked advices for this user
        const [likes] = await db.query('SELECT advice_id FROM user_likes WHERE user_id = ?', [userId]);
        const userLikes = likes.map(like => like.advice_id);

        // ดึงรายละเอียด
        const bookmarkedAdvices = await Promise.all(
            // ใช้ map เพื่อวนลูปผ่านรายการ bookmarks และดึงข้อมูลคำแนะนำแต่ละรายการ
            bookmarks.map(async (bookmark) => {
                // ดึงข้อมูลคำแนะนำโดยใช้ advice_id จาก bookmark
                const advice = await Advice.getById(bookmark.advice_id);
                // คืนค่าวัตถุที่มีข้อมูลของคำแนะนำ
                return {
                    advice_id: advice.id,
                    placeName: advice.placeName,
                    image: advice.image,
                    viewCount: advice.viewCount,
                    likes: advice.likes
                };
            })
        );

        // ดึงข้อมูลการแจ้งเตือน
        let notifications = [];
        let notificationCount = 0;
        
        try {
            notifications = await Notification.getByUserId(userId);
            notificationCount = notifications.filter(n => !n.is_read).length;
        } catch (notifError) {
            console.warn('Could not load notifications:', notifError.message);
            // Continue with empty notifications
        }

        // แสดงหน้าที่ชื่อ 'bookmark' พร้อมกับส่งข้อมูลผู้ใช้และรายการคำแนะนำไปให้
        res.render('bookmark', { 
            user, 
            bookmarks: bookmarkedAdvices,
            userLikes: userLikes || [],
            notifications,
            notificationCount,
            isAuthenticated: true
        });
    } catch (error) {
        console.error('Error fetching bookmarks:', error);
        res.status(500).send('Internal Server Error');
    }
});
// Bookmark an advice บันทึก bookmark (user)
router.post('/bookmarkAdvice/:id', authMiddleware.isAuthenticated, async function(req, res, next) {
    try {
        const adviceId = req.params.id;
        const userId = req.session.passport.user;

        // สร้างบันทึกใหม่ในฐานข้อมูลสำหรับการคั่นหน้า (bookmark) คำแนะนำ
        await Bookmark.create(userId, adviceId);

        // ส่งสถานะ 200 (OK) และข้อความ JSON ที่ระบุว่าการ (bookmark) คำแนะนำสำเร็จ
        res.status(200).json({ message: 'Advice bookmarked successfully' });
    } catch (error) {
        console.error('Error bookmarking advice:', error);
        res.status(500).json({ message: error.message });
    }
});
// Unbookmark an advice (user)
router.post('/unbookmarkAdvice/:id', authMiddleware.isAuthenticated, async function(req, res, next) {
    try {
        const adviceId = req.params.id;
        const userId = req.session.passport.user;

        // ลบบันทึก (bookmark) คำแนะนำออกจากฐานข้อมูล
        await Bookmark.delete(userId, adviceId);

        res.status(200).json({ message: 'Advice unbookmarked successfully' });
    } catch (error) {
        console.error('Error unbookmarking advice:', error);
        res.status(500).json({ message: error.message });
    }
});


// Like an advice (user)
router.post('/likeAdvice/:id', authMiddleware.isAuthenticated, async function(req, res, next) {
    try {
        // รับค่า adviceId จาก URL parameter
        const adviceId = req.params.id;
        const userId = req.session.passport.user;

        // เพิ่มจำนวนการถูกใจ (like) ของคำแนะนำ
        const updatedLikes = await Advice.incrementLikes(adviceId, userId);

        // ส่งสถานะ 200 (OK) และผลลัพธ์เป็น JSON ที่มีข้อความและจำนวนการถูกใจที่อัปเดต
        res.status(200).json({ message: 'Advice liked successfully', updatedLikes });
    } catch (error) {
        console.error('Error liking advice:', error);
        res.status(500).json({ message: error.message });
    }
});
// Unlike an advice (user)
router.post('/unlikeAdvice/:id', authMiddleware.isAuthenticated, async function(req, res, next) {
    try {
        const adviceId = req.params.id;
        const userId = req.session.passport.user;

        // ลดจำนวนการถูกใจ (like) ของคำแนะนำ
        const updatedLikes = await Advice.decrementLikes(adviceId, userId);

        // ส่งสถานะ 200 (OK) และผลลัพธ์เป็น JSON ที่มีข้อความและจำนวนการถูกใจที่อัปเดต
        res.status(200).json({ message: 'Advice unliked successfully', updatedLikes });
    } catch (error) {
        console.error('Error unliking advice:', error);
        res.status(500).json({ message: error.message });
    }
});

router.get('/advice/search', async function(req, res, next) {
    try {
        const user = req.session.user || null;
        const query = req.query.query || '';
        let notifications = [];
        let notificationCount = 0;
        let userLikes = [];
        let userBookmarks = []; // Add this line to store user bookmarks
        
        // Fetch notifications for authenticated users only
        if (user) {
            notifications = await Notification.getByUserId(user.id);
            notificationCount = notifications.filter(n => !n.is_read).length;
            
            // Get liked advices
            const [likes] = await db.query('SELECT advice_id FROM user_likes WHERE user_id = ?', [user.id]);
            userLikes = likes.map(like => like.advice_id);
            
            // Get bookmarked advices
            const [bookmarks] = await db.query('SELECT advice_id FROM bookmarks WHERE user_id = ?', [user.id]);
            userBookmarks = bookmarks.map(bookmark => bookmark.advice_id);
        }

        // Call the search method from the Advice class
        const adviceList = await Advice.searchByPlaceName(query);

        // Pass all data including authentication status
        res.render('advice', { 
            user, 
            adviceList, 
            query,
            notifications,
            notificationCount,
            isAuthenticated: !!user,
            userLikes: userLikes || [],
            userBookmarks: userBookmarks || [] // Pass bookmarks to the view
        });
    } catch (error) {
        console.error('Error searching advices:', error);
        res.status(500).send('Internal Server Error');
    }
});

// Add API endpoint for authentication checking
router.get('/api/check-auth', async (req, res) => {
    try {
        // Check if user is authenticated through session or passport
        const isAuthenticated = !!(req.session && (req.session.user || (req.session.passport && req.session.passport.user)));
        res.json({ isAuthenticated });
    } catch (error) {
        console.error('Error checking authentication status:', error);
        res.status(500).json({ error: 'Failed to check authentication status', isAuthenticated: false });
    }
});


module.exports = router;
