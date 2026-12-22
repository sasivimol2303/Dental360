// verifyRoutes.js

const express = require('express');
const router = express.Router();
const User = require('../../models/User');
const db = require('../db-config');

router.get('/verify/:token', async (req, res) => {
  const token = req.params.token;

  try {
    const user = await User.findByVerificationToken(token);

    if (!user) {
      return res.status(400).render('verify', { message: 'Invalid verification token.' });
    }

    // Update user as verified in the database
    await user.verifyEmail();

    return res.status(200).render('verify', { message: 'Email verified successfully.' });
  } catch (error) {
    console.error(error);
    return res.status(500).render('verify', { message: `Error verifying email: ${error.message}` });
  }
});

// // เพิ่มเส้นทาง POST เพื่อตรวจสอบรหัสยืนยันและนำทางไปยังหน้า login
// router.post('/verify', async (req, res) => {
//   try {
//     const { verificationCode } = req.body;

//     // ตรวจสอบรหัสยืนยัน
//     const user = await User.findByVerificationCode(verificationCode);

//     if (!user) {
//       return res.status(400).render('verify', { message: 'Invalid verification code.' });
//     }

//     // ตรวจสอบว่า Gmail ยืนยันแล้วหรือไม่
//     if (!user.gmail_verified) {
//       return res.status(400).render('verify', { message: 'Please verify your Gmail before registering.' });
//     }

//     // ลบรหัสยืนยันจากผู้ใช้
//     await user.clearVerificationCode();

//     // นำทางไปยังหน้า login
//     return res.redirect('/login');
//   } catch (error) {
//     console.error(error);
//     return res.status(500).render('verify', { message: `Error verifying code: ${error.message}` });
//   }
// });

module.exports = router;

