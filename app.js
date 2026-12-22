// app.js
var createError = require('http-errors');
var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
const session = require('express-session');
const flash = require('connect-flash');
const authMiddleware = require('./middlewares/authMiddleware');


// api google
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const { findOrCreateUserFromGoogleProfile, findUserById,findOrCreateUserFromOAuthProfile } = require('./routes/userUtils');
// api Facebook
const FacebookStrategy = require('passport-facebook').Strategy;
// api Line
const LineStrategy = require('passport-line').Strategy;


const User = require('./models/User');
const Chat = require('./models/Chat');

const Comment = require('./models/Comment'); 
const db = require("./routes/db-config");
const dotenv = require('dotenv').config();
require('dotenv').config();

// Import the notification middleware
const { addNotificationData } = require('./middlewares/notificationMiddleware');

var app = express();  // Move this line to the top

app.use(
  session({
    secret: 'project-saminar-1221', // Change this to a strong secret
    resave: true,
    saveUninitialized: true,
  })
);

// Add the notification data middleware
app.use(addNotificationData);

// Assuming you have a route like this in your index.js or similar file
app.get('/', (req, res) => {
  // Pass the user variable to the template
  res.render('index', { user: req.session.user });
});

var indexRouter = require('./routes/index');
var usersRouter = require('./routes/users');
var PageRouter = require('./routes/PageRoutes');
var registerRouter = require('./routes/login/registerRoutes');
var loginRouter = require('./routes/login/loginRoutes');
var profileRouter = require('./routes/profileRoutes');
var adviceUserRouter = require('./routes/adviceUserRoutes');
var reportUserRouter = require('./routes/reportUserRoutes');
var profileAdminRouter = require('./routes/profileAdminRoutes');
var homeUserRouter = require('./routes/HomeUserRoutes');
var commentRouter = require('./routes/commentRoutes');
var chatRoutes = require('./routes/chatRoutes');
var authRoutes = require('./routes/login/authRoutes'); // Add this line
//verify
var verifyRouter = require('./routes/login/verifyRoutes');

//admin
var adminRouter = require('./routes/admin/adminRoutes');
// Add this line to require the adviceRoutes
const adviceRouter = require('./routes/admin/adviceRoutes');
var notificationAdminRouter = require('./routes/admin/notificationAdminRoutes');
var searchlocationRouter = require('./routes/admin/searchlocationRoutes');
var advicetwoRouter = require('./routes/admin/advicetwoRoutes');
var chatAdminRouter = require('./routes/admin/chatAdminRoues');
var adminChatIDRoute = require('./routes/admin/adminChatIDRoutes');
var dataReportRoutes = require('./routes/dataReportRoutes'); // Renamed for clarity

// Import routes
const chatAdminRoutes = require('./routes/admin/chatAdminRoues');

// Import notification routes
const notificationRoutes = require('./routes/notificationRoutes');

// Update this line to correctly reference the routes file
// var dataReportRoutes = require('./routes/dataReportRoutes');

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
app.use(express.static('uploads'));
// Add explicit static middleware for chat images
app.use('/uploads/chat_images', express.static(path.join(__dirname, 'uploads/chat_images')));

app.use(flash());
app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));



app.use('/', indexRouter);
app.use('/users', usersRouter);
app.use('/', PageRouter);
app.use('/', registerRouter);
app.use('/', loginRouter);
app.use('/', profileRouter);
app.use('/', adviceUserRouter);
app.use('/', reportUserRouter);
app.use('/', homeUserRouter);
app.use('/', commentRouter);
app.use('/', chatRoutes);
app.use('/', authRoutes); // Add this line to use auth routes
app.use('/datareport', dataReportRoutes); // Changed to use a specific path

// verify
app.use('/', verifyRouter);

//admin
app.use('/', adminRouter);
app.use('/', adviceRouter);
app.use('/', profileAdminRouter);
app.use('/', notificationAdminRouter);
app.use('/', searchlocationRouter);
app.use('/', advicetwoRouter);
app.use('/', chatAdminRouter);
app.use('/', adminChatIDRoute);
app.use('/', require('./routes/admin/adminChatIDRoutes')); // Add this line

// Use routes
app.use('/', chatAdminRoutes);

// Use routes
app.use('/', notificationRoutes);

// Update this line to use the correct route path
// app.use('/datareport', dataReportRoutes);

app.use(passport.initialize());
app.use(passport.session());

app.use(authMiddleware.isAuthenticated);

// Ensure the Passport configuration is required after the express-session middleware
const passportConfig = require('./config/passport');
passportConfig();

// Socket.io connection handling
const http = require('http');
const server = http.createServer(app);
const io = require('socket.io')(server);

// Make io available to our routes
app.set('io', io);

const port = process.env.PORT || 3000;
const activeChats = {};
const Notification = require('./models/Notification');

// Add this at the top of your socket.io connection handling section:
const processedMessages = new Set();

// แจ้งเตือน user report


// CONSOLIDATED SOCKET HANDLERS - Single connection handler
io.on('connection', (socket) => {
  console.log('A user connected');

  // User joins their private room
  socket.on('joinUserRoom', (userId) => {
    socket.join(`user_${userId}`);
    console.log(`User ${userId} joined their room`);
  });

  // Admin joins admin room
  socket.on('joinAdminRoom', (adminId) => {
    socket.join('admin_room');
    console.log(`Admin ${adminId} joined admin room`);
  });

  // Handle user message - SINGLE HANDLER
  socket.on('userMessage', async (data) => {
    try {
      const { senderId, senderUsername, message, senderImage, imageUrl, clientTimestamp } = data;
      
      console.log('Received user message from:', senderUsername, imageUrl ? 'with image' : '');
      
      // Track already processed messages to prevent duplicates
      const messageKey = `${senderId}_${clientTimestamp}`;
      if (processedMessages.has(messageKey)) {
        console.log('Duplicate message detected, ignoring:', messageKey);
        return;
      }
      
      // Add to processed messages set
      processedMessages.add(messageKey);
      
      // Expire old entries from the set after 10 minutes
      setTimeout(() => {
        processedMessages.delete(messageKey);
      }, 600000);
      
      // Modify message to include image URL if present
      let messageText = message || '';
      if (imageUrl) {
        // Format image URL consistently
        const formattedImageUrl = imageUrl.trim();
        // If there's text, include both. Otherwise, just the image
        messageText = messageText.trim() ? 
          `${messageText}\n[Image: ${formattedImageUrl}]` : 
          `[Image: ${formattedImageUrl}]`;
      }
      
      // Save the message to the database (ONCE)
      const chat = await Chat.createChat({
        sender_id: senderId,
        sender_username: senderUsername,
        receiver_id: 1, // Assuming admin's ID is 1
        receiver_type: 'admin',
        message: messageText
      });
      
      // Create notification for admin with the actual message content
      const notification = await Notification.createUserToAdminChatNotification(
        senderId,
        messageText,
        senderUsername,
        chat.id,
        senderImage
      );
      
      // Emit notification to admin's room with message content included
      io.to('admin_room').emit('newChatNotification', {
        id: notification.id,
        senderId: senderId,
        senderUsername: senderUsername,
        senderImage: senderImage || '/uploads/default-user.png',
        message: messageText, // Send the full message including image
        chatId: chat.id,
        timestamp: new Date(),
        has_image: imageUrl ? 1 : 0,
        image_url: imageUrl
      });
      
     
      console.log('Chat notification sent to admin');
    } catch (error) {
      console.error('Error sending chat notification to admin:', error);
    }
  });

  // Handle admin message to user
  socket.on('adminMessage', async (data) => {
    try {
      const { senderId, senderUsername, message, receiverId, replyTo, senderImage, imageUrl } = data;
      
      // Modify message to include image URL if present
      let messageText = message;
      if (imageUrl) {
        messageText = messageText ? `${messageText}\n[Image: ${imageUrl}]` : `[Image: ${imageUrl}]`;
      }
      
      // Create notification for user
      const notification = new Notification({
        user_id: receiverId,
        title: 'ข้อความใหม่จากแอดมิน',
        message: `แอดมินได้ตอบกลับข้อความของคุณ: ${messageText.substring(0, 30)}...`,
        image_url: '/uploads/admin-reply.png',
      });
      await notification.save();
      
      // Save the reply to the database
      const chat = await Chat.createChat({
        sender_id: senderId,
        sender_username: senderUsername,
        receiver_id: receiverId,
        receiver_type: 'user',
        message: messageText,
        reply_to: replyTo || null,
      });
      
      // Emit to the specific user's room
      io.to(`user_${receiverId}`).emit('adminReplyNotification', {
        notificationId: notification.id,
        title: notification.title,
        message: notification.message,
        image_url: notification.image_url,
        timestamp: new Date()
      });
      
      // เพิ่มส่วนนี้: ส่งข้อความแบบเรียลไทม์ไปยังห้องของผู้ใช้
      io.to(`user_${receiverId}`).emit('newMessage', {
        id: chat.id,
        sender_id: senderId,
        sender_username: senderUsername,
        sender_image: senderImage || '/uploads/admin-reply.png',
        message: message,
        image_url: imageUrl,
        created_at: new Date(),
        receiver_type: 'user',
        isAdmin: true
      });
      
      // Also emit the message for the chat interface - มีการส่งเพิ่มเติมในหน้าแอดมิน
      io.emit('userMessage', {
        id: chat.id,
        senderUsername,
        message,
        imageUrl,
        created_at: new Date(),
        receiverId,
        replyTo,
      });
      
      // Emit confirmation back to admin who sent the message
      socket.emit('adminMessageSent', {
        success: true,
        chatId: chat.id,
        timestamp: new Date()
      });
      
    } catch (error) {
      console.error('Error handling admin message:', error);
      // แจ้งกลับไปยังแอดมินว่ามีข้อผิดพลาดในการส่งข้อความ
      socket.emit('adminMessageError', { 
        error: error.message 
      });
    }
  });

  // เมื่อแอดมินอ่านข้อความ
  socket.on('adminReadMessages', async (data) => {
    try {
        const { adminId, userId } = data;
        
        console.log(`Admin ${adminId} has read messages from user ${userId}`);
        
        // ใช้เมธอด markMessagesAsRead จาก Chat model
        const Chat = require('./models/Chat');
        const updatedCount = await Chat.markMessagesAsRead(userId, adminId);
        
        console.log(`Marked ${updatedCount} messages as read`);
        
        // ส่งสัญญาณไปยังผู้ใช้ว่าแอดมินได้อ่านข้อความแล้ว
        // โดยใช้ room ของผู้ใช้ที่มี format: user_{userId}
        io.to(`user_${userId}`).emit('messagesRead');
        
        // *NEW* Reset notification count for this user
        io.to('admin_room').emit('resetUserNotifications', { userId: userId });
    } catch (error) {
        console.error('Error marking messages as read:', error);
    }
  });

  // *NEW* Add event handler for reset notification count
  socket.on('resetNotificationsForUser', async (data) => {
    try {
      const { userId, adminId } = data;
      
      console.log(`Resetting notifications for user ${userId} by admin ${adminId}`);
      
      // Make sure to emit this to all admins connected
      io.to('admin_room').emit('resetUserNotifications', { userId: userId });
      
    } catch (error) {
      console.error('Error resetting notifications:', error);
    }
  });

  // Other event handlers (keep these)
  socket.on('deleteComment', async (commentId) => {
    try {
      await Comment.deleteComment(commentId);
      io.emit('commentDeleted', commentId);
    } catch (error) {
      console.error('Error deleting comment:', error);
    }
  });

  socket.on('editComment', async ({ id, content }) => {
    try {
      await Comment.editComment(id, content);
      io.emit('commentEdited', { id, content });
    } catch (error) {
      console.error('Error editing comment:', error);
    }
  });

  socket.on('deleteMessage', async (data) => {
    try {
      const { messageId, senderId } = data;
      console.log('Socket deleteMessage event received:', { messageId, senderId });
      
      const success = senderId ? 
        await Chat.softDeleteMessage(messageId, senderId) :
        await Chat.softDeleteMessage(messageId);
      
      if (success) {
        io.emit('messageDeleted', { messageId });
      }
    } catch (error) {
      console.error('Error handling message deletion:', error);
    }
  });
  
  socket.on('editMessage', async (data) => {
    try {
      const { messageId, senderId, newMessage } = data;
      const success = await Chat.editMessage(messageId, senderId, newMessage);
      
      if (success) {
        io.emit('messageEdited', { messageId, newMessage });
      }
    } catch (error) {
      console.error('Error handling message edit:', error);
    }
  });

  socket.on('notificationDeleted', (data) => {
    console.log('Notification deleted:', data);
    io.emit('notificationDeleted', data);
  });

  socket.on('sendNotification', (data) => {
    console.log('Notification received:', data);
    io.emit('notification', data);
  });

  socket.on('disconnect', () => {
    console.log('A user disconnected');
  });
});

// Also update port to use 3000
server.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

// Use the pool for querying
// เมื่อแอปพลิเคชันเริ่มทำงาน โค้ดจะทำการทดสอบการเชื่อมต่อกับฐานข้อมูลโดยใช้คำสั่ง db.execute('SELECT 1') หากเชื่อมต่อสำเร็จ จะแสดงข้อความ 'Connected to the database' ใน console
db.execute('SELECT 1')
  .then(([rows, fields]) => {
    console.log('Connected to the database');
  })
  .catch(err => {
    console.error('Error connecting to the database:', err);
  });


// Make flash messages available in your templates
app.use((req, res, next) => {
  res.locals.success = req.flash('success');
  res.locals.error = req.flash('error');
  next();
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send('Something went wrong!');
});

// catch 404 and forward to error handler
app.use(function(req, res, next) {
  next(createError(404));
});

// error handler
app.use(function(err, req, res, next) {
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};
  res.status(err.status || 500);
  res.render('error');
});

module.exports = app;

