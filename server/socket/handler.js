const pool = require('../db/connection');

// Map to track online users: userId -> Set of socketIds
const onlineUsers = new Map();

function setupSocketHandlers(io) {
  io.on('connection', async (socket) => {
    const userId = socket.user.id;
    console.log(`🔌 User ${socket.user.username} connected (socket: ${socket.id})`);

    // Track online status
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    // Update user status to online
    await pool.query('UPDATE users SET status = ?, last_seen = NOW() WHERE id = ?', ['online', userId]);

    // Join user's conversation rooms
    const [participations] = await pool.query(
      'SELECT conversation_id FROM participants WHERE user_id = ?',
      [userId]
    );
    participations.forEach(p => {
      socket.join(`conv_${p.conversation_id}`);
    });

    // Broadcast online status to all users
    io.emit('user_status', { userId, status: 'online' });

    // ============ SEND MESSAGE ============
    socket.on('send_message', async (data) => {
      try {
        const { conversation_id, content, type = 'text' } = data;

        if (!conversation_id || !content) return;

        // Verify user is participant
        const [participant] = await pool.query(
          'SELECT id FROM participants WHERE conversation_id = ? AND user_id = ?',
          [conversation_id, userId]
        );

        if (participant.length === 0) return;

        // Save message to DB
        const [result] = await pool.query(
          'INSERT INTO messages (conversation_id, sender_id, content, type) VALUES (?, ?, ?, ?)',
          [conversation_id, userId, content, type]
        );

        // Update conversation timestamp
        await pool.query(
          'UPDATE conversations SET updated_at = NOW() WHERE id = ?',
          [conversation_id]
        );

        // Get full message data
        const [messages] = await pool.query(
          `SELECT m.*, u.username as sender_username, u.display_name as sender_name, u.avatar_url as sender_avatar
           FROM messages m JOIN users u ON u.id = m.sender_id
           WHERE m.id = ?`,
          [result.insertId]
        );

        const message = messages[0];

        // Broadcast to all participants in the conversation EXCEPT the sender's current socket
        socket.to(`conv_${conversation_id}`).emit('new_message', message);

        // Send acknowledgment to sender
        socket.emit('message_sent', { 
          temp_id: data.temp_id, 
          message 
        });

      } catch (error) {
        console.error('Send message error:', error);
        socket.emit('message_error', { error: 'Không thể gửi tin nhắn' });
      }
    });

    // ============ TYPING ============
    socket.on('typing_start', (data) => {
      const { conversation_id } = data;
      socket.to(`conv_${conversation_id}`).emit('user_typing', {
        conversation_id,
        userId,
        username: socket.user.username,
      });
    });

    socket.on('typing_stop', (data) => {
      const { conversation_id } = data;
      socket.to(`conv_${conversation_id}`).emit('user_stop_typing', {
        conversation_id,
        userId,
      });
    });

    // ============ MARK READ ============
    socket.on('mark_read', async (data) => {
      try {
        const { conversation_id } = data;
        await pool.query(
          'UPDATE participants SET last_read_at = NOW() WHERE conversation_id = ? AND user_id = ?',
          [conversation_id, userId]
        );

        socket.to(`conv_${conversation_id}`).emit('messages_read', {
          conversation_id,
          userId,
        });
      } catch (error) {
        console.error('Mark read error:', error);
      }
    });

    // ============ JOIN CONVERSATION ============
    socket.on('join_conversation', (data) => {
      const { conversation_id } = data;
      socket.join(`conv_${conversation_id}`);
    });

    // ============ DISCONNECT ============
    socket.on('disconnect', async () => {
      console.log(`🔌 User ${socket.user.username} disconnected`);

      if (onlineUsers.has(userId)) {
        onlineUsers.get(userId).delete(socket.id);
        if (onlineUsers.get(userId).size === 0) {
          onlineUsers.delete(userId);
          // Update user status to offline
          await pool.query(
            'UPDATE users SET status = ?, last_seen = NOW() WHERE id = ?',
            ['offline', userId]
          );
          io.emit('user_status', { userId, status: 'offline' });
        }
      }
    });
  });
}

module.exports = { setupSocketHandlers, onlineUsers };
