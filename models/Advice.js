const db = require('../routes/db-config');

class Advice {
  constructor({ id, placeName, initialDescription, fullDescription, image = null, viewCount = 0, likes = 0 }) {
    this.id = id;
    this.placeName = placeName;
    this.initialDescription = initialDescription;
    this.fullDescription = fullDescription;
    this.image = image;
    this.viewCount = viewCount;
    this.likes = likes;
  }

  async save() {
    try {
        let result;
        if (this.id) {
            // Update existing advice
            const updateQuery = `
                UPDATE advices 
                SET placeName = ?, 
                    initialDescription = ?, 
                    fullDescription = ?, 
                    image = ?
                WHERE id = ?
            `;
            result = await db.query(updateQuery, [
                this.placeName,
                this.initialDescription,
                this.fullDescription,
                this.image,
                this.id
            ]);
        } else {
            // Insert new advice
            const insertQuery = `
                INSERT INTO advices 
                (placeName, initialDescription, fullDescription, image, viewCount, likes) 
                VALUES (?, ?, ?, ?, ?, ?)
            `;
            result = await db.query(insertQuery, [
                this.placeName,
                this.initialDescription,
                this.fullDescription,
                this.image,
                this.viewCount,
                this.likes
            ]);
            this.id = result[0].insertId;
        }
        return this;
      } catch (error) {
          throw new Error('Failed to save advice: ' + error.message);
      }
  }

  // rich editor softDelete
  static async softDelete(id) {
    try {
        await db.query('UPDATE advices SET is_deleted = true WHERE id = ?', [id]);
    } catch (error) {
        throw new Error('Failed to delete advice: ' + error.message);
    }
  }


  // rich editor Update the getAll method to exclude soft-deleted records
  static async getAll() {
    try {
        const [rows] = await db.query('SELECT * FROM advices WHERE is_deleted = false ORDER BY id DESC');
        return rows.map(row => new Advice(row));
    } catch (error) {
        throw new Error('Failed to fetch advices: ' + error.message);
    }
  }


  // rich editor Update the getById method to exclude soft-deleted records
  static async getById(id) {
    try {
        const [rows] = await db.query('SELECT * FROM advices WHERE id = ? AND is_deleted = false', [id]);
        if (rows.length === 0) {
            throw new Error('Advice not found');
        }
        return new Advice(rows[0]);
    } catch (error) {
        throw new Error('Failed to fetch advice details: ' + error.message);
    }
  }

  // rich editor search Add this method in the Advice class
  static async searchByPlaceName(query) {
    try {
        const [rows] = await db.query(
            'SELECT * FROM advices WHERE placeName LIKE ? AND is_deleted = false',
            [`%${query}%`]
        );
        return rows.map(row => new Advice(row));
    } catch (error) {
        throw new Error('Failed to search advices: ' + error.message);
    }
  }



  static async incrementViewCount(id) {
    try {
        // สร้างคำสั่ง SQL เพื่อเพิ่มค่า viewCount ของคำแนะนำที่มี id ที่ระบุ
        const query = 'UPDATE advices SET viewCount = viewCount + 1 WHERE id = ?';
        
        // เรียกใช้เมธอด db.query เพื่อดำเนินการคำสั่ง SQL โดยส่งค่า id เป็นพารามิเตอร์
        await db.query(query, [id]);
    } catch (error) {
        throw new Error('Failed to increment view count: ' + error.message);
    }
  }

  // การเพิ่มไลค์
  static async incrementLikes(id, userId) {
    try {
      // ตรวจสอบว่าผู้ใช้ได้กดถูกใจคำแนะนำนี้ไปแล้วหรือไม่
      const checkQuery = 'SELECT * FROM user_likes WHERE user_id = ? AND advice_id = ?';
      const checkResult = await db.query(checkQuery, [userId, id]);
      if (checkResult[0].length > 0) {
        throw new Error('User has already liked this advice');
      }

       // เพิ่มจำนวน likes ในตาราง advices
      const incrementQuery = 'UPDATE advices SET likes = likes + 1 WHERE id = ?';
      await db.query(incrementQuery, [id]);

      // เพิ่มข้อมูลลงในตาราง user_likes
      const insertLikeQuery = 'INSERT INTO user_likes (user_id, advice_id) VALUES (?, ?)';
      await db.query(insertLikeQuery, [userId, id]);

      // ดึงจำนวน likes ที่อัพเดตล่าสุด
      const updatedLikesResult = await db.query('SELECT likes FROM advices WHERE id = ?', [id]);
      const updatedLikes = updatedLikesResult[0][0].likes;

      return updatedLikes;
    } catch (error) {
      throw new Error('Failed to increment likes: ' + error.message);
    }
  }

  // การลด ไลค์
  static async decrementLikes(id, userId) {
    try {
      // ตรวจสอบว่าผู้ใช้ได้กดไลค์บทความนี้หรือยัง
      const checkQuery = 'SELECT * FROM user_likes WHERE user_id = ? AND advice_id = ?';
      const checkResult = await db.query(checkQuery, [userId, id]);
      if (checkResult[0].length === 0) {
          throw new Error('User has not liked this advice');
      }

      // ลดจำนวนไลค์ในตาราง advices
      const decrementQuery = 'UPDATE advices SET likes = likes - 1 WHERE id = ?';
      await db.query(decrementQuery, [id]);

      // ลบรายการไลค์ของผู้ใช้จากตาราง user_likes
      const deleteLikeQuery = 'DELETE FROM user_likes WHERE user_id = ? AND advice_id = ?';
      await db.query(deleteLikeQuery, [userId, id]);

      // ดึงจำนวนไลค์ที่อัปเดตแล้ว
      const updatedLikesResult = await db.query('SELECT likes FROM advices WHERE id = ?', [id]);
      const updatedLikes = updatedLikesResult[0][0].likes;

      return updatedLikes;
    } catch (error) {
      throw new Error('Failed to decrement likes: ' + error.message);
    }
  }

  // delete Advices
  static async delete(id) {
    try {
      await db.query('DELETE FROM advices WHERE id = ?', [id]);
    } catch (error) {
      throw new Error('Failed to delete advice: ' + error.message);
    }
  }

  // update Advices
  static async update(id, { placeName, initialDescription, fullDescription, image }) {
    try {
      await db.query('UPDATE advices SET placeName = ?, initialDescription = ?, fullDescription = ?, image = ? WHERE id = ?', [placeName, initialDescription, fullDescription, image, id]);
    } catch (error) {
      throw new Error('Failed to update advice: ' + error.message);
    }
  }

  
  
}

module.exports = Advice;
