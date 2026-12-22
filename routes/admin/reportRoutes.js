const express = require('express');
const router = express.Router();
const Report = require('../../models/Report');
const { isAdmin } = require('../../middlewares/authMiddleware');

// GET route for reportAdmin page
router.get('/reportAdmin', isAdmin, async (req, res) => {
    try {
        const reports = await Report.getAll();
        res.render('reportAdmin', { 
            reports,
            user: req.session.user
        });
    } catch (error) {
        console.error('Error fetching reports:', error);
        res.status(500).send('Internal Server Error');
    }
});



// Add a POST route as a fallback for browsers that don't support DELETE
router.post('/report/delete/:id', isAdmin, async (req, res) => {
    try {
        const reportId = req.params.id;
        await Report.softDelete(reportId);
        res.redirect('/reportAdmin?notification=' + encodeURIComponent('ลบรายงานปัญหาเรียบร้อยแล้ว') + '&type=success');
    } catch (error) {
        console.error('Error deleting report:', error);
        res.redirect('/reportAdmin?notification=' + encodeURIComponent('ไม่สามารถลบรายงานปัญหาได้: ' + error.message) + '&type=error');
    }
});

module.exports = router;