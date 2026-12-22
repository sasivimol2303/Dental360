const express = require('express');
const router = express.Router();
const passport = require('passport');

// Google authentication routes
router.get('/auth/google', 
  passport.authenticate('google', { scope: ['profile', 'email'], prompt: 'select_account' })
);

router.get('/auth/google/callback', 
  passport.authenticate('google', { failureRedirect: '/login' }), 
  (req, res) => {
    if (req.user && req.user.role === 'admin') {
      req.session.user = {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        image: req.user.image,
        username: req.user.username,
        gender: req.user.gender,
        birthdate: req.user.birthdate,
        phoneNumber: req.user.phoneNumber
      };
      res.redirect('/adminHome');
    } else {
      req.session.user = {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role || 'user',
        image: req.user.image,
        username: req.user.username,
        gender: req.user.gender,
        birthdate: req.user.birthdate,
        phoneNumber: req.user.phoneNumber
      };
      res.redirect('/');
    }
  }
);


// LINE authentication routes
router.get('/auth/line',
  passport.authenticate('line')
);

router.get('/auth/line/callback',
  passport.authenticate('line', { failureRedirect: '/login' }),
  (req, res) => {
    console.log('LINE authentication successful, user:', req.user);
    
    if (req.user && req.user.role === 'admin') {
      req.session.user = {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email || 'line-user@example.com', // LINE might not provide email
        role: req.user.role,
        image: req.user.image,
        username: req.user.username || req.user.name,
        gender: req.user.gender,
        birthdate: req.user.birthdate,
        phoneNumber: req.user.phoneNumber
      };
      res.redirect('/adminHome');
    } else {
      req.session.user = {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email || 'line-user@example.com', // LINE might not provide email
        role: req.user.role || 'user',
        image: req.user.image,
        username: req.user.username || req.user.name,
        gender: req.user.gender,
        birthdate: req.user.birthdate,
        phoneNumber: req.user.phoneNumber
      };
      res.redirect('/');
    }
  }
);

module.exports = router;

