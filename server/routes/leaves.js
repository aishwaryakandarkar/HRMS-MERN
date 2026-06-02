const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');

// @route   GET /api/leaves
// @desc    Get all leave requests (optional filter by employee)
// @access  Private
router.get('/', verifyToken, async (req, res) => {
  const { employeeId } = req.query;

  try {
    let queryText = `
      SELECT l.*, e.first_name, e.last_name, e.employee_code, e.department,
             u.email as approver_email
      FROM leaves l
      JOIN employees e ON l.employee_id = e.id
      LEFT JOIN users u ON l.approved_by = u.id
    `;
    const params = [];

    if (employeeId) {
      params.push(employeeId);
      queryText += ` WHERE l.employee_id = $1`;
    }

    queryText += ' ORDER BY l.applied_at DESC';

    const result = await db.query(queryText, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching leaves:', error);
    res.status(500).json({ error: 'Server error fetching leaves.' });
  }
});

// @route   POST /api/leaves
// @desc    Submit a leave request
// @access  Private
router.post('/', verifyToken, async (req, res) => {
  const { employee_id, leave_type, start_date, end_date, reason } = req.body;

  if (!employee_id || !leave_type || !start_date || !end_date || !reason) {
    return res.status(400).json({ error: 'Please provide all required fields.' });
  }

  try {
    const result = await db.query(
      `INSERT INTO leaves (employee_id, leave_type, start_date, end_date, reason, status)
       VALUES ($1, $2, $3, $4, $5, 'Pending')
       RETURNING *`,
      [employee_id, leave_type, start_date, end_date, reason]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error submitting leave request:', error);
    res.status(500).json({ error: 'Server error submitting leave request.' });
  }
});

// @route   PUT /api/leaves/:id
// @desc    Approve or reject a leave request (Admin only)
// @access  Private/Admin
router.put('/:id', verifyToken, isAdmin, async (req, res) => {
  const { status } = req.body;
  const adminUserId = req.user.id;

  if (!status || !['Approved', 'Rejected'].includes(status)) {
    return res.status(400).json({ error: 'Please provide a valid status (Approved or Rejected).' });
  }

  try {
    // Check if leave exists
    const leaveCheck = await db.query('SELECT * FROM leaves WHERE id = $1', [req.params.id]);
    if (leaveCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Leave request not found.' });
    }

    const result = await db.query(
      `UPDATE leaves 
       SET status = $1, approved_by = $2
       WHERE id = $3
       RETURNING *`,
      [status, adminUserId, req.params.id]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating leave status:', error);
    res.status(500).json({ error: 'Server error updating leave status.' });
  }
});

module.exports = router;
