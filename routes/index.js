// index.js

var express = require('express');
var router = express.Router();
const Notification = require('../models/Notification'); // Add Notification model import
const Search = require('../models/Search');

/* GET home page. */
router.get('/', function(req, res, next) {
  res.render('index');
});

// Modified map1 route to allow access without authentication
// and handle notifications properly
router.get('/map1', async function (req, res) {
  const user = req.session.user; // This might be undefined for non-authenticated users
  const query = req.query.query || ''; // Get the search query from the URL
  let searchData = []; // Initialize search results
  let notifications = [];
  let notificationCount = 0;
  let topSearches = [];

  try {
    // Only attempt to get notifications if user is authenticated
    if (user) {
      try {
        notifications = await Notification.getByUserId(user.id);
        // Get UNREAD notifications for count (instead of all notifications)
        const unreadNotifications = await Notification.getUnreadByUserId(user.id);
        notificationCount = unreadNotifications.length; // Fix: only count unread notifications
      } catch (notifError) {
        console.warn('Could not load notifications:', notifError.message);
        // Continue with empty notifications
      }
    }

    // Perform search if a query is provided (available to all users)
    if (query && typeof Search !== 'undefined' && typeof Search.search === 'function') {
      try {
        searchData = await Search.search(query);
      } catch (searchError) {
        console.warn('Search failed:', searchError.message);
        searchData = [];
      }
    } else {
      // Provide empty search data if no query or Search is not defined
      searchData = [];
    }

    // Get top searches with error handling
    try {
      if (typeof Search !== 'undefined' && typeof Search.getTopSearched === 'function') {
        topSearches = await Search.getTopSearched(6);
      }
    } catch (topSearchError) {
      console.warn('Failed to get top searches:', topSearchError.message);
      topSearches = [];
    }

    // Render the map1 template with conditional data
    res.render('map1', {
      user, // Will be undefined for non-authenticated users
      notifications, // Empty array if not authenticated
      notificationCount, // 0 if not authenticated
      searchData, // Available to all users
      query, // Available to all users
      isAuthenticated: !!user, // Boolean based on whether user exists
      topSearches // Add top searches to the render data
    });
  } catch (error) {
    console.error('Error loading map1:', error);
    // More detailed error response to help diagnose production issues
    res.status(500).send(`Failed to load map1: ${error.message}. Stack: ${error.stack}`);
  }
});

// Route for handling real-time search requests
router.get('/api/search', async (req, res) => {
  try {
    const query = req.query.query || '';
    
    // Only perform search if query has at least 1 character
    if (query.length > 0 && typeof Search !== 'undefined' && typeof Search.search === 'function') {
      // Check type of input for logging
      const isEnglishOrNumeric = /^[A-Za-z0-9\s]+$/.test(query);
      console.log(`Processing ${isEnglishOrNumeric ? 'precise' : 'broad'} search for: "${query}"`);
      
      try {
        const results = await Search.search(query);
        return res.json({ 
          success: true, 
          results,
          inputType: isEnglishOrNumeric ? 'english_numeric' : 'thai_mixed' 
        });
      } catch (searchError) {
        console.error('Search execution error:', searchError);
        return res.status(500).json({ 
          success: false, 
          message: 'เกิดข้อผิดพลาดในการค้นหา: ' + searchError.message 
        });
      }
    } else {
      // Return empty results if no query or search function unavailable
      return res.json({ success: true, results: [] });
    }
  } catch (error) {
    console.error('Search error:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'เกิดข้อผิดพลาดในการค้นหา: ' + error.message 
    });
  }
});

module.exports = router;
