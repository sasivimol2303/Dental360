const Chat = require('../models/Chat');
const Notification = require('../models/Notification');

module.exports = function(io) {
    // Handle socket connections
    io.on('connection', (socket) => {
        console.log('New client connected:', socket.id);
        
        // Join admin room
        socket.on('joinAdminRoom', (adminId) => {
            console.log(`Admin ${adminId} joined admin room`);
            socket.join(`admin_${adminId}`);
            socket.join('admin_room'); // All admins join this common room
        });
        
        // Join user room
        socket.on('joinUserRoom', (userId) => {
            console.log(`User ${userId} joined user room`);
            socket.join(`user_${userId}`);
        });
        
        // User message event
        socket.on('userMessage', async (data) => {
            try {
                // Process and save user message
                // ...existing code...
            } catch (error) {
                console.error('Error processing user message:', error);
                socket.emit('messageError', { error: error.message });
            }
        });
        
        // Admin message event
        socket.on('adminMessage', async (data) => {
            try {
                // Process and save admin message
                // ...existing code...
            } catch (error) {
                console.error('Error processing admin message:', error);
                socket.emit('messageError', { error: error.message });
            }
        });
        
        // User viewing chat event - mark admin messages as read
        socket.on('userViewingChat', async (data) => {
            try {
                const { userId } = data;
                
                if (!userId) return;
                
                // Mark messages as read in database
                const affectedRows = await Chat.markAdminMessagesAsRead(userId);
                
                if (affectedRows > 0) {
                    // Broadcast to all admins that this user read their messages
                    io.to('admin_room').emit('userReadMessages', {
                        userId,
                        count: affectedRows,
                        timestamp: new Date()
                    });
                    
                    // Also send the user viewing status for real-time feedback
                    io.to('admin_room').emit('userViewingChat', {
                        userId,
                        timestamp: new Date()
                    });
                }
                
                console.log(`Marked ${affectedRows} admin messages as read for user ${userId}`);
            } catch (error) {
                console.error('Error processing userViewingChat event:', error);
            }
        });
        
        // Admin viewing chat event
        socket.on('adminViewingChat', async (data) => {
            try {
                // ...existing code...
            } catch (error) {
                console.error('Error processing adminViewingChat event:', error);
            }
        });
        
        // Handle disconnection
        socket.on('disconnect', () => {
            console.log('Client disconnected:', socket.id);
        });
    });
};