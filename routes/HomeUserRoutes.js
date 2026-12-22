const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { isAuthenticated } = require('../middlewares/authMiddleware');

router.get('/homeUser', async function(req, res, next) {
  // ตรวจสอบว่าผู้ใช้เข้าสู่ระบบหรือไม่
  const user = req.session.user ? req.session.user : null;
  let notifications = [];
  let notificationCount = 0;

  if (user) {
    try {
      // ดึงการแจ้งเตือนหากผู้ใช้ได้รับการพิสูจน์ตัวตน
      notifications = await Notification.getByUserId(user.id);
      notificationCount = notifications.filter(n => !n.is_read).length; // นับจำนวนการแจ้งเตือนที่ยังไม่ได้อ่าน
    } catch (error) {
      return next(error); 
    }
  }

  // แสดงผลเทมเพลต homeUser พร้อมข้อมูลการแจ้งเตือนและจำนวนการแจ้งเตือน
  res.render('homeUser', { 
    notifications, 
    notificationCount, 
    isAuthenticated: !!user, // ส่ง isAuthenticated เพื่อแสดงว่าผู้ใช้เข้าสู่ระบบหรือไม่
    user // ส่งข้อมูล user ไปยัง EJS template
  });
});



module.exports = router;
