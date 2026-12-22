// registerRoutes.js
const express = require('express');
const router = express.Router();
const User = require('../../models/User');
const db = require('../db-config');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const bcrypt = require('bcrypt'); // Only import bcrypt once

const generateVerificationToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

// Store temporary user data in memory (for production use a database)
const pendingUsers = new Map();

// Store reset password tokens (for production use a database with expiry time)
const passwordResetTokens = new Map();

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    // Debug log to check received input
    console.log("Registering user with data:", req.body);

    // Basic validation
    if (!name || !email || !password || password !== confirmPassword) {
      return res.status(400).render('register', { message: 'All fields are required and passwords must match.' });
    }

    const existingUserQuery = 'SELECT * FROM users WHERE email = ?';
    const [existingUsers] = await db.query(existingUserQuery, [email]);

    if (existingUsers.length > 0) {
      return res.status(400).render('register', { message: 'User with this email already exists.' });
    }

    const verificationToken = generateVerificationToken();
    
    // Hash the password before storing
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Store user data temporarily with hashed password
    pendingUsers.set(verificationToken, {
      name,
      email,
      password: hashedPassword, // Store the hashed password
      role: 'user',
      createdAt: new Date()
    });

    // Attempt to send a verification email
    const emailSentSuccessfully = await sendVerificationEmail(email, verificationToken);
    if (!emailSentSuccessfully) {
      pendingUsers.delete(verificationToken);
      return res.status(400).render('register', { message: 'Failed to send verification email.' });
    }

    return res.status(201).render('verify', { user: { email } });

  } catch (error) {
    console.error("Registration error:", error);
    return res.status(500).render('register', { message: 'Internal Server Error' });
  }
});

// Add verification route
router.get('/verify/:token', async (req, res) => {
  try {
    const { token } = req.params;
    
    // Check if token exists in pendingUsers
    if (!pendingUsers.has(token)) {
      // Check if this might be an already verified account
      const [existingVerifiedUsers] = await db.query('SELECT email FROM users WHERE verified = TRUE');
      
      // This is a simplified check - in a production system you might need 
      // to store expired/used tokens in a database table to properly check this
      if (existingVerifiedUsers.length > 0) {
        return res.status(400).render('verify-error', { 
          message: 'This account has already been verified. You can proceed to login.' 
        });
      }
      
      return res.status(400).render('verify-error', { 
        message: 'Invalid or expired verification link.' 
      });
    }
    
    // Get user data associated with the token
    const userData = pendingUsers.get(token);
    
    // Create and save the new verified user
    const newUser = new User(userData);
    newUser.verified = true; // Mark as verified
    await newUser.save();
    
    // Remove from pending users after successful save
    pendingUsers.delete(token);
    
    // Render the verification success page instead of redirecting directly to login
    return res.status(200).render('verification-success');
  } catch (error) {
    console.error("Verification error:", error);
    return res.status(500).render('verify-error', { message: 'Error verifying email. Please try again.' });
  }
});

// Request password reset route
router.post('/request-password-reset', async (req, res) => {
  try {
    const { email } = req.body;
    
    // Check if the user exists
    const [existingUsers] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    
    if (existingUsers.length === 0) {
      return res.redirect('/reset-password?error=notfound');
    }
    
    // Generate a password reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    
    // Store the token with the user's email (with 1-hour expiration time)
    passwordResetTokens.set(resetToken, {
      email,
      createdAt: new Date()
    });
    
    // Send password reset email
    const emailSent = await sendPasswordResetEmail(email, resetToken);
    
    if (!emailSent) {
      return res.redirect('/reset-password?error=failed');
    }
    
    // Redirect to the email-sent page instead of back to reset-password
    return res.render('email-sent', { email });
  } catch (error) {
    console.error("Password reset request error:", error);
    return res.redirect('/reset-password?error=failed');
  }
});

// Route to display the change password form
router.get('/reset-password/:token', (req, res) => {
  const { token } = req.params;
  
  // Check if token exists and is valid
  if (!passwordResetTokens.has(token)) {
    return res.status(400).render('reset-error', { 
      message: 'รหัสรีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุแล้ว' 
    });
  }
  
  // Check token expiration (1 hour)
  const resetData = passwordResetTokens.get(token);
  const tokenCreationTime = new Date(resetData.createdAt).getTime();
  const oneHour = 60 * 60 * 1000; // in milliseconds
  
  if (Date.now() - tokenCreationTime > oneHour) {
    passwordResetTokens.delete(token);
    return res.status(400).render('reset-error', { 
      message: 'รหัสรีเซ็ตรหัสผ่านหมดอายุแล้ว กรุณาขอรีเซ็ตรหัสผ่านใหม่อีกครั้ง' 
    });
  }
  
  // Render the change password form
  res.render('change-password', { token });
});

// Route to process the new password
router.post('/change-password', async (req, res) => {
  try {
    const { token, password, confirmPassword } = req.body;
    
    // Validate token
    if (!passwordResetTokens.has(token)) {
      return res.status(400).render('reset-error', { 
        message: 'รหัสรีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุแล้ว' 
      });
    }
    
    // Validate passwords
    if (!password || !confirmPassword || password !== confirmPassword) {
      return res.render('change-password', { 
        token, 
        error: 'รหัสผ่านไม่ตรงกัน กรุณากรอกใหม่อีกครั้ง' 
      });
    }
    
    // Get user email from token
    const resetData = passwordResetTokens.get(token);
    const email = resetData.email;
    
    // Hash the password before storing it
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Update the password in the database with the hashed version
    const updatePasswordQuery = 'UPDATE users SET password = ? WHERE email = ?';
    await db.query(updatePasswordQuery, [hashedPassword, email]);
    
    // Delete the used token
    passwordResetTokens.delete(token);
    
    // Redirect to success page
    return res.render('reset-success');
  } catch (error) {
    console.error("Password change error:", error);
    return res.status(500).render('reset-error', { 
      message: 'เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน กรุณาลองใหม่อีกครั้ง' 
    });
  }
});

const sendVerificationEmail = async (to, token) => {
  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS,
      },
    });

    const mailOptions = {
      from: process.env.GMAIL_USER,
      to: to,
      subject: 'Email Verification',
      html: `
      <p>Thank you for registering with our website!</p>
      <p>Please click the button below to verify your email address:</p>
      <a href="http://localhost:3306/verify/${token}">
        <button style="background-color: #4CAF50; /* Green */
          border: none;
          color: white;
          padding: 15px 32px;
          text-align: center;
          text-decoration: none;
          display: inline-block;
          font-size: 16px;
          margin: 4px 2px;
          cursor: pointer;">Verify Email</button>
      </a>
      <p>If you did not register on our website, you can ignore this email.</p>
    `,
    };

    await transporter.sendMail(mailOptions);

    // Return true if the email is sent successfully
    return true;
  } catch (error) {
    console.error('Error sending verification email:', error);
    // Return false if there is an error in sending email
    return false;
  }
};

// Function to send password reset email
const sendPasswordResetEmail = async (to, token) => {
  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS,
      },
    });

    const mailOptions = {
      from: process.env.GMAIL_USER,
      to: to,
      subject: 'รีเซ็ตรหัสผ่าน',
      html: `
      <p>คุณได้ส่งคำขอเพื่อรีเซ็ตรหัสผ่านของคุณ</p>
      <p>กรุณาคลิกที่ปุ่มด้านล่างเพื่อตั้งรหัสผ่านใหม่:</p>
      <a href="http://localhost:3306/reset-password/${token}">
        <button style="background-color: #4CAF50;
          border: none;
          color: white;
          padding: 15px 32px;
          text-align: center;
          text-decoration: none;
          display: inline-block;
          font-size: 16px;
          margin: 4px 2px;
          cursor: pointer;">ตั้งรหัสผ่านใหม่</button>
      </a>
      <p>หากคุณไม่ได้ทำการร้องขอเพื่อรีเซ็ตรหัสผ่าน คุณสามารถเพิกเฉยต่อเมลนี้ได้</p>
      <p>ลิงก์นี้จะหมดอายุภายใน 1 ชั่วโมง</p>
    `,
    };

    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Error sending password reset email:', error);
    return false;
  }
};

module.exports = router;







