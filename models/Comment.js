// models/Comment.js

const db = require('../routes/db-config');
const User = require('./User'); // Import User model

class Comment {
    constructor({ id, advice_id, user_id, content, createdAt }) {
        this.id = id;
        this.advice_id = advice_id;
        this.user_id = user_id;
        this.content = content;
        this.createdAt = createdAt;
        this.user = null; // Placeholder for user details
    }

    async save() {
        try {
            const insertCommentQuery = 'INSERT INTO comments (advice_id, user_id, content) VALUES (?, ?, ?)';
            const result = await db.query(insertCommentQuery, [this.advice_id, this.user_id, this.content]);
            this.id = result[0].insertId;
            this.createdAt = new Date();
        } catch (error) {
            throw new Error('Failed to save comment: ' + error.message);
        }
    }

    static async getByAdviceId(adviceId) {
        try {
            const result = await db.query('SELECT * FROM comments WHERE advice_id = ?', [adviceId]);
            const comments = result[0].map(comment => new Comment(comment));
            
            // Fetch user details for each comment
            await Promise.all(comments.map(async comment => {
                comment.user = await User.getById(comment.user_id);
                return comment;
            }));

            return comments;
        } catch (error) {
            throw new Error('Failed to fetch comments: ' + error.message);
        }
    }

    static async deleteComment(commentId) {
        try {
            const deleteCommentQuery = 'DELETE FROM comments WHERE id = ?';
            await db.query(deleteCommentQuery, [commentId]);
        } catch (error) {
            throw new Error('Failed to delete comment: ' + error.message);
        }
    }

    static async editComment(commentId, newContent) {
        try {
            const updateCommentQuery = 'UPDATE comments SET content = ? WHERE id = ?';
            await db.query(updateCommentQuery, [newContent, commentId]);
        } catch (error) {
            throw new Error('Failed to edit comment: ' + error.message);
        }
    }
}

module.exports = Comment;
