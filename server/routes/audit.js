const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');

// @route   GET /api/audit
// @desc    Get last 100 audit logs
// @access  Private/Admin
router.get('/', verifyToken, isAdmin, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT a.*, u.email as user_email_ref 
       FROM audit_logs a
       LEFT JOIN users u ON a.user_id = u.id
       ORDER BY a.created_at DESC 
       LIMIT 100`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({ error: 'Server error fetching audit logs.' });
  }
});

module.exports = router;
