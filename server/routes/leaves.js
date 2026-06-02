const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');

// @route   GET /api/leaves/balance/:employee_id
// @desc    Get leave balance for an employee
// @access  Private
router.get('/balance/:employee_id', verifyToken, async (req, res) => {
  const { employee_id } = req.params;

  // Employees can only see their own balance
  if (req.user.role === 'employee' && req.user.employeeId !== parseInt(employee_id)) {
    return res.status(403).json({ error: 'Forbidden. You can only view your own leave balance.' });
  }

  try {
    // Get total_leaves from employee record
    const empResult = await db.query(
      'SELECT total_leaves FROM employees WHERE id = $1',
      [employee_id]
    );
    if (empResult.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found.' });
    }

    const totalLeaves = empResult.rows[0].total_leaves || 35;

    // Count approved leaves (sum of days)
    const leavesResult = await db.query(
      `SELECT COALESCE(SUM(end_date - start_date + 1), 0) AS used_days
       FROM leaves
       WHERE employee_id = $1 AND status = 'Approved'`,
      [employee_id]
    );

    const usedLeaves = parseInt(leavesResult.rows[0].used_days) || 0;
    const remainingLeaves = Math.max(0, totalLeaves - usedLeaves);

    res.json({
      total_leaves: totalLeaves,
      used_leaves: usedLeaves,
      remaining_leaves: remainingLeaves
    });
  } catch (error) {
    console.error('Error fetching leave balance:', error);
    res.status(500).json({ error: 'Server error fetching leave balance.' });
  }
});

// @route   GET /api/leaves
// @desc    Get leave requests. Admin sees all; Employee sees only their own.
// @access  Private
router.get('/', verifyToken, async (req, res) => {
  try {
    let queryText = `
      SELECT l.*, e.first_name, e.last_name, e.employee_code, e.department,
             u.email as approver_email
      FROM leaves l
      JOIN employees e ON l.employee_id = e.id
      LEFT JOIN users u ON l.approved_by = u.id
    `;
    const params = [];

    // Server-side enforcement: employees only see their own leaves
    if (req.user.role === 'employee') {
      if (req.user.employeeId) {
        params.push(req.user.employeeId);
        queryText += ` WHERE l.employee_id = $1`;
      } else {
        // No employee profile linked to this user — return empty
        return res.json([]);
      }
    } else {
      // Admin: support optional filter by employeeId from query params
      const { employeeId } = req.query;
      if (employeeId) {
        params.push(employeeId);
        queryText += ` WHERE l.employee_id = $1`;
      }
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

  // Employees can only submit leaves for themselves
  if (req.user.role === 'employee' && req.user.employeeId !== parseInt(employee_id)) {
    return res.status(403).json({ error: 'Forbidden. You can only apply leave for yourself.' });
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

// @route   PUT /api/admin/leaves/quota
// @desc    Update leave quota for an employee (Admin only)
// @access  Private/Admin
router.put('/admin/quota', verifyToken, isAdmin, async (req, res) => {
  const { employee_id, total_leaves } = req.body;

  if (!employee_id || total_leaves === undefined) {
    return res.status(400).json({ error: 'employee_id and total_leaves are required.' });
  }

  try {
    const result = await db.query(
      'UPDATE employees SET total_leaves = $1 WHERE id = $2 RETURNING id, employee_code, first_name, last_name, total_leaves',
      [total_leaves, employee_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found.' });
    }

    res.json({ message: 'Leave quota updated successfully.', employee: result.rows[0] });
  } catch (error) {
    console.error('Error updating leave quota:', error);
    res.status(500).json({ error: 'Server error updating leave quota.' });
  }
});

module.exports = router;
