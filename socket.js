const Message = require('./models/Message');

// Map of userId -> { socketId, userId, name, status }
const onlineUsers = new Map();
// Also map socketId -> userId for quick cleanup
const socketToUser = new Map();

module.exports = function(io) {
  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    // --- TEXT CHAT & ROOMS ---
    socket.on('join_room', (room) => {
      socket.join(room);
      console.log(`User ${socket.id} joined room ${room}`);
    });

    socket.on('send_message', async (data) => {
      try {
        const newMessage = new Message({
          roomId: data.room,
          senderId: data.senderId,
          message: data.message
        });
        await newMessage.save();
        await newMessage.populate('senderId', ['name', 'avatar']);
        io.to(data.room).emit('receive_message', newMessage);
      } catch (err) {
        console.error('Error saving message:', err);
      }
    });

    // --- USER STATUS REGISTRATION ---
    socket.on('register_user', (data) => {
      if (!data.userId) return;
      onlineUsers.set(data.userId, {
        socketId: socket.id,
        userId: data.userId,
        name: data.name,
        status: 'available'
      });
      socketToUser.set(socket.id, data.userId);
      
      // Broadcast updated online users to everyone
      io.emit('online_users_update', Array.from(onlineUsers.values()));
    });

    socket.on('get_online_users', () => {
      socket.emit('online_users_update', Array.from(onlineUsers.values()));
    });

    // --- SELECTIVE VIDEO CALLING ---
    socket.on('request_call', (data) => {
      const { targetUserId, callerId, callerName } = data;
      const targetUser = onlineUsers.get(targetUserId);
      if (targetUser) {
        // Update statuses
        const callerUser = onlineUsers.get(callerId);
        if (callerUser) callerUser.status = 'calling';
        targetUser.status = 'receiving';
        io.emit('online_users_update', Array.from(onlineUsers.values()));

        io.to(targetUser.socketId).emit('incoming_call', {
          callerId,
          callerName
        });
      } else {
        socket.emit('call_error', { message: 'User is not online anymore.' });
      }
    });

    socket.on('accept_call', (data) => {
      const { targetUserId, responderId } = data;
      const callerUser = onlineUsers.get(targetUserId);
      if (callerUser) {
        const responderUser = onlineUsers.get(responderId);
        if (responderUser) responderUser.status = 'in-call';
        callerUser.status = 'in-call';
        io.emit('online_users_update', Array.from(onlineUsers.values()));

        io.to(callerUser.socketId).emit('call_accepted', {
          responderId
        });
      }
    });

    socket.on('decline_call', (data) => {
      const { targetUserId, responderId } = data;
      const callerUser = onlineUsers.get(targetUserId);
      if (callerUser) {
        callerUser.status = 'available';
        const responderUser = onlineUsers.get(responderId);
        if (responderUser) responderUser.status = 'available';
        io.emit('online_users_update', Array.from(onlineUsers.values()));

        io.to(callerUser.socketId).emit('call_declined', {
          responderId
        });
      }
    });
    
    socket.on('end_call', (data) => {
      const { targetUserId, userId } = data;
      const targetUser = onlineUsers.get(targetUserId);
      const user = onlineUsers.get(userId);
      if (user) user.status = 'available';
      if (targetUser) {
        targetUser.status = 'available';
        io.to(targetUser.socketId).emit('call_ended', { userId });
      }
      io.emit('online_users_update', Array.from(onlineUsers.values()));
    });

    // --- WEBRTC SIGNALING (ROUTED BY USER ID) ---
    socket.on('webrtc_ready', (data) => {
      const { targetUserId, userId } = data;
      const targetUser = onlineUsers.get(targetUserId);
      if (targetUser) {
        io.to(targetUser.socketId).emit('peer_ready', { userId });
      }
    });

    socket.on('webrtc_ready_ack', (data) => {
      const { targetUserId, userId } = data;
      const targetUser = onlineUsers.get(targetUserId);
      if (targetUser) {
        io.to(targetUser.socketId).emit('peer_ready_ack', { userId });
      }
    });

    socket.on('webrtc_offer', (data) => {
      const targetUser = onlineUsers.get(data.targetUserId);
      if (targetUser) {
        io.to(targetUser.socketId).emit('webrtc_offer', {
          sdp: data.sdp,
          senderId: data.senderId
        });
      }
    });

    socket.on('webrtc_answer', (data) => {
      const targetUser = onlineUsers.get(data.targetUserId);
      if (targetUser) {
        io.to(targetUser.socketId).emit('webrtc_answer', {
          sdp: data.sdp,
          senderId: data.senderId
        });
      }
    });

    socket.on('webrtc_ice_candidate', (data) => {
      const targetUser = onlineUsers.get(data.targetUserId);
      if (targetUser) {
        io.to(targetUser.socketId).emit('webrtc_ice_candidate', {
          candidate: data.candidate,
          senderId: data.senderId
        });
      }
    });

    // --- DISCONNECT ---
    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);
      const userId = socketToUser.get(socket.id);
      if (userId) {
        onlineUsers.delete(userId);
        socketToUser.delete(socket.id);
        io.emit('online_users_update', Array.from(onlineUsers.values()));
      }
    });
  });
};
