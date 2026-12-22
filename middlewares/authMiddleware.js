module.exports = {
  // ตรวจสอบว่าผู้ใช้เข้าสู่ระบบหรือไม่
  isAuthenticated: function (req, res, next) {
    if (req.session && req.session.user) {
      return next();
    } else {
      res.redirect('/login');
    }
  },
  // ตรวจสอบว่าผู้ใช้เข้าสู่ระบบและเป็นผู้ดูแลระบบหรือไม่
  isAdmin: function (req, res, next) {
    if (req.session && req.session.user && req.session.user.role === 'admin') {
      return next();
    } else {
      res.redirect('/login');
    }
  },
  
  // เพิ่มฟังก์ชันตรวจสอบว่าผู้ใช้เป็นผู้ใช้ทั่วไป (ไม่ใช่แอดมิน)
  isUser: function (req, res, next) {
    if (req.session && req.session.user) {
      if (req.session.user.role === 'admin') {
        // ถ้าเป็นแอดมิน ให้ redirect ไปหน้าแอดมิน
        return res.redirect('/adminHome');
      }
      // ถ้าเป็นผู้ใช้ทั่วไป ให้ผ่านไป
      return next();
    } else {
      res.redirect('/login');
    }
  },

  // Alias สำหรับ ensureAuthenticated เพื่อใช้ชื่อให้เหมาะกับความต้องการ
  ensureAuthenticated: function (req, res, next) {
    return module.exports.isAuthenticated(req, res, next);
  },
};


