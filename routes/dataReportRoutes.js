const express = require('express');
const router = express.Router();
const db = require('../routes/db-config'); // Fixed path with ../routes
const Report = require('../models/Report');
const Notification = require('../models/Notification');


router.get('/', async function(req, res, next) { 
  
  if (!req.session.user || !req.session.user.id) {
    return res.redirect('/login?redirect=/datareport');
  }

  const userId = req.session.user.id;
  const user = req.session.user;
  
  try {
     // ดึงข้อมูลรายงานของผู้ใช้จากฐานข้อมูล
    const userReports = await Report.getByUserId(userId);
    
    // Get notifications for the user
    let notifications = await Notification.getByUserId(userId);
    let notificationCount = notifications.filter(n => !n.is_read).length;
    
    res.render('datareport', { // แสดงผล 
      user,
      reports: userReports,
      notifications,
      notificationCount,
      isAuthenticated: true
    });
  } catch (error) {
    console.error('Error fetching user reports:', error);
    res.status(500).render('error', {
      message: 'เกิดข้อผิดพลาดในการดึงข้อมูลรายงาน',
      error: { status: 500, stack: error.stack }
    });
  }
});

module.exports = router;
