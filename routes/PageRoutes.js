var express = require('express');
var router = express.Router();
const Notification = require('../models/Notification');
const Search = require('../models/Search');
const { isAuthenticated } = require('../middlewares/authMiddleware');


router.get('/register', function(req, res, next) {
  // Assuming you have a message variable, you should define it here
  const message = '';
  const gmailNotFoundError = false;  // Add this line to define gmailNotFoundError
  
  // Now pass the message and gmailNotFoundError variables when rendering the view
  res.render('register', { message, gmailNotFoundError });
});


router.get('/login', function(req, res, next) {
  const error = req.query.error || null;
  res.render('login', { error });
});

router.get('/loginGroup', function(req, res, next) {
  res.render('loginGroup');
});


router.get('/resetpassword', function(req, res, next) {
  res.render('resetpassword');
});

router.get('/map', async function(req, res, next) {
  const user = req.session.user;
  let notifications = [];
  let notificationCount = 0;

  try {
    // Fetch notifications for authenticated users
    if (user) {
      notifications = await Notification.getByUserId(user.id);  // ดึงข้อมูลการแจ้งเตือน
      notificationCount = notifications.filter(n => !n.is_read).length;  // นับจำนวนการแจ้งเตือนที่ยังไม่ได้อ่าน
    }

    // Render the map.ejs template with all required data
    res.render('map', {
      user,              // ส่งข้อมูล user
      notifications,     // ส่งข้อมูล notifications
      notificationCount, // ส่งข้อมูลจำนวนการแจ้งเตือนที่ยังไม่ได้อ่าน
      isAuthenticated: true, // Route is protected
    });

  } catch (error) {
    console.error('Error loading map1:', error);
    res.status(500).send('Failed to load data: ' + error.message);
  }
}); 

router.get('/contactUs', async function(req, res, next) {
  const user = req.session.user;
  let notifications = [];
  let notificationCount = 0;
  
  // Fetch notifications for authenticated users only
  if (user) {
    notifications = await Notification.getByUserId(user.id);
    notificationCount = notifications.filter(n => !n.is_read).length;
  }
  
  res.render('contactUs', { 
    user, 
    notifications, 
    notificationCount,
    isAuthenticated: !!user 
  });
});

router.get('/questionUser', async function(req, res, next) {
  const user = req.session.user;
  let notifications = [];
  let notificationCount = 0;
  
  // Fetch notifications for authenticated users only
  if (user) {
    notifications = await Notification.getByUserId(user.id);
    notificationCount = notifications.filter(n => !n.is_read).length;
  }
  
  res.render('questionUser', { 
    user, 
    notifications, 
    notificationCount,
    isAuthenticated: !!user 
  });
});

router.get('/help', async function(req, res, next) {
  try {
      const user = req.session.user || null;
      let notifications = [];
      let notificationCount = 0;
      
      // Fetch notifications for authenticated users only
      if (user) {
          notifications = await Notification.getByUserId(user.id);
          notificationCount = notifications.filter(n => !n.is_read).length;
      }
      
      res.render('help', { 
          user,
          notifications,
          notificationCount,
          isAuthenticated: !!user
      });
  } catch (error) {
      console.error('Error loading help page:', error);
      res.status(500).send('Internal Server Error');
  }
});

router.get('/someRoute', async function(req, res) {
  const user = req.session.user;
  let notifications = [];
  let notificationCount = 0;
 
  if (user) {
      notifications = await Notification.getByUserId(user.id);
      notificationCount = notifications.filter(n => !n.is_read).length;
  }
 
  res.render('somePage', {
      user,
      notifications,
      notificationCount,
      isAuthenticated: !!user
  });
});


module.exports = router;