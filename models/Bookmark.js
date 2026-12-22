const db = require('../routes/db-config');

class Bookmark {
    static async create(userId, adviceId) {
        try {
            const insertQuery = 'INSERT INTO bookmarks (user_id, advice_id) VALUES (?, ?)';
            await db.query(insertQuery, [userId, adviceId]);
        } catch (error) {
            throw new Error('Failed to create bookmark: ' + error.message);
        }
    }

    static async delete(userId, adviceId) {
        try {
            const deleteQuery = 'DELETE FROM bookmarks WHERE user_id = ? AND advice_id = ?';
            await db.query(deleteQuery, [userId, adviceId]);
        } catch (error) {
            throw new Error('Failed to delete bookmark: ' + error.message);
        }
    }

    // user
    static async getBookmarksByUser(userId) {
        try {
            const selectQuery = 'SELECT * FROM bookmarks WHERE user_id = ?';
            const result = await db.query(selectQuery, [userId]);
            return result[0]; // Return all bookmarks for the user
        } catch (error) {
            throw new Error('Failed to get bookmarks: ' + error.message);
        }
    }
}

module.exports = Bookmark;
