const db = require('../routes/db-config');
const User = require('./User'); // Import User model (if necessary for user data)

class Chat {
    // Remove image_url from constructor
    constructor({ id, sender_id, sender_username, receiver_id, receiver_type, message, created_at, is_read = false }) {
        this.id = id;
        this.sender_id = sender_id;
        this.sender_username = sender_username;
        this.receiver_id = receiver_id;
        this.receiver_type = receiver_type;
        this.message = message;
        this.created_at = created_at;
        this.is_read = is_read;
    }
    
    // Modify createChat to not use image_url
    static async createChat({ sender_id, sender_username, receiver_id, receiver_type, message, reply_to = null }) {
        try {
            const query = 'INSERT INTO chats (sender_id, sender_username, receiver_id, receiver_type, message, reply_to, is_read) VALUES (?, ?, ?, ?, ?, ?, ?)';
            const values = [sender_id, sender_username, receiver_id, receiver_type, message, reply_to, false];
            const [result] = await db.execute(query, values);
            
            // Get the inserted record to return it
            if (result.insertId) {
                const [rows] = await db.execute('SELECT * FROM chats WHERE id = ?', [result.insertId]);
                if (rows.length > 0) {
                    return new Chat(rows[0]);
                }
            }
            
            return { id: result.insertId };
        } catch (error) {
            throw new Error('Failed to save chat: ' + error.message);
        }
    }

    // Get all chats from the database
    static async getChats() {
        try {
            const query = 'SELECT * FROM chats ORDER BY created_at DESC'; // Modify query as needed
            const [rows] = await db.query(query);
            return rows; // Returns the chat data
        } catch (error) {
            throw new Error('Failed to retrieve chats: ' + error.message);
        }
    }

    // searchChats
    static async searchChatsBySenderName(senderName) {
        try {
            const query = `
                SELECT c.sender_id, u.name AS sender_name, u.image AS sender_image, 
                       c.message, c.created_at, c.receiver_type
                FROM chats c
                JOIN users u ON c.sender_id = u.id
                WHERE u.name LIKE ?
                AND c.receiver_type = 'admin'
                AND c.created_at = (
                    SELECT MAX(created_at)
                    FROM chats
                    WHERE sender_id = c.sender_id
                    AND receiver_type = 'admin'
                )
                ORDER BY c.created_at DESC
            `;
            const [rows] = await db.query(query, [`%${senderName}%`]);
            return rows;
        } catch (error) {
            console.error('Error in searchChatsBySenderName:', error.message);
            throw error;
        }
    }

    // Get specific chats for a user
    static async getUserChats(userId) {
        try {
            const query = `
                SELECT * FROM chats 
                WHERE sender_id = ? OR receiver_id = ? 
                ORDER BY created_at ASC
            `;
            const [rows] = await db.query(query, [userId, userId]);
            return rows; // Return chat rows for the specific user
        } catch (error) {
            throw new Error('Failed to retrieve user-specific chats: ' + error.message);
        }
    }

    // Get chats for admin, with the latest messages
    static async getChatsForAdmin() {
        const query = `
            WITH LatestMessages AS (
                SELECT 
                    c.id,
                    c.sender_id,
                    c.receiver_id,
                    c.message,
                    c.created_at,
                    c.receiver_type,
                    ROW_NUMBER() OVER (
                        PARTITION BY 
                            CASE 
                                WHEN c.receiver_type = 'admin' THEN c.sender_id
                                ELSE c.receiver_id
                            END 
                        ORDER BY c.created_at DESC
                    ) as rn
                FROM chats c
                WHERE c.receiver_type IN ('admin', 'user')
            )
            SELECT 
                lm.id,
                lm.message,
                lm.created_at,
                CASE 
                    WHEN lm.receiver_type = 'admin' THEN lm.sender_id
                    ELSE lm.receiver_id
                END as user_id,
                u.name AS sender_name,
                u.image AS sender_image,
                lm.receiver_type,
                CASE 
                    WHEN lm.receiver_type = 'user' THEN 'Admin Reply'
                    ELSE 'User Message'
                END as message_type
            FROM LatestMessages lm
            INNER JOIN users u ON (
                CASE 
                    WHEN lm.receiver_type = 'admin' THEN lm.sender_id
                    ELSE lm.receiver_id
                END = u.id
            )
            WHERE rn = 1
            ORDER BY lm.created_at DESC
        `;
        try {
            const [rows] = await db.execute(query);
            return rows;
        } catch (error) {
            console.error('Error in getChatsForAdmin:', error);
            throw new Error('Failed to retrieve admin chats: ' + error.message);
        }
    }

    // Chat.js - Update the getMessagesBySenderId method
    static async getMessagesBySenderId(senderId) {
        try {
            const query = `
                SELECT c.id, c.sender_id, c.sender_username, c.receiver_id, c.receiver_type, 
                       c.message, c.created_at, c.is_read, u.name AS sender_name, u.image AS sender_image,
                       CASE 
                           WHEN c.receiver_type = 'admin' THEN u.name
                           ELSE (SELECT name FROM users WHERE id = c.sender_id)
                       END AS display_name,
                       CASE 
                           WHEN c.receiver_type = 'admin' THEN u.image
                           ELSE (SELECT image FROM users WHERE id = c.sender_id)
                       END AS display_image
                FROM chats c
                INNER JOIN users u ON c.sender_id = u.id
                WHERE ((c.sender_id = ? AND c.receiver_type = 'admin') 
                   OR (c.receiver_id = ? AND c.receiver_type = 'user'))
                ORDER BY c.created_at ASC
            `;
            const [rows] = await db.query(query, [senderId, senderId]);
            
            // Automatically mark messages from this sender as read when admin retrieves them
            await Chat.markMessagesAsRead(senderId);
            
            // Also mark chat notifications as read in notifications table
            await Chat.markChatNotificationsAsRead(senderId);
            
            // Process each message to extract image URLs
            return rows.map(row => {
                const { messageText, imageUrl } = Chat.extractImageFromMessage(row.message);
                return {
                    ...row,
                    processed_message: messageText,
                    image_url: imageUrl
                };
            });
        } catch (error) {
            throw new Error('Failed to retrieve messages: ' + error.message);
        }
    }

    // Mark messages as read when admin views them
    static async markMessagesAsRead(userId, adminId) {
        try {
            // อัปเดตสถานะข้อความเป็น "อ่านแล้ว" สำหรับข้อความจากผู้ใช้ถึงแอดมิน
            const query = `
                UPDATE chats 
                SET is_read = true 
                WHERE sender_id = ? 
                AND receiver_type = 'admin' 
                AND is_read = false
            `;
            const [result] = await db.execute(query, [userId]);
            
            // ส่งคืนจำนวนแถวที่อัปเดต
            return result.affectedRows;
        } catch (error) {
            console.error('Failed to mark messages as read:', error);
            throw new Error('Failed to mark messages as read: ' + error.message);
        }
    }

    // Add this new method to mark admin messages as read
    static async markAdminMessagesAsRead(userId) {
        try {
            // Update messages from admin to user as read
            const query = `
                UPDATE chats 
                SET is_read = true 
                WHERE receiver_id = ? 
                AND receiver_type = 'user' 
                AND is_read = false
            `;
            const [result] = await db.execute(query, [userId]);
            
            // Return the number of rows updated
            return result.affectedRows;
        } catch (error) {
            console.error('Failed to mark admin messages as read:', error);
            throw new Error('Failed to mark admin messages as read: ' + error.message);
        }
    }

    // Soft delete a message
    static async softDeleteMessage(messageId, senderId = null) {
        try {
            let query;
            let params;
            
            if (senderId) {
                // Only allow deletion if user is the sender
                query = `UPDATE chats SET is_deleted = true WHERE id = ? AND sender_id = ?`;
                params = [messageId, senderId];
            } else {
                // Admin can delete any message
                query = `UPDATE chats SET is_deleted = true WHERE id = ?`;
                params = [messageId];
            }
            
            const [result] = await db.execute(query, params);
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Error soft deleting message:', error);
            throw new Error('Failed to delete message: ' + error.message);
        }
    }

    // Edit a message
    static async editMessage(messageId, senderId, newMessage) {
        try {
            const query = `UPDATE chats SET message = ? WHERE id = ? AND sender_id = ?`;
            const [result] = await db.execute(query, [newMessage, messageId, senderId]);
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Error editing message:', error);
            throw new Error('Failed to edit message: ' + error.message);
        }
    }

    // Add this method to the Chat class

    // Extract image URL from message text - improved version
    static extractImageFromMessage(message) {
        if (!message) return { messageText: '', imageUrl: null };
        
        // Better regex to handle different formats and variations
        const imageRegex = /\[Image:\s*([^\]]+)\]/;
        const match = message.match(imageRegex);
        
        if (match && match[1]) {
            const imageUrl = match[1].trim();
            // Remove the [Image: URL] text from the message completely
            const messageText = message.replace(imageRegex, '').trim();
            return { messageText, imageUrl };
        }
        
        return { messageText: message, imageUrl: null };
    }

    // Add new method to mark chat notifications as read
    static async markChatNotificationsAsRead(senderId) {
        try {
            // Find the first admin user
            const [adminResult] = await db.execute('SELECT id FROM users WHERE role = "admin" ORDER BY id ASC LIMIT 1');
            if (!adminResult || adminResult.length === 0) {
                console.log('No admin found to mark notifications as read');
                return 0;
            }
            
            const adminId = adminResult[0].id;
            
            // Check if notifications table has sender_id column
            let query;
            let params;
            
            try {
                // First try to update using sender_id column if it exists
                query = `
                    UPDATE notifications 
                    SET is_read = true 
                    WHERE user_id = ? 
                    AND sender_id = ? 
                    AND is_read = false
                    AND deleted_at IS NULL
                `;
                params = [adminId, senderId];
                const [result] = await db.execute(query, params);
                
                if (result.affectedRows > 0) {
                    console.log(`Marked ${result.affectedRows} notifications as read using sender_id`);
                    return result.affectedRows;
                }
            } catch (error) {
                console.log('Falling back to message content search for notifications');
            }
            
            // If no rows affected or error, fall back to matching by message content
            // Get the sender's username to search in message content
            const [userResult] = await db.execute('SELECT username, name FROM users WHERE id = ?', [senderId]);
            if (!userResult || userResult.length === 0) {
                return 0;
            }
            
            const senderUsername = userResult[0].username;
            const senderName = userResult[0].name || userResult[0].username;
            
            // Update notifications based on message content containing the sender's username or name
            query = `
                UPDATE notifications 
                SET is_read = true 
                WHERE user_id = ? 
                AND (
                    (message LIKE ? OR message LIKE ?) 
                    OR (title LIKE '%แชท%' AND message LIKE ?)
                )
                AND is_read = false
                AND deleted_at IS NULL
            `;
            params = [adminId, `%${senderUsername}%`, `%${senderName}%`, '%ส่งข้อความ%'];
            
            const [fallbackResult] = await db.execute(query, params);
            console.log(`Marked ${fallbackResult.affectedRows} notifications as read by message content`);
            
            return fallbackResult.affectedRows;
        } catch (error) {
            console.error('Error marking chat notifications as read:', error);
            return 0; // Return 0 to indicate no notifications were marked as read
        }
    }
    
    // Reset chat notifications for specific user (for notification system integration)
    static async resetChatNotifications(senderId, adminId) {
        try {
            // Mark all chat messages as read
            await Chat.markMessagesAsRead(senderId);
            
            // Mark all chat notifications as read
            const count = await Chat.markChatNotificationsAsRead(senderId);
            
            return { success: true, count };
        } catch (error) {
            console.error('Error resetting chat notifications:', error);
            return { success: false, error: error.message };
        }
    }

    // Add method to get count of unread messages
    static async getUnreadMessagesCount(userId) {
        try {
            const query = `
                SELECT COUNT(*) as count 
                FROM chats 
                WHERE receiver_id = ? 
                AND receiver_type = 'user' 
                AND is_read = false
            `;
            const [rows] = await db.execute(query, [userId]);
            return rows[0].count;
        } catch (error) {
            console.error('Error counting unread messages:', error);
            return 0;
        }
    }
}

module.exports = Chat;
