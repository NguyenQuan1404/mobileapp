const express = require('express');
const pool = require('../db/connection');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET /api/users/search?q=keyword
router.get('/search', authMiddleware, async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 1) {
      return res.status(400).json({ error: 'Vui lòng nhập từ khóa tìm kiếm' });
    }

    const [users] = await pool.query(
      `SELECT id, username, display_name, avatar_url, status, last_seen 
       FROM users 
       WHERE (username LIKE ? OR display_name LIKE ?) AND id != ?
       LIMIT 20`,
      [`%${q}%`, `%${q}%`, req.user.id]
    );

    res.json({ users });
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// GET /api/users/:id
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const [users] = await pool.query(
      'SELECT id, username, display_name, avatar_url, status, last_seen, created_at FROM users WHERE id = ?',
      [req.params.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: 'User không tồn tại' });
    }

    res.json({ user: users[0] });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

// PUT /api/users/profile
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { display_name, avatar_url } = req.body;

    const updates = [];
    const values = [];

    if (display_name) {
      updates.push('display_name = ?');
      values.push(display_name);
    }
    if (avatar_url !== undefined) {
      updates.push('avatar_url = ?');
      values.push(avatar_url);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'Không có thông tin cần cập nhật' });
    }

    values.push(req.user.id);
    await pool.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values);

    const [users] = await pool.query(
      'SELECT id, username, email, display_name, avatar_url FROM users WHERE id = ?',
      [req.user.id]
    );

    res.json({ message: 'Cập nhật thành công', user: users[0] });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

module.exports = router;
