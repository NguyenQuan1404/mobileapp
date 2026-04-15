const express = require('express');
const pool = require('../db/connection');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET /api/conversations - List all conversations for current user
router.get('/', authMiddleware, async (req, res) => {
  try {
    const [conversations] = await pool.query(
      `SELECT 
        c.id,
        c.type,
        c.group_name,
        c.group_avatar,
        c.created_by,
        c.updated_at,
        p.role,
        p.last_read_at,
        (SELECT COUNT(*) FROM messages m 
         WHERE m.conversation_id = c.id 
         AND m.created_at > p.last_read_at 
         AND m.sender_id != ?) AS unread_count,
        (SELECT JSON_OBJECT(
          'id', m2.id,
          'content', m2.content,
          'type', m2.type,
          'sender_id', m2.sender_id,
          'created_at', m2.created_at
        ) FROM messages m2 
         WHERE m2.conversation_id = c.id 
         ORDER BY m2.created_at DESC LIMIT 1) AS last_message
       FROM conversations c
       JOIN participants p ON p.conversation_id = c.id AND p.user_id = ?
       ORDER BY c.updated_at DESC`,
      [req.user.id, req.user.id]
    );

    // For private conversations, get the other user info
    for (let conv of conversations) {
      if (conv.last_message && typeof conv.last_message === 'string') {
        conv.last_message = JSON.parse(conv.last_message);
      }

      // Get participants
      const [members] = await pool.query(
        `SELECT u.id, u.username, u.display_name, u.avatar_url, u.status, p.role
         FROM participants p
         JOIN users u ON u.id = p.user_id
         WHERE p.conversation_id = ?`,
        [conv.id]
      );
      conv.members = members;

      // For private chat, set the other user as the display info
      if (conv.type === 'private') {
        const otherUser = members.find(m => m.id !== req.user.id);
        if (otherUser) {
          conv.display_name = otherUser.display_name;
          conv.display_avatar = otherUser.avatar_url;
          conv.other_user = otherUser;
        }
      }
    }

    res.json({ conversations });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// POST /api/conversations - Create new conversation
router.post('/', authMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const { type, member_ids, group_name } = req.body;

    if (!type || !member_ids || member_ids.length === 0) {
      return res.status(400).json({ error: 'Thiếu thông tin' });
    }

    // For private chat, check if conversation already exists
    if (type === 'private') {
      const otherUserId = member_ids[0];
      
      const [existing] = await conn.query(
        `SELECT c.id FROM conversations c
         JOIN participants p1 ON p1.conversation_id = c.id AND p1.user_id = ?
         JOIN participants p2 ON p2.conversation_id = c.id AND p2.user_id = ?
         WHERE c.type = 'private'`,
        [req.user.id, otherUserId]
      );

      if (existing.length > 0) {
        await conn.rollback();
        // Return existing conversation
        const convId = existing[0].id;
        const [members] = await pool.query(
          `SELECT u.id, u.username, u.display_name, u.avatar_url, u.status, p.role
           FROM participants p JOIN users u ON u.id = p.user_id
           WHERE p.conversation_id = ?`,
          [convId]
        );

        return res.json({
          conversation: {
            id: convId,
            type: 'private',
            members,
            existing: true,
          }
        });
      }
    }

    // Create conversation
    const [result] = await conn.query(
      'INSERT INTO conversations (type, group_name, created_by) VALUES (?, ?, ?)',
      [type, group_name || null, req.user.id]
    );
    const conversationId = result.insertId;

    // Add current user as admin
    await conn.query(
      'INSERT INTO participants (conversation_id, user_id, role) VALUES (?, ?, ?)',
      [conversationId, req.user.id, 'admin']
    );

    // Add other members
    for (const memberId of member_ids) {
      await conn.query(
        'INSERT INTO participants (conversation_id, user_id, role) VALUES (?, ?, ?)',
        [conversationId, memberId, 'member']
      );
    }

    // Add system message for group creation
    if (type === 'group') {
      await conn.query(
        'INSERT INTO messages (conversation_id, sender_id, content, type) VALUES (?, ?, ?, ?)',
        [conversationId, req.user.id, `Nhóm "${group_name}" đã được tạo`, 'system']
      );
    }

    await conn.commit();

    // Fetch full conversation data
    const [members] = await pool.query(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, u.status, p.role
       FROM participants p JOIN users u ON u.id = p.user_id
       WHERE p.conversation_id = ?`,
      [conversationId]
    );

    res.status(201).json({
      conversation: {
        id: conversationId,
        type,
        group_name: group_name || null,
        created_by: req.user.id,
        members,
      }
    });
  } catch (error) {
    await conn.rollback();
    console.error('Create conversation error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  } finally {
    conn.release();
  }
});

// GET /api/conversations/:id/messages - Get messages with pagination
router.get('/:id/messages', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { before, limit = 50 } = req.query;

    // Verify user is participant
    const [participant] = await pool.query(
      'SELECT id FROM participants WHERE conversation_id = ? AND user_id = ?',
      [id, req.user.id]
    );

    if (participant.length === 0) {
      return res.status(403).json({ error: 'Bạn không phải thành viên của cuộc hội thoại này' });
    }

    let query = `
      SELECT m.id, m.conversation_id, m.sender_id, m.content, m.type, m.is_deleted, m.created_at,
             u.username as sender_username, u.display_name as sender_name, u.avatar_url as sender_avatar
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.conversation_id = ?`;
    const params = [id];

    if (before) {
      query += ' AND m.id < ?';
      params.push(parseInt(before));
    }

    query += ' ORDER BY m.created_at DESC LIMIT ?';
    params.push(parseInt(limit));

    const [messages] = await pool.query(query, params);

    // Update last_read_at
    await pool.query(
      'UPDATE participants SET last_read_at = NOW() WHERE conversation_id = ? AND user_id = ?',
      [id, req.user.id]
    );

    res.json({ messages: messages.reverse() });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// POST /api/conversations/:id/members - Add member to group
router.post('/:id/members', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.body;

    // Check if requester is admin
    const [admin] = await pool.query(
      "SELECT id FROM participants WHERE conversation_id = ? AND user_id = ? AND role = 'admin'",
      [id, req.user.id]
    );

    if (admin.length === 0) {
      return res.status(403).json({ error: 'Chỉ admin mới có thể thêm thành viên' });
    }

    // Check if conversation is a group
    const [conv] = await pool.query(
      "SELECT id FROM conversations WHERE id = ? AND type = 'group'",
      [id]
    );

    if (conv.length === 0) {
      return res.status(400).json({ error: 'Chỉ có thể thêm thành viên vào nhóm' });
    }

    // Check if user already in group
    const [existing] = await pool.query(
      'SELECT id FROM participants WHERE conversation_id = ? AND user_id = ?',
      [id, user_id]
    );

    if (existing.length > 0) {
      return res.status(409).json({ error: 'User đã là thành viên' });
    }

    // Add member
    await pool.query(
      'INSERT INTO participants (conversation_id, user_id, role) VALUES (?, ?, ?)',
      [id, user_id, 'member']
    );

    // Get added user info
    const [users] = await pool.query(
      'SELECT id, username, display_name, avatar_url FROM users WHERE id = ?',
      [user_id]
    );

    // Add system message
    await pool.query(
      'INSERT INTO messages (conversation_id, sender_id, content, type) VALUES (?, ?, ?, ?)',
      [id, req.user.id, `${users[0].display_name} đã được thêm vào nhóm`, 'system']
    );

    await pool.query('UPDATE conversations SET updated_at = NOW() WHERE id = ?', [id]);

    res.json({ message: 'Thêm thành viên thành công', user: users[0] });
  } catch (error) {
    console.error('Add member error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// DELETE /api/conversations/:id/members/:userId - Remove member
router.delete('/:id/members/:userId', authMiddleware, async (req, res) => {
  try {
    const { id, userId } = req.params;

    // Check if requester is admin or removing self
    const [admin] = await pool.query(
      "SELECT id FROM participants WHERE conversation_id = ? AND user_id = ? AND role = 'admin'",
      [id, req.user.id]
    );

    if (admin.length === 0 && parseInt(userId) !== req.user.id) {
      return res.status(403).json({ error: 'Chỉ admin mới có thể xóa thành viên' });
    }

    // Get user info before removing
    const [users] = await pool.query(
      'SELECT display_name FROM users WHERE id = ?',
      [userId]
    );

    await pool.query(
      'DELETE FROM participants WHERE conversation_id = ? AND user_id = ?',
      [id, userId]
    );

    // Add system message
    const msg = parseInt(userId) === req.user.id
      ? `${users[0].display_name} đã rời nhóm`
      : `${users[0].display_name} đã bị xóa khỏi nhóm`;

    await pool.query(
      'INSERT INTO messages (conversation_id, sender_id, content, type) VALUES (?, ?, ?, ?)',
      [id, req.user.id, msg, 'system']
    );

    await pool.query('UPDATE conversations SET updated_at = NOW() WHERE id = ?', [id]);

    res.json({ message: 'Xóa thành viên thành công' });
  } catch (error) {
    console.error('Remove member error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// GET /api/conversations/:id - Get conversation detail
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const [conversations] = await pool.query(
      'SELECT * FROM conversations WHERE id = ?',
      [id]
    );

    if (conversations.length === 0) {
      return res.status(404).json({ error: 'Conversation không tồn tại' });
    }

    const conv = conversations[0];

    const [members] = await pool.query(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, u.status, p.role
       FROM participants p JOIN users u ON u.id = p.user_id
       WHERE p.conversation_id = ?`,
      [id]
    );

    conv.members = members;

    res.json({ conversation: conv });
  } catch (error) {
    console.error('Get conversation error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

module.exports = router;
