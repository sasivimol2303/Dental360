// up


const db = require('../routes/db-config');
const moment = require('moment'); // ใช้สำหรับจัดรูปแบบเวลา

class Notification {
    constructor({ id, user_id, title, message, sent_at, is_read, image_url }) {
        this.id = id;
        this.user_id = user_id;
        this.title = title;
        this.message = message;
        this.sent_at = sent_at;
        this.is_read = is_read;
        this.image_url = image_url;
    }

    async searchByTitle(title) {
        const [rows] = await db.execute(
          'SELECT * FROM notifications WHERE title LIKE ? ORDER BY created_at DESC',
          [`%${title}%`]
        );
        return rows;
      }

    async save() {
        try {
            console.log('Saving notification:', this);
            // คำสั่ง SQL สำหรับเพิ่มการแจ้งเตือนใหม่ลงในฐานข้อมูล
            const insertNotificationQuery = `
                INSERT INTO notifications (user_id, title, message, sent_at, is_read, image_url)
                VALUES (?, ?, ?, NOW(), FALSE, ?)
            `;
            const result = await db.query(insertNotificationQuery, [this.user_id, this.title, this.message, this.image_url]);
            console.log('Notification saved successfully, result:', result);
        } catch (error) {
            // หากเกิดข้อผิดพลาดในการบันทึกการแจ้งเตือน จะโยนข้อผิดพลาดใหม่
            console.error('Failed to save notification:', error.message);
            throw new Error('Failed to save notification: ' + error.message);
        }
    }

    static async saveForAllUsers(notificationData) {
        try {
            // Extract data from the parameter
            const { title, message, image_url, type, sender_id, sender_name } = notificationData;
            
            // Validate required fields
            if (!title || !message) {
                throw new Error('Title and message are required for notifications');
            }
            
            // Get all user IDs
            const usersResult = await db.query('SELECT id FROM users');
            const userIds = usersResult[0].map(user => user.id);
            
            // Try inserting with all fields first
            try {
                const insertQuery = `
                    INSERT INTO notifications 
                    (user_id, title, message, image_url, type, sender_id, sender_name, sent_at, is_read)
                    VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), FALSE)
                `;
                
                // Add notification for each user
                for (const userId of userIds) {
                    await db.query(insertQuery, [
                        userId, 
                        title, 
                        message, 
                        image_url || null, 
                        type || 'admin_announcement',
                        sender_id || null,
                        sender_name || null
                    ]);
                }
            } catch (err) {
                // If the extended fields don't exist, fall back to basic insert
                console.log('Falling back to basic notification insert:', err.message);
                
                const basicInsertQuery = `
                    INSERT INTO notifications 
                    (user_id, title, message, image_url, sent_at, is_read)
                    VALUES (?, ?, ?, ?, NOW(), FALSE)
                `;
                
                // Add notification for each user with basic fields
                for (const userId of userIds) {
                    await db.query(basicInsertQuery, [
                        userId, 
                        title, 
                        message, 
                        image_url || null
                    ]);
                }
            }
            
            console.log(`Notification sent to ${userIds.length} users successfully`);
        } catch (error) {
            console.error('Failed to send notification to all users:', error.message);
            throw new Error('Failed to send notification to all users: ' + error.message);
        }
    }

    static async getByUserId(userId) {
        try {
            const query = `
                SELECT * FROM notifications 
                WHERE user_id = ? 
                AND deleted_at IS NULL 
                ORDER BY sent_at DESC
            `;
            const [rows] = await db.execute(query, [userId]);
            
            // Process results to add additional fields
            return rows.map(notification => {
                // Format date
                const sent_at = new Date(notification.sent_at);
                notification.formattedDate = sent_at.toLocaleString('th-TH', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });
                
                return {
                    ...notification,
                    timeElapsed: moment(sent_at).fromNow()
                };
            });
        } catch (error) {
            console.error('Error getting notifications:', error);
            throw error;
        }
    }

    static async getById(notificationId) {
        try {
            // คำสั่ง SQL สำหรับดึงข้อมูลการแจ้งเตือนตาม ID ที่ระบุ
            const query = 'SELECT * FROM notifications WHERE id = ?';
            const result = await db.query(query, [notificationId]);
            if (result[0].length > 0) {
                return new Notification(result[0][0]);
            }
            return null; // หากไม่พบข้อมูลการแจ้งเตือน
        } catch (error) {
            // หากเกิดข้อผิดพลาดในการดึงการแจ้งเตือนตาม ID จะโยนข้อผิดพลาดใหม่
            throw new Error('Failed to fetch notification by ID: ' + error.message);
        }
    }

    static async markAsRead(notificationId) {
        try {
            // คำสั่ง SQL สำหรับอัปเดตสถานะการอ่านการแจ้งเตือนเป็น TRUE
            const updateNotificationQuery = 'UPDATE notifications SET is_read = TRUE WHERE id = ?';
            await db.query(updateNotificationQuery, [notificationId]);
        } catch (error) {
            // หากเกิดข้อผิดพลาดในการอัปเดตสถานะการอ่าน จะโยนข้อผิดพลาดใหม่
            throw new Error('Failed to mark notification as read: ' + error.message);
        }
    }

    // admin
    static async getAllNotifications() {
        try {
            const query = 'SELECT * FROM notifications WHERE deleted_at IS NULL ORDER BY sent_at DESC';
            const result = await db.query(query);
            return result[0].map(notification => {
                notification.timeElapsed = moment(notification.sent_at).fromNow();
                return new Notification(notification);
            });
        } catch (error) {
            throw new Error('Failed to fetch all notifications: ' + error.message);
        }
    }



    static async searchNotifications(query) {
        try {
            const searchQuery = `
                SELECT * FROM notifications 
                WHERE (title LIKE ?) 
                AND deleted_at IS NULL 
                ORDER BY sent_at DESC
            `;
            const searchTerm = `%${query}%`;
            const [results] = await db.query(searchQuery, [searchTerm, searchTerm]);
            
            return results.map(notification => {
                notification.timeElapsed = moment(notification.sent_at).fromNow();
                return new Notification(notification);
            });
        } catch (error) {
            console.error('Failed to search notifications:', error);
            throw new Error('Failed to search notifications: ' + error.message);
        }
    }

    static async searchByTitle(title) {
        const query = 'SELECT * FROM notifications WHERE title LIKE ? AND deleted_at IS NULL ORDER BY sent_at DESC';
        const [rows] = await db.execute(query, [`%${title}%`]);
        return rows;
    }

    static async getAll() {
        const query = 'SELECT * FROM notifications WHERE deleted_at IS NULL ORDER BY sent_at DESC';
        const [rows] = await db.execute(query);
        return rows;
    }
  

    static async updateNotification(notificationId, title, message, image_url) {
        try {
            const updateQuery = `
                UPDATE notifications 
                SET title = ?, message = ?, image_url = ?
                WHERE id = ? AND deleted_at IS NULL
            `;
            await db.query(updateQuery, [title, message, image_url, notificationId]);
            console.log('Notification updated:', notificationId);
        } catch (error) {
            console.error('Failed to update notification:', error.message);
            throw new Error('Failed to update notification: ' + error.message);
        }
    }

    static async softDeleteNotifications(notificationIds) {
        try {
            if (Array.isArray(notificationIds) && notificationIds.length > 0) {
                const query = `
                    UPDATE notifications
                    SET deleted_at = NOW()
                    WHERE id IN (?) AND deleted_at IS NULL
                `;
                await db.query(query, [notificationIds]);  // ส่งค่า notificationIds ที่เป็น array
                console.log('Soft deleted notifications:', notificationIds);
            } else {
                console.log('Invalid notification IDs');
            }
        } catch (error) {
            console.error('Failed to soft delete notifications:', error.message);
            throw new Error('Failed to soft delete notifications: ' + error.message);
        }
    }
    
    // Add a static create method to properly insert notifications
    static async create(notificationData) {
        try {
            console.log('Creating notification with data:', notificationData);
            
            // Extract data from the parameter - only use fields that exist in your database
            const { user_id, title, message, image_url, sender_id, sender_username } = notificationData;
            
            // Insert query for notifications - adding sender_id and sender_username if available
            let insertQuery;
            let params;
            
            // Check if database has sender_id and sender_username columns
            try {
                // Try to include sender information if those columns exist
                insertQuery = `
                    INSERT INTO notifications 
                    (user_id, title, message, image_url, sent_at, is_read, sender_id, sender_username) 
                    VALUES (?, ?, ?, ?, NOW(), FALSE, ?, ?)
                `;
                params = [user_id, title, message, image_url, sender_id || null, sender_username || null];
                await db.query(insertQuery, params);
            } catch (error) {
                // If error occurs due to missing columns, fall back to basic insert
                console.log('Falling back to basic notification insert without sender info');
                insertQuery = `
                    INSERT INTO notifications 
                    (user_id, title, message, image_url, sent_at, is_read) 
                    VALUES (?, ?, ?, ?, NOW(), FALSE)
                `;
                params = [user_id, title, message, image_url];
                await db.query(insertQuery, params);
            }
            
            // Get the inserted notification ID
            const [result] = await db.query('SELECT LAST_INSERT_ID() as id');
            const notificationId = result[0].id;
            
            // Fetch the created notification to return it
            const [notifications] = await db.query(
                'SELECT * FROM notifications WHERE id = ?', 
                [notificationId]
            );
            
            if (notifications.length > 0) {
                return new Notification(notifications[0]);
            }
            
            throw new Error('Failed to retrieve the created notification');
        } catch (error) {
            console.error('Error creating notification:', error);
            throw new Error('Failed to create notification: ' + error.message);
        }
    }

    // เพิ่มเมธอดเพื่อดึงการแจ้งเตือนที่ยังไม่ได้อ่านของผู้ใช้
    static async getUnreadByUserId(userId) {
        try {
            const [rows] = await db.execute(
                `SELECT * FROM notifications 
                WHERE user_id = ? 
                AND is_read = 0 
                AND deleted_at IS NULL 
                ORDER BY sent_at DESC`,
                [userId]
            );
            return rows;
        } catch (error) {
            console.error('Error getting unread notifications:', error);
            throw error;
        }
    }

    // เพิ่มเมธอดเพื่อดึงการแจ้งเตือนล่าสุดของผู้ใช้ตามจำนวนที่กำหนด
    static async getLatestByUserId(userId, limit = 5) {
        try {
            const [rows] = await db.execute(
                `SELECT * FROM notifications 
                WHERE user_id = ? 
                AND deleted_at IS NULL 
                ORDER BY sent_at DESC 
                LIMIT ?`,
                [userId, limit]
            );
            return rows;
        } catch (error) {
            console.error('Error getting latest notifications:', error);
            throw error;
        }
    }

    static async getFirstAdmin() {
        try {
            // Find the first user with role 'admin' - ordered by ID
            const [admins] = await db.query(
                'SELECT * FROM users WHERE role = "admin" ORDER BY id ASC LIMIT 1'
            );
            
            if (admins.length > 0) {
                return admins[0];
            }
            return null;
        } catch (error) {
            console.error('Error getting first admin:', error);
            throw error;
        }
    }

    static async createChatNotification(userId, message, senderName, relatedId = null, imageUrl = null) {
        try {
            // Get the first admin in the system
            const admin = await this.getFirstAdmin();
            
            if (!admin) {
                throw new Error('No admin found in the system');
            }
            
            // ตรวจสอบว่าได้ข้อมูลผู้ส่งและบันทึกลงในการแจ้งเตือนทุกครั้ง
            const senderInfo = await db.query('SELECT id, username, name, image FROM users WHERE id = ?', [userId]);
            const sender = senderInfo[0][0];
            
            // ใช้ข้อมูลจริงจากฐานข้อมูลแทนค่าที่ส่งเข้ามา
            const realSenderName = sender ? (sender.name || sender.username) : senderName;
            const realImageUrl = sender ? (sender.image || imageUrl || '/uploads/default-user.png') : (imageUrl || '/uploads/default-user.png');
            
            // Create notification data
            const notificationData = {
                user_id: admin.id, // Send to the first admin
                title: 'แจ้งเตือนข้อความแชท',
                message: `${realSenderName} ส่งข้อความถึงคุณ`,
                content: message, // Store the actual message
                image_url: realImageUrl,
                related_id: relatedId, // Store related chat ID
                sender_id: userId, // Store sender's ID
                sender_username: sender ? sender.username : null
            };
            
            // Insert into notifications table
            const insertQuery = `
                INSERT INTO notifications 
                (user_id, title, message, content, image_url, related_id, sender_id, sent_at, is_read) 
                VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), FALSE)
            `;
            
            const [result] = await db.query(insertQuery, [
                notificationData.user_id,
                notificationData.title,
                notificationData.message,
                notificationData.content,
                notificationData.image_url,
                notificationData.related_id,
                notificationData.sender_id
            ]);
            
            console.log('Chat notification created, result:', result);
            
            return {
                id: result.insertId,
                ...notificationData
            };
        } catch (error) {
            console.error('Error creating chat notification:', error);
            throw new Error('Failed to create chat notification: ' + error.message);
        }
    }

   

    // Add a method specifically for creating chat notifications from user to admin
    static async createUserToAdminChatNotification(userId, message, senderName, chatId, senderImage) {
        try {
            // Get the first admin in the system
            const admin = await this.getFirstAdmin();
            
            if (!admin) {
                throw new Error('No admin found in the system');
            }
            
            // Get user information from database to ensure accurate username
            const [userInfo] = await db.query(
                'SELECT username, name FROM users WHERE id = ?',
                [userId]
            );
            
            // Use actual username from database if available
            const username = userInfo.length > 0 ? 
                (userInfo[0].name || userInfo[0].username) : senderName;
            
            // Extract the full message content for the notification
            let messageContent = message || '';
            let messagePreview = '';
            
            // ตรวจสอบว่ามีรูปภาพหรือไม่ด้วย regex ที่แม่นยำขึ้น
            const imageRegex = /\[Image:.*?uploads\/chat_images\/.*?\]/i;
            const hasImage = imageRegex.test(messageContent);
            
            // ตรวจสอบและปรับเนื้อหาข้อความ
            if (hasImage) {
                // ดึงเฉพาะข้อความ (ไม่รวมส่วนที่เป็น [Image:...])
                const textOnly = messageContent.replace(/\[Image:.*?\]/g, '').trim();
                
                if (!textOnly) {
                    // กรณีมีแต่รูปภาพ ไม่มีข้อความ
                    messagePreview = `${username} ส่งรูปภาพ`;
                    messageContent = "ส่งรูปภาพ"; // เปลี่ยนเป็นข้อความที่เรียบง่าย
                } else {
                    // กรณีมีทั้งข้อความและรูปภาพ
                    messagePreview = `${username} ส่งข้อความและรูปภาพ`;
                    messageContent = textOnly; // เก็บเฉพาะส่วนข้อความ
                }
            } else {
                // กรณีมีแต่ข้อความ ไม่มีรูปภาพ
                messagePreview = messageContent ? 
                    `${username} ส่งข้อความ: ${messageContent.substring(0, 30)}${messageContent.length > 30 ? '...' : ''}` : 
                    `${username} ส่งข้อความ`;
            }
            
            // สร้างข้อมูลแจ้งเตือน
            const notificationData = {
                user_id: admin.id,
                title: 'ข้อความแชทใหม่',
                message: messagePreview,
                content: messageContent,
                image_url: senderImage || '/uploads/default-user.png',
                sender_id: userId,
                sender_username: username,
                has_image: hasImage ? 1 : 0  // เพิ่มฟิลด์บอกว่ามีรูปภาพหรือไม่
            };
            
            // Try to insert with sender information first
            try {
                const insertQuery = `
                    INSERT INTO notifications 
                    (user_id, title, message, content, image_url, sent_at, is_read, sender_id, sender_username) 
                    VALUES (?, ?, ?, ?, ?, NOW(), FALSE, ?, ?)
                `;
                
                const [result] = await db.query(insertQuery, [
                    notificationData.user_id,
                    notificationData.title,
                    notificationData.message,
                    notificationData.content,
                    notificationData.image_url,
                    notificationData.sender_id,
                    notificationData.sender_username
                ]);
                
                console.log('Chat notification created with full content, ID:', result.insertId);
                
                return {
                    id: result.insertId,
                    ...notificationData,
                    _chatId: chatId,
                    _senderId: userId,
                    _senderName: username,
                    _isChat: true
                };
            } catch (error) {
                // If content column doesn't exist, fall back to basic insert
                console.log('Falling back to basic notification without content column:', error.message);
                
                const insertQuery = `
                    INSERT INTO notifications 
                    (user_id, title, message, image_url, sent_at, is_read, sender_id, sender_username) 
                    VALUES (?, ?, ?, ?, NOW(), FALSE, ?, ?)
                `;
                
                const [result] = await db.query(insertQuery, [
                    notificationData.user_id,
                    notificationData.title,
                    notificationData.message,
                    notificationData.image_url,
                    notificationData.sender_id,
                    notificationData.sender_username
                ]);
                
                console.log('Chat notification created (basic without content), ID:', result.insertId);
                
                return {
                    id: result.insertId,
                    ...notificationData,
                    _chatId: chatId,
                    _senderId: userId,
                    _senderName: username,
                    _isChat: true
                };
            }
        } catch (error) {
            console.error('Error creating chat notification for admin:', error);
            throw new Error('Failed to create chat notification: ' + error.message);
        }
    }

    // Get chat notifications - updated to clean image paths
    static async getChatNotifications(userId) {
        try {
            // Function to process and clean notification data
            const processNotifications = (rows) => {
                return rows.map(notification => {
                    // ตรวจสอบชื่อผู้ส่ง
                    const senderName = notification.sender_name || 
                                       notification.sender_username || 
                                       'ผู้ใช้';
                    
                    // ตรวจสอบทั้ง content และ message สำหรับรูปแบบรูปภาพ
                    const contentHasImage = notification.content && notification.content.includes('[Image:');
                    const messageHasImage = notification.message && notification.message.includes('[Image:');
                    
                    // ถ้ามีรูปภาพใน content
                    if (contentHasImage) {
                        // ตั้งค่าแฟล็กว่ามีรูปภาพ
                        notification.has_image = 1;
                        
                        // ถ้ามีแต่รูปภาพ ไม่มีข้อความ
                        const cleanContent = notification.content.replace(/\[Image:.*?\]/g, '').trim();
                        if (!cleanContent) {
                            notification.content = 'ส่งรูปภาพ';
                            notification.message = `${senderName} ส่งรูปภาพ`;
                        } else {
                            // ถ้ามีทั้งข้อความและรูปภาพ
                            notification.content = cleanContent;
                        }
                    }
                    
                    // ถ้ามีรูปภาพใน message
                    if (messageHasImage) {
                        // ตั้งค่าแฟล็กว่ามีรูปภาพ
                        notification.has_image = 1;
                        
                        // ทำความสะอาด message ให้มีแต่ชื่อผู้ส่งและ "ส่งรูปภาพ"
                        notification.message = `${senderName} ส่งรูปภาพ`;
                        
                        // ถ้ายังไม่มีการตั้งค่า content
                        if (!notification.content) {
                            notification.content = 'ส่งรูปภาพ';
                        }
                    }
                    
                    // ตรวจสอบ message ที่ระบุว่ามีการส่งรูปภาพแต่ไม่ได้แสดงผลในรูปแบบที่ถูกต้อง
                    if (notification.message && 
                        notification.message.includes('ส่งรูปภาพ') && 
                        !notification.message.startsWith(senderName)) {
                        notification.message = `${senderName} ส่งรูปภาพ`;
                        notification.has_image = 1;
                    }
                    
                    return notification;
                });
            };
            
            // ...existing code for database query...
            
            // Process results to clean image paths and return
            return processNotifications(rows);
        } catch (error) {
            console.error('Error getting chat notifications:', error);
            throw error;
        }
    }

    // Get chat notifications from a specific sender - updated for database without sender_id
    static async getChatsWithSender(senderId, adminId) {
        try {
            // Extract username to search for in message content
            const [userResult] = await db.execute(
                'SELECT username, name FROM users WHERE id = ?',
                [senderId]
            );
            
            let usernamePattern = '';
            let namePattern = '';
            if (userResult && userResult.length > 0) {
                usernamePattern = userResult[0].username;
                namePattern = userResult[0].name || userResult[0].username;
            }
            
            // Find notifications that mention this username or name in the message
            const [rows] = await db.execute(
                `SELECT n.*
                 FROM notifications n
                 WHERE n.user_id = ? 
                 AND (n.title LIKE '%ข้อความแชท%' OR n.title LIKE '%แชท%')
                 AND (n.message LIKE CONCAT('%', ?, '%') OR n.message LIKE CONCAT('%', ?, '%'))
                 AND n.deleted_at IS NULL 
                 ORDER BY n.sent_at DESC`,
                [adminId, usernamePattern, namePattern]
            );
            return rows;
        } catch (error) {
            console.error('Error getting chat notifications for sender:', error);
            throw error;
        }
    }

    // Add method to mark chat notifications as read for a specific user
    static async markChatNotificationsAsRead(userId) {
        try {
            const updateQuery = `
                UPDATE notifications 
                SET is_read = TRUE 
                WHERE user_id = ? 
                AND (title LIKE '%ข้อความแชท%' OR title LIKE '%แชท%') 
                AND is_read = FALSE
                AND deleted_at IS NULL
            `;
            const [result] = await db.execute(updateQuery, [userId]);
            console.log(`Marked ${result.affectedRows} chat notifications as read for user ${userId}`);
            return result.affectedRows;
        } catch (error) {
            console.error('Error marking chat notifications as read:', error);
            throw error;
        }
    }
    
    // Add a method to check if a notification is chat-related
    static isChatNotification(notification) {
        if (!notification) return false;
        
        // Check various indicators of chat notifications
        return (
            // Title contains chat-related keywords
            (notification.title && (
                notification.title.includes('ข้อความแชท') || 
                notification.title.includes('แชท') ||
                notification.title.includes('ข้อความใหม่')
            )) ||
            // Message contains chat-related content
            (notification.message && (
                notification.message.includes('ส่งข้อความ') ||
                notification.message.includes('แชท') ||
                notification.message.includes('ข้อความ')
            )) ||
            // Type field explicitly set to chat
            (notification.type && notification.type === 'chat')
        );
    }

    // Get chat notifications from a specific sender - updated for database without sender_id
    static async getChatsWithSender(senderId, adminId) {
        try {
            // Extract username to search for in message content
            const [userResult] = await db.execute(
                'SELECT username FROM users WHERE id = ?',
                [senderId]
            );
            
            let usernamePattern = '';
            if (userResult && userResult.length > 0) {
                usernamePattern = userResult[0].username;
            }
            
            // Find notifications that mention this username in the message
            const [rows] = await db.execute(
                `SELECT n.*
                 FROM notifications n
                 WHERE n.user_id = ? 
                 AND (n.title LIKE '%ข้อความแชท%' OR n.title LIKE '%แชท%')
                 AND (n.message LIKE CONCAT('%', ?, '%'))
                 AND n.deleted_at IS NULL 
                 ORDER BY n.sent_at DESC`,
                [adminId, usernamePattern]
            );
            return rows;
        } catch (error) {
            console.error('Error getting chat notifications for sender:', error);
            throw error;
        }
    }

    // Add method for admin-to-user chat notifications
    static async createAdminToUserChatNotification({ userId, adminId, adminName, message, adminImage, chatId }) {
        try {
            // Check if userId exists
            const [userCheck] = await db.execute('SELECT id FROM users WHERE id = ?', [userId]);
            if (!userCheck || userCheck.length === 0) {
                throw new Error(`User with ID ${userId} not found`);
            }
            
            // Extract message content and check if it contains an image
            let messageContent = message || '';
            let messagePreview = '';
            
            // Check if message contains an image
            const imageRegex = /\[Image:.*?uploads\/chat_images\/.*?\]/i;
            const hasImage = imageRegex.test(messageContent);
            
            // Create appropriate message preview
            if (hasImage) {
                // Extract only text (exclude image tags)
                const textOnly = messageContent.replace(/\[Image:.*?\]/g, '').trim();
                
                if (!textOnly) {
                    // Only image, no text
                    messagePreview = `แอดมิน ${adminName} ส่งรูปภาพถึงคุณ`;
                    messageContent = "ส่งรูปภาพ";
                } else {
                    // Both image and text
                    messagePreview = `แอดมิน ${adminName} ส่งข้อความและรูปภาพถึงคุณ`;
                    messageContent = textOnly;
                }
            } else {
                // Text only, no image
                messagePreview = messageContent ? 
                    `แอดมิน ${adminName} ส่งข้อความถึงคุณ: ${messageContent.substring(0, 30)}${messageContent.length > 30 ? '...' : ''}` : 
                    `แอดมิน ${adminName} ส่งข้อความถึงคุณ`;
            }
            
            // Create notification data
            const notificationData = {
                user_id: userId,
                title: 'ข้อความแชทใหม่จากแอดมิน',
                message: messagePreview,
                content: messageContent,
                image_url: adminImage || '/uploads/default-user.png',
                sender_id: adminId,
                sender_username: adminName,
                has_image: hasImage ? 1 : 0
            };
            
            // Try to insert with all fields first
            try {
                const insertQuery = `
                    INSERT INTO notifications 
                    (user_id, title, message, content, image_url, sent_at, is_read, sender_id, sender_username) 
                    VALUES (?, ?, ?, ?, ?, NOW(), FALSE, ?, ?)
                `;
                
                const [result] = await db.query(insertQuery, [
                    notificationData.user_id,
                    notificationData.title,
                    notificationData.message,
                    notificationData.content,
                    notificationData.image_url,
                    notificationData.sender_id,
                    notificationData.sender_username
                ]);
                
                console.log('Admin chat notification created for user, ID:', result.insertId);
                
                return {
                    id: result.insertId,
                    ...notificationData,
                    _chatId: chatId,
                    _senderId: adminId,
                    _senderName: adminName,
                    _isChat: true
                };
            } catch (error) {
                // If error occurs (missing columns), fall back to basic insert
                console.log('Falling back to basic notification without extra columns:', error.message);
                
                const insertQuery = `
                    INSERT INTO notifications 
                    (user_id, title, message, image_url, sent_at, is_read) 
                    VALUES (?, ?, ?, ?, NOW(), FALSE)
                `;
                
                const [result] = await db.query(insertQuery, [
                    notificationData.user_id,
                    notificationData.title,
                    notificationData.message,
                    notificationData.image_url
                ]);
                
                console.log('Admin chat notification created (basic) for user, ID:', result.insertId);
                
                return {
                    id: result.insertId,
                    ...notificationData,
                    _chatId: chatId,
                    _senderId: adminId,
                    _senderName: adminName,
                    _isChat: true
                };
            }
        } catch (error) {
            console.error('Error creating admin chat notification for user:', error);
            throw new Error('Failed to create admin chat notification: ' + error.message);
        }
    }

}

module.exports = Notification;
