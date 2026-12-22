// routes/adminRoutes.js
const express = require('express');
const router = express.Router();
const { isAdmin } = require('../../middlewares/roleMiddleware');
const Report = require('../../models/Report'); 
const User = require('../../models/User');
const db = require('../../routes/db-config'); 
const {google} = require("googleapis");


router.get('/adminHome', async (req, res) => {
    try {
        if (req.session.user && req.session.user.role === 'admin') {
            // Query จำนวนผู้ใช้งานทั้งหมดในฐานข้อมูล
            const userCountQuery = 'SELECT COUNT(id) AS userCount FROM users';
            const [userCountResult] = await db.query(userCountQuery);

            // Query จำนวน advice ทั้งหมดในฐานข้อมูล
            const adviceCountQuery = 'SELECT COUNT(id) AS adviceCount FROM advices';
            const [adviceCountResult] = await db.query(adviceCountQuery);

            // Query จำนวน report ทั้งหมดในฐานข้อมูล
            const reportCountQuery = 'SELECT COUNT(id) AS reportCount FROM reports';
            const [reportCountResult] = await db.query(reportCountQuery);

            // Query จำนวน report ทั้งหมดในฐานข้อมูล
            const notificationCountQuery = 'SELECT COUNT(id) AS notificationCount FROM notifications';
            const [notificationCountResult] = await db.query(notificationCountQuery);

            // Extract จำนวนผู้ใช้งาน จำนวน advice และจำนวน report จากผลลัพธ์ของคำสั่ง SQL
            const userCount = userCountResult[0].userCount;
            const adviceCount = adviceCountResult[0].adviceCount;
            const reportCount = reportCountResult[0].reportCount;
            const notificationCount = notificationCountResult[0].notificationCount;

            res.render('adminHome', { user: req.session.user, userCount, adviceCount, reportCount, notificationCount }); // ส่งข้อมูลจำนวนผู้ใช้งาน, จำนวน advice, และจำนวน report ไปยังหน้า adminHome.ejs
        } else {
            // Redirect to login if not admin or if no user session exists
            res.redirect('/login');
        }
    } catch (error) {
        console.error('Error fetching user, advice, and report count:', error);
        res.status(500).send('Internal Server Error');
    }
});

// แสดง report ฝั่ง admin
router.get('/reportAdmin', async (req, res) => {
    try {
        if (req.session.user && req.session.user.role === 'admin') {
            const reports = await Report.getAll(); // ดึงข้อมูลรายงานทั้งหมด
            res.render('reportAdmin', { user: req.session.user, reports }); // ส่งข้อมูลรายงานไปที่หน้า reportAdmin.ejs
        } else {
            // Redirect to login if not admin or if no user session exists
            res.redirect('/login');
        }
    } catch (error) {
        console.error('Error fetching reports:', error);
        res.status(500).send('Internal Server Error');
    }
});



// Add DELETE endpoint for AJAX requests
router.delete('/report/delete/:id', async (req, res) => {
    try {
        const reportId = req.params.id;
        await Report.softDelete(reportId);
        res.json({ success: true, message: 'ลบรายงานปัญหาเรียบร้อยแล้ว' });
    } catch (error) {
        console.error('Error deleting report:', error);
        res.status(500).json({ success: false, message: 'ไม่สามารถลบรายงานปัญหาได้: ' + error.message });
    }
});

// routes/adminRoutes.js
router.get('/adminHome/data', async (req, res) => {
    try {
        // ดึงข้อมูลจาก Google Sheets
        const auth = new google.auth.GoogleAuth({
            keyFile: "credentials.json",
            scopes: "https://www.googleapis.com/auth/spreadsheets",
        });

        const client = await auth.getClient();
        const googleSheets = google.sheets({ version: "v4", auth: client });
        const spreadsheetId = '1mxM7cTwTT1FkPFAtgd8DOQp5okIFdsG0rIE8KPQixrI';

        const getRows = await googleSheets.spreadsheets.values.get({
            auth,
            spreadsheetId,
            range: "Form Responses 1",
        });

        res.json(getRows.data); // ส่งข้อมูล JSON กลับไปที่ฝั่งลูกค้า
    } catch (error) {
        console.error('Error fetching data from Google Sheets:', error);
        res.status(500).send('Error fetching data');
    }
});



router.get('/mapAdmin', async (req, res) => {
    res.render('mapAdmin', { user: req.session.user}); // ส่งข้อมูลจำนวนผู้ใช้งาน, จำนวน advice, และจำนวน report ไปยังหน้า adminHome.ejs
      
});

module.exports = router;
