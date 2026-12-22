// ...existing code...

// Track user socket connections
const userSocketMap = new Map(); // userId -> socketId
const adminSocketMap = new Map(); // adminId -> socketId
const userLastSeen = new Map(); // userId -> timestamp

// When a user connects
socket.on('userConnect', (userId) => {
  if (userId) {
    userSocketMap.set(userId.toString(), socket.id);
    console.log(`User ${userId} connected with socket ${socket.id}`);
  }
});

// When an admin connects
socket.on('joinAdminRoom', (adminId) => {
  if (adminId) {
    const roomName = `admin_${adminId}`;
    socket.join(roomName);
    adminSocketMap.set(adminId.toString(), socket.id);
    console.log(`Admin ${adminId} joined room ${roomName}`);
  }
});

// Check if a user is online
socket.on('checkUserOnline', (data, callback) => {
  const { userId } = data;
  const isOnline = userSocketMap.has(userId.toString());
  const lastSeen = userLastSeen.get(userId.toString());
  
  callback({
    online: isOnline,
    lastSeen: lastSeen
  });
});

// Handle admin viewing chat
socket.on('adminViewingChat', async (data) => {
  try {
    const { userId, adminId } = data;
    
    if (userId && adminId) {
      // Mark messages as read in database
      await markMessagesAsRead(userId, adminId);
      
      // Notify the user if they are online
      const userSocketId = userSocketMap.get(userId.toString());
      if (userSocketId) {
        io.to(userSocketId).emit('adminViewingChat', {
          adminId,
          timestamp: new Date()
        });
        
        // Also send a message status update
        io.to(userSocketId).emit('messageStatusUpdate', {
          adminId,
          timestamp: new Date()
        });
      }
    }
  } catch (error) {
    console.error('Error in adminViewingChat:', error);
  }
});

// Handle user viewing chat
socket.on('userViewingChat', async (data) => {
  try {
    const { userId, adminId } = data;
    
    if (userId && adminId) {
      // Mark messages as read in database
      await markMessagesAsRead(adminId, userId);
      
      // Notify the admin that their messages are being read
      const adminRoom = `admin_${adminId}`;
      io.to(adminRoom).emit('userViewingChat', {
        userId,
        timestamp: new Date()
      });
      
      // Also send a message status update
      io.to(adminRoom).emit('messageStatusUpdate', {
        userId,
        timestamp: new Date()
      });
    }
  } catch (error) {
    console.error('Error in userViewingChat:', error);
  }
});

// Mark messages as read
socket.on('markAsRead', async (data) => {
  try {
    const { messageIds, userId, adminId } = data;
    
    if (messageIds || (userId && adminId)) {
      // Update messages in database - implementation depends on your DB
      let updatedMsgIds = messageIds;
      
      if (!messageIds && userId && adminId) {
        // If no specific message IDs provided, mark all messages
        updatedMsgIds = await markAllMessagesAsRead(userId, adminId);
      } else if (messageIds) {
        // Mark specific messages as read
        updatedMsgIds = await markSpecificMessagesAsRead(messageIds);
      }
      
      // Notify the admin about read status
      if (adminId) {
        const adminRoom = `admin_${adminId}`;
        io.to(adminRoom).emit('messageStatusUpdate', {
          userId,
          messageIds: updatedMsgIds,
          timestamp: new Date()
        });
      }
      
      // Notify the user about read status if it's admin reading user messages
      if (userId && adminId) {
        const userSocketId = userSocketMap.get(userId.toString());
        if (userSocketId) {
          io.to(userSocketId).emit('messageStatusUpdate', {
            adminId,
            messageIds: updatedMsgIds,
            timestamp: new Date()
          });
        }
      }
    }
  } catch (error) {
    console.error('Error in markAsRead:', error);
    socket.emit('error', { message: 'Failed to mark messages as read' });
  }
});

// Handle user or admin disconnect
socket.on('disconnect', () => {
  // Find and remove the user from the map
  for (const [userId, socketId] of userSocketMap.entries()) {
    if (socketId === socket.id) {
      userSocketMap.delete(userId);
      userLastSeen.set(userId, new Date());
      console.log(`User ${userId} disconnected`);
      
      // Notify admins who might be chatting with this user
      io.to('admin_room').emit('userOffline', { userId });
      break;
    }
  }
  
  // Similarly for admins
  for (const [adminId, socketId] of adminSocketMap.entries()) {
    if (socketId === socket.id) {
      adminSocketMap.delete(adminId);
      console.log(`Admin ${adminId} disconnected`);
      break;
    }
  }
});

// Helper function to get user socket id
function getUserSocketId(userId) {
  if (!userId) return null;
  return userSocketMap.get(userId.toString());
}

// Helper function to get admin socket id
function getAdminSocketId(adminId) {
  if (!adminId) return null;
  return adminSocketMap.get(adminId.toString());
}

// Add these helper functions (implement based on your database structure)
async function markMessagesAsRead(senderId, receiverId) {
  // Implementation depends on your database
  // Return array of message IDs that were marked as read
  return [];
}

async function markAllMessagesAsRead(senderId, receiverId) {
  // Implementation depends on your database
  // Return array of message IDs that were marked as read
  return [];
}

async function markSpecificMessagesAsRead(messageIds) {
  // Implementation depends on your database
  // Return array of message IDs that were successfully marked as read
  return messageIds;
}

// ...existing code...