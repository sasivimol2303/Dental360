const express = require('express');
const router = express.Router();
const Search = require('../../models/Search');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const io = require('socket.io-client')('http://localhost:3306');
const { isAdmin, isAuthenticated } = require('../../middlewares/authMiddleware');

// GET route for notification form  ..searchAll
router.get('/searchall', isAdmin, async function(req, res, next) {
    const query = req.query.query || '';  // Get the search query from URL parameters, default to empty string
    let searchData = [];
    let isSearchResult = false;  // Add flag for search results

    try {
        if (query) {
            searchData = await Search.search(query);  // Fetch search results if there's a query
            isSearchResult = true;  // Set flag to true when we have a search query
        } else {
            searchData = await Search.getAll();  // Fetch all data if no query
        }

        res.render('searchAll', {
            user: req.session.user,
            searchData: searchData,
            query: query,
            isSearchResult: isSearchResult  // Pass the flag to the template
        });
    } catch (error) {
        res.status(500).send('Failed to fetch search data: ' + error.message);
    }
});


// GET route for notification form  ..add-search
router.get('/add-search', isAdmin, function(req, res, next) {
    res.render('add-search', {
        user: req.session.user,
        message: {} // Pass an empty object if no message is defined
    });
});

router.post('/addLocation', isAdmin, async function(req, res) {
    const { position, location, link } = req.body;  // Get the link from the form

    try {
        const newSearch = new Search({ position, location, link });  // Include link in the model
        await newSearch.save();  // Save to the database
        
        // Redirect with success notification
        res.redirect('/searchall?notification=' + encodeURIComponent('เพิ่มตำแหน่งเรียบร้อยแล้ว') + '&type=success');
    } catch (error) {
        // Redirect with error notification
        res.redirect('/add-search?notification=' + encodeURIComponent('ไม่สามารถเพิ่มตำแหน่งได้: ' + error.message) + '&type=error');
    }
});



// GET route for editing search data
router.get('/edit-search/:id', isAdmin, async function(req, res) {
    const { id } = req.params;

    try {
        const searchData = await Search.getById(id); // Fetch the data by ID
        res.render('edit-search', {
            user: req.session.user,
            searchData: searchData, // Pass the existing data to the template
            message: {}
        });
    } catch (error) {
        res.status(500).send('Failed to fetch search data: ' + error.message);
    }
});

router.post('/update-search/:id', isAdmin, async function(req, res) {
    const { id } = req.params;
    const { position, location, link } = req.body;

    try {
        await Search.update(id, { position, location, link });
        // Redirect with success notification
        res.redirect('/searchall?notification=' + encodeURIComponent('อัพเดตตำแหน่งเรียบร้อยแล้ว') + '&type=success');
    } catch (error) {
        // Redirect back to edit page with error notification
        res.redirect(`/edit-search/${id}?notification=${encodeURIComponent('ไม่สามารถอัพเดตตำแหน่งได้: ' + error.message)}&type=error`);
    }
});

// DELETE route for deleting search data - replace the GET route with this
router.delete('/delete-search/:id', isAdmin, async function(req, res) {
    const { id } = req.params;

    try {
        await Search.softDelete(id); // Assuming softDelete is the method you want to use
        res.json({ success: true, message: 'ลบตำแหน่งเรียบร้อยแล้ว' });
    } catch (error) {
        console.error('Error deleting search item:', error);
        res.status(500).json({ success: false, message: 'ไม่สามารถลบตำแหน่งได้', error: error.message });
    }
});


module.exports = router;
