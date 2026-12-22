// middlewares/roleMiddleware.js

function isAdmin(req, res, next) {
    if (req.session.user && req.session.user.role === 'admin') {
        next();
    } else {
        res.status(403).send('Access denied. Admins only.');
    }
}

function isUser(req, res, next) {
    if (req.session.user && req.session.user.role !== 'admin') {
        next();
    } else {
        // หากเป็น admin ให้ redirect ไปที่หน้า adminHome
        res.redirect('/login');
    }
}

module.exports = { isAdmin, isUser };
