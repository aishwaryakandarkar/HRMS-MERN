const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');

// @route   GET /api/expenses
// @desc    Get expense claims. Admin gets all; Employee gets only their own.
// @access  Private
router.get('/', verifyToken, async (req, res) => {
  try {
    let queryText = `
      SELECT ex.*, e.first_name, e.last_name, e.employee_code, e.department,
             u.email as approver_email
      FROM expenses ex
      JOIN employees e ON ex.employee_id = e.id
      LEFT JOIN users u ON ex.approved_by = u.id
    `;
    const params = [];

    if (req.user.role === 'employee') {
      if (req.user.employeeId) {
        params.push(req.user.employeeId);
        queryText += ` WHERE ex.employee_id = $1`;
      } else {
        return res.json([]);
      }
    }

    queryText += ' ORDER BY ex.submitted_at DESC';

    const result = await db.query(queryText, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching expenses:', error);
    res.status(500).json({ error: 'Server error fetching expense claims.' });
  }
});

// @route   POST /api/expenses
// @desc    Submit a new expense claim
// @access  Private
router.post('/', verifyToken, async (req, res) => {
  const { employee_id, expense_date, category, amount, description, receipt_note } = req.body;

  if (!employee_id || !expense_date || !category || !amount || !description) {
    return res.status(400).json({ error: 'Please provide all required fields.' });
  }

  if (req.user.role === 'employee' && req.user.employeeId !== parseInt(employee_id)) {
    return res.status(403).json({ error: 'Forbidden. You can only submit claims for yourself.' });
  }

  try {
    const result = await db.query(
      `INSERT INTO expenses (employee_id, expense_date, category, amount, description, receipt_note, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'Pending')
       RETURNING *`,
      [employee_id, expense_date, category, amount, description, receipt_note || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error submitting expense claim:', error);
    res.status(500).json({ error: 'Server error submitting expense claim.' });
  }
});

// @route   PUT /api/expenses/:id/approve
// @desc    Approve an expense claim (Admin only)
// @access  Private/Admin
router.put('/:id/approve', verifyToken, isAdmin, async (req, res) => {
  const adminUserId = req.user.id;

  try {
    const checkExist = await db.query('SELECT * FROM expenses WHERE id = $1', [req.params.id]);
    if (checkExist.rows.length === 0) {
      return res.status(404).json({ error: 'Expense claim not found.' });
    }

    const result = await db.query(
      `UPDATE expenses 
       SET status = 'Approved', approved_by = $1
       WHERE id = $2
       RETURNING *`,
      [adminUserId, req.params.id]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error approving expense:', error);
    res.status(500).json({ error: 'Server error approving expense.' });
  }
});

// @route   PUT /api/expenses/:id/reject
// @desc    Reject an expense claim (Admin only)
// @access  Private/Admin
router.put('/:id/reject', verifyToken, isAdmin, async (req, res) => {
  const adminUserId = req.user.id;

  try {
    const checkExist = await db.query('SELECT * FROM expenses WHERE id = $1', [req.params.id]);
    if (checkExist.rows.length === 0) {
      return res.status(404).json({ error: 'Expense claim not found.' });
    }

    const result = await db.query(
      `UPDATE expenses 
       SET status = 'Rejected', approved_by = $1
       WHERE id = $2
       RETURNING *`,
      [adminUserId, req.params.id]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error rejecting expense:', error);
    res.status(500).json({ error: 'Server error rejecting expense.' });
  }
});

module.exports = router;
