const express = require('express');
const router = express.Router();
const { isAdmin } = require('../middlewares/authMiddleware');
const { fetchLatestChatMessages } = require('../controllers/chatController');

// ...existing code...

// Add a new route to fetch partial chat list without layout
router.get('/adminChat/partialList', isAdmin, async (req, res) => {
  try {
    // Reuse the same logic from your adminChat route to fetch chat messages
    const chatMessages = await fetchLatestChatMessages(req.session.admin.id);
    
    // Render just the chat list partial (no layout)
    res.render('partials/adminChatList', { 
      chatMessages, 
      admin: req.session.admin 
    });
  } catch (error) {
    console.error('Error fetching partial chat list:', error);
    res.status(500).send('Error loading chat list');
  }
});

// ...existing code...

module.exports = router;