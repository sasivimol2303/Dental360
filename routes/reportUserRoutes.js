const express = require('express');
const router = express.Router();
const db = require('../routes/db-config');
const Report = require('../models/Report');
const Notification = require('../models/Notification');

router.get('/report', async function(req, res, next) {
  const user = req.session.user;
  let notifications = [];
  let notificationCount = 0;
  
  // Fetch notifications for authenticated users only
  if (user) {
    notifications = await Notification.getByUserId(user.id);
    notificationCount = notifications.filter(n => !n.is_read).length;
  }
  
  res.render('report', { 
    user, 
    notifications, 
    notificationCount,
    isAuthenticated: !!user 
  });
});


router.post('/report/add', async function(req, res, next) {
    const { placeName, details } = req.body;
    
    // Check if user is authenticated
    if (!req.session.user || !req.session.user.id) {
        // Return JSON response for API requests
        if (req.xhr || req.headers.accept.indexOf('json') !== -1) {
            return res.status(401).json({ 
                success: false, 
                message: 'Authentication required',
                redirectUrl: '/login'
            });
        }
        
        // For regular form submissions, redirect to report page with error flag
        let notifications = [];
        let notificationCount = 0;
        
        return res.render('report', {
            user: null,
            notifications,
            notificationCount,
            isAuthenticated: false,
            showAuthModal: true, // Flag to show auth modal
            errorMessage: 'กรุณาเข้าสู่ระบบก่อนทำการรายงานปัญหา'
        });
    }
    
    const userId = req.session.user.id;
    
    try {
        const report = new Report({ placeName, details, userId });
        await report.save();
        res.redirect('/report?success=true'); 
    } catch (error) {
        console.error('Error submitting report:', error);
        res.status(500).render('report', {
            user: req.session.user,
            isAuthenticated: true,
            errorMessage: 'เกิดข้อผิดพลาดในการส่งรายงาน: ' + error.message
        });
    }
});




module.exports = router;
