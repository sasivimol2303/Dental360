const Chat = require('../models/Chat');
const Notification = require('../models/Notification');

// Track already processed messages to prevent duplicates
const processedMessages = new Set();

module.exports = function(io) {
    io.on('connection', (socket) => {
        console.log('New client connected');
        
        // Join admin room
        socket.on('joinAdminRoom', (adminId) => {
            socket.join(`admin_${adminId}`);
            socket.join('admin_room');
            console.log(`Admin ${adminId} joined their room and admin room`);
        });
        
        // Join user room
        socket.on('joinUserRoom', (userId) => {
            socket.join(`user_${userId}`);
            console.log(`User ${userId} joined their room`);
        });
        
        // Handle user message to admin
        socket.on('userMessage', async (data) => {
            try {
                const { senderId, senderUsername, message, senderImage, imageUrl, clientTimestamp } = data;
                
                console.log('Received user message:', { senderId, senderUsername, message, hasImage: !!imageUrl });
                
                // Prevent duplicate messages
                const messageKey = `${senderId}_${clientTimestamp}`;
                if (processedMessages.has(messageKey)) {
                    console.log('Duplicate message detected, ignoring:', messageKey);
                    return;
                }
                
                // Add to processed messages set
                processedMessages.add(messageKey);
                
                // Expire old entries after 10 minutes
                setTimeout(() => {
                    processedMessages.delete(messageKey);
                }, 600000);
                
                // Modify message to include image URL if present
                let messageText = message || '';
                if (imageUrl) {
                    messageText = messageText.trim() ? 
                        `${messageText} [Image:${imageUrl}]` : 
                        `[Image:${imageUrl}]`;
                }
                
                // Save message to database
                const chatData = {
                    sender_id: senderId,
                    sender_username: senderUsername,
                    receiver_id: 1, // Admin ID
                    receiver_type: 'admin',
                    message: messageText
                };
                
                const savedChat = await Chat.createChat(chatData);
                
                // Create notification for admin
                try {
                    await Notification.createChatNotification({
                        sender_id: senderId,
                        sender_name: senderUsername,
                        title: `มีข้อความใหม่จาก ${senderUsername}`,
                        message: messageText.replace(/\[Image:[^\]]+\]/, '[รูปภาพ]').substring(0, 50) + 
                                (messageText.length > 50 ? '...' : '')
                    });
                } catch (notifError) {
                    console.error('Error creating notification:', notifError);
                }
                
                // Emit message to admin room and back to user
                const messageData = {
                    id: savedChat.id,
                    sender_id: senderId,
                    sender_username: senderUsername,
                    receiver_id: 1, // Admin ID
                    receiver_type: 'admin',
                    message: message || '',
                    image_url: imageUrl,
                    sender_image: senderImage,
                    created_at: new Date(),
                    clientTimestamp
                };
                
                // Broadcast to admin room
                io.to('admin_room').emit('newMessage', messageData);
                
                // Also send back to the user for confirmation
                io.to(`user_${senderId}`).emit('newMessage', {
                    ...messageData,
                    isUser: true
                });
                
                console.log('Message saved and broadcast to admins');
            } catch (error) {
                console.error('Error handling user message:', error);
                socket.emit('error', { message: 'Failed to send message' });
            }
        });
        
        // Handle admin reply to user
        socket.on('adminMessage', async (data) => {
            try {
                console.log('Received admin message:', data);
                
                // Save message to database
                const chatData = {
                    sender_id: data.sender_id,
                    sender_username: data.sender_username,
                    receiver_id: data.receiver_id,
                    receiver_type: 'user',
                    message: data.message
                };
                
                const savedChat = await Chat.createChat(chatData);
                
                // Create notification for user
                try {
                    await Notification.createUserNotification({
                        user_id: data.receiver_id,
                        title: 'มีข้อความตอบกลับจากแอดมิน',
                        message: data.message.replace(/\[Image:[^\]]+\]/, '[รูปภาพ]').substring(0, 50) + 
                                (data.message.length > 50 ? '...' : '')
                    });
                } catch (notifError) {
                    console.error('Error creating user notification:', notifError);
                }
                
                // Process message to extract image
                const { messageText, imageUrl } = Chat.extractImageFromMessage(data.message);
                
                // Emit message to user and back to admin
                const messageData = {
                    id: savedChat.id,
                    sender_id: data.sender_id,
                    sender_username: data.sender_username,
                    receiver_id: data.receiver_id,
                    receiver_type: 'user',
                    message: messageText,
                    image_url: imageUrl,
                    sender_image: data.sender_image,
                    created_at: new Date()
                };
                
                // Send to the user
                io.to(`user_${data.receiver_id}`).emit('newMessage', messageData);
                
                // Send notification to user
                io.to(`user_${data.receiver_id}`).emit('adminReplyNotification', {
                    message: 'มีข้อความใหม่จากแอดมิน'
                });
                
                // Also send back to the admin
                io.to(`admin_${data.sender_id}`).emit('newMessage', {
                    ...messageData,
                    isAdmin: true
                });
                
                console.log('Admin reply saved and sent to user');
            } catch (error) {
                console.error('Error handling admin message:', error);
                socket.emit('error', { message: 'Failed to send message' });
            }
        });
        
        // Mark messages as read
        socket.on('markAsRead', async (data) => {
            try {
                if (data.userId && data.adminId) {
                    // Admin viewing user messages
                    const result = await Chat.markMessagesAsRead(data.userId, data.adminId);
                    console.log(`Marked ${result} messages as read`);
                    
                    // Notify user their messages have been read
                    io.to(`user_${data.userId}`).emit('messagesRead');
                }
            } catch (error) {
                console.error('Error marking messages as read:', error);
            }
        });
        
        // Admin viewing chat
        socket.on('adminViewingChat', async (data) => {
            try {
                if (data.userId && data.adminId) {
                    // Admin viewing user messages
                    const result = await Chat.markMessagesAsRead(data.userId, data.adminId);
                    console.log(`Admin viewing: Marked ${result} messages as read`);
                    
                    // Notify user their messages have been read
                    io.to(`user_${data.userId}`).emit('messagesRead');
                }
            } catch (error) {
                console.error('Error in adminViewingChat:', error);
            }
        });
        
        // Disconnect
        socket.on('disconnect', () => {
            console.log('Client disconnected');
        });
    });
};
