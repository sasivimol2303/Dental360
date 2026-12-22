const bcrypt = require('bcrypt');
const db = require('../routes/db-config');

class User {
  // กำหนดค่าเริ่มต้นของอ็อบเจกต์ User โดยรับพารามิเตอร์ต่าง ๆ
  constructor({ name, email, role = 'user', password = null, authProvider = null, oauthId = null, image = null, username = null, phoneNumber = null, gender = null, birthdate = null }) {
    this.name = name; // กำหนดค่า name ของผู้ใช้
    this.email = email;
    this.password = password;
    this.role = role;
    this.verified = false;  
    this.verificationToken = null;  
    this.authProvider = authProvider;  
    this.oauthId = oauthId;  
    this.image = image; 
    this.username = username; 
    this.phoneNumber = phoneNumber || '-';
    this.gender = gender || '-';
    this.birthdate = birthdate || '-';
  }

  async save() {
    try {
      // ตัวแปร hashedPassword และกำหนดให้มีค่าเริ่มต้นเป็น null ซึ่งจะถูกใช้เพื่อเก็บรหัสผ่านที่ถูกเข้ารหัสไว้ หากมีการระบุรหัสผ่าน
      let hashedPassword = null;
      if (this.password) {
        const saltRounds = 10;
        const salt = await bcrypt.genSalt(saltRounds);
        hashedPassword = await bcrypt.hash(this.password, salt);
      }

      // เตรียมค่าคอลัมน์
      const columns = ['name', 'email', 'password', 'verificationToken', 'authProvider', 'oauthId', 'verified', 'image', 'username', 'phoneNumber', 'gender', 'birthdate'];
      const values = [this.name, this.email, hashedPassword, this.verificationToken, this.authProvider, this.oauthId, this.verified, this.image, this.username, this.phoneNumber, this.gender, this.birthdate];

      // Generate INSERT INTO query
      const insertUserQuery = `INSERT INTO users (${columns.join(', ')}) VALUES (${Array(values.length).fill('?').join(', ')})`;

      // เพิ่มข้อมูลผู้ใช้ลงในฐานข้อมูล
      await db.query(insertUserQuery, values);
    } catch (error) {
      throw new Error('Failed to save user: ' + error.message);
    }
  }

  // เมธอดเพิ่มฟังก์ชันอัปโหลดรูปภาพ
  async uploadImage(imageData) {
    try {
      // ดำเนินการบันทึกรูปภาพลงในฐานข้อมูลหรือทำอย่างอื่นตามที่คุณต้องการ
      this.image = imageData; // ให้รูปภาพของผู้ใช้เป็นข้อมูลรูปภาพที่รับเข้ามา
      // บันทึกผู้ใช้ลงในฐานข้อมูล หรืออื่น ๆ
    } catch (error) {
      throw new Error('Failed to upload image: ' + error.message);
    }
  }

  // Keep the static method and verifyEmail method unchanged
  static async getById(id) {
    try {
        const result = await db.query('SELECT * FROM users WHERE id = ?', [id]);
        return result[0][0]; // Return the first user found
    } catch (error) {
        throw new Error('Failed to get user by id: ' + error.message);
    }
  }

  // Add method to verify a token
  static async verifyUserByToken(token) {
    try {
      const result = await db.query('SELECT * FROM users WHERE verificationToken = ?', [token]);
      if (result[0].length === 0) {
        throw new Error('Invalid verification token');
      }
      
      const user = result[0][0];
      await db.query('UPDATE users SET verified = TRUE, verificationToken = NULL WHERE id = ?', [user.id]);
      
      return true;
    } catch (error) {
      throw new Error('Failed to verify user: ' + error.message);
    }
  }
}

module.exports = User;
