// loginRoutes.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const User = require('../../models/User'); // Assuming you have a User model
const db = require('../db-config'); 
const { isAuthenticated } = require('../../middlewares/authMiddleware');
const passport = require('passport');

// Initialize Passport.js middleware
router.use(passport.initialize());

// สมัครสมาชิกแล้ว ให้เพิ่มการตรวจสอบบทบาท (role)
router.post('/login', async (req, res, next) => {
  // รับข้อมูลเข้ามาผ่าน request body
  const { email, password } = req.body;

  try {
      // ดำเนินการตรวจสอบว่ามีผู้ใช้ในฐานข้อมูลที่มีอีเมลที่ผู้ใช้ป้อนหรือไม่
      const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
      // หากไม่มีผู้ใช้ที่มีอีเมลที่ระบุ แสดงข้อความ error
      if (users.length === 0) {
          return res.render('login', { errorMessage: 'Invalid email or password' });
      }
      
      // หากพบผู้ใช้ที่มีอีเมลที่ระบุ จะทำการตรวจสอบรหัสผ่านที่ผู้ใช้ป้อนเข้ามาว่าตรงกับที่ถูกเข้ารหัสในฐานข้อมูลหรือไม่ โดยใช้ bcrypt.compare เพื่อเปรียบเทียบรหัสผ่าน
      const user = users[0];
      const isPasswordValid = await bcrypt.compare(password, user.password);

      // หากรหัสผ่านถูกต้อง จะทำการเซต session ของผู้ใช้ด้วยข้อมูลที่ได้รับจากฐานข้อมูล
      if (isPasswordValid) {
          req.session.user = {
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
              image: user.image,
              username: user.username,
              gender: user.gender,
              birthdate: user.birthdate,
              phoneNumber: user.phoneNumber
          };

          // Redirect เฉพาะตามบทบาทของผู้ใช้ - admin ไปยัง adminHome เท่านั้น
          if (user.role === 'admin') {
              return res.redirect('/adminHome'); // แอดมินจะถูกนำทางไปยังหน้าแอดมินโฮมเท่านั้น
          } else {
              return res.redirect('/'); // ผู้ใช้ปกติไปหน้าโฮม
          }
      } else {
          return res.render('login', { errorMessage: 'Invalid email or password' }); // หากรหัสผ่านไม่ถูกต้อง แสดงข้อความ error
      }
  } catch (error) {
      next(error); // หากเกิดข้อผิดพลาดในการดำเนินการ ให้ส่งข้อผิดพลาดไปยัง middleware ถัดไป
  }
});

// Remove the duplicated Google and LINE auth routes that are now in authRoutes.js

// Define logout route
router.get('/logout', (req, res) => {
  req.logout(() => { // เพิ่ม callback function ที่นี่
    req.session.destroy(() => {
      res.redirect('/');
    });
  });
});

// Export the router module
module.exports = router;
