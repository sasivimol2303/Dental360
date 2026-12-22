// models/report.js
const db = require('../routes/db-config');

class Report {
  constructor({ placeName, details, userId }) {
    this.placeName = placeName;
    this.details = details;
    this.userId = userId; // เพิ่ม userId เข้าสู่ constructor
  }

  async save() {
    try {
      // Insert report data into the database
      const insertReportQuery = 'INSERT INTO reports (placeName, details, userId) VALUES (?, ?, ?)'; // เพิ่ม userId ในการ insert
      await db.query(insertReportQuery, [this.placeName, this.details, this.userId]); // เพิ่ม userId ในการ execute query
    } catch (error) {
      throw new Error('Failed to save report: ' + error.message);
    }
  }

  // Add the getByUserId method to fetch reports by user ID
  static async getByUserId(userId) {
    try {
      // Check if the deleted column exists
      const checkColumnQuery = `
        SELECT COUNT(*) AS column_exists 
        FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'reports' 
        AND COLUMN_NAME = 'deleted'`;
      
      const [columnCheck] = await db.query(checkColumnQuery);
      
      let result;
      if (columnCheck[0].column_exists > 0) {
        // If deleted column exists, only get non-deleted reports for the specified user
        result = await db.query('SELECT * FROM reports WHERE userId = ? AND (deleted = 0 OR deleted IS NULL) ORDER BY created_at DESC', [userId]);
      } else {
        // If deleted column doesn't exist, get all reports for the specified user
        result = await db.query('SELECT * FROM reports WHERE userId = ? ORDER BY created_at DESC', [userId]);
      }
      return result[0];
    } catch (error) {
      throw new Error('Failed to fetch user reports: ' + error.message);
    }
  }

  static async getAll() {
    try {
      // Check if the deleted column exists
      const checkColumnQuery = `
        SELECT COUNT(*) AS column_exists 
        FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'reports' 
        AND COLUMN_NAME = 'deleted'`;
      
      const [columnCheck] = await db.query(checkColumnQuery);
      
      let result;
      if (columnCheck[0].column_exists > 0) {
        // If deleted column exists, only get non-deleted reports
        result = await db.query('SELECT * FROM reports WHERE deleted = 0 OR deleted IS NULL');
      } else {
        // If deleted column doesn't exist, get all reports
        result = await db.query('SELECT * FROM reports');
      }
      return result[0];
    } catch (error) {
      throw new Error('Failed to fetch reports: ' + error.message);
    }
  }

  static async getById(id) {
    try {
      const result = await db.query('SELECT * FROM reports WHERE id = ?', [id]);
      if (result[0].length === 0) {
        throw new Error('Report not found');
      }
      const { id: reportId, placeName, details } = result[0][0];
      return new Report({ id: reportId, placeName, details });
    } catch (error) {
      throw new Error('Failed to fetch report details: ' + error.message);
    }
  }

  static async softDelete(id) {
    try {
      // First check if the deleted column exists
      const checkColumnQuery = `
        SELECT COUNT(*) AS column_exists 
        FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'reports' 
        AND COLUMN_NAME = 'deleted'`;
      
      const [columnCheck] = await db.query(checkColumnQuery);
      
      if (columnCheck[0].column_exists > 0) {
        // If deleted column exists, use it for soft delete
        await db.query('UPDATE reports SET deleted = 1, deleted_at = NOW() WHERE id = ?', [id]);
      } else {
        // If deleted column doesn't exist, create it first
        await db.query(`
          ALTER TABLE reports 
          ADD COLUMN deleted TINYINT(1) DEFAULT 0,
          ADD COLUMN deleted_at DATETIME DEFAULT NULL`);
          
        // Then perform the soft delete
        await db.query('UPDATE reports SET deleted = 1, deleted_at = NOW() WHERE id = ?', [id]);
      }
    } catch (error) {
      throw new Error('Failed to delete report: ' + error.message);
    }
  }

  static async update(id, { placeName, details }) {
    try {
      await db.query('UPDATE reports SET placeName = ?, details = ? WHERE id = ?', [placeName, details, id]);
    } catch (error) {
      throw new Error('Failed to update report: ' + error.message);
    }
  }
}

module.exports = Report;
