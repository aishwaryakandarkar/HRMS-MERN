const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');
const { sendMail } = require('../utils/mailer');
const { logAudit } = require('../utils/audit');
const Joi = require('joi');
const validate = require('../middleware/validate');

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
    // Check if employee exists
    const empResult = await db.query('SELECT gender FROM employees WHERE id = $1', [employee_id]);
    if (empResult.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found.' });
    }

    let balancesResult = await db.query(
      'SELECT * FROM leave_balances WHERE employee_id = $1 ORDER BY leave_type ASC',
      [employee_id]
    );

    if (balancesResult.rows.length === 0) {
      // Auto-seed default balances on the fly
      const gender = empResult.rows[0].gender || 'Male';
      const isFemale = gender.toLowerCase() === 'female';
      const defaultBalances = [
        { type: 'CL', total: 12 },
        { type: 'SL', total: 15 },
        { type: 'EL', total: 15 },
        { type: 'ML', total: isFemale ? 90 : 0 },
        { type: 'PL', total: 3 },
        { type: 'LOP', total: 999 }
      ];

      for (const bal of defaultBalances) {
        await db.query(
          'INSERT INTO leave_balances (employee_id, leave_type, total_leaves, used_leaves) VALUES ($1, $2, $3, 0) ON CONFLICT DO NOTHING',
          [employee_id, bal.type, bal.total]
        );
      }

      balancesResult = await db.query(
        'SELECT * FROM leave_balances WHERE employee_id = $1 ORDER BY leave_type ASC',
        [employee_id]
      );
    }

    const formattedBalances = balancesResult.rows.map(row => ({
      leave_type: row.leave_type,
      total_leaves: row.total_leaves,
      used_leaves: row.used_leaves,
      remaining_leaves: Math.max(0, row.total_leaves - row.used_leaves)
    }));

    res.json(formattedBalances);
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
const applyLeaveSchema = Joi.object({
  leave_type: Joi.string().valid('CL', 'SL', 'EL', 'ML', 'PL', 'LOP').required(),
  start_date: Joi.date().iso().required(),
  end_date: Joi.date().iso().min(Joi.ref('start_date')).required()
}).unknown(true);

router.post('/', verifyToken, validate(applyLeaveSchema), async (req, res) => {
  const { employee_id, leave_type, start_date, end_date, reason } = req.body;

  if (!employee_id || !leave_type || !start_date || !end_date || !reason) {
    return res.status(400).json({ error: 'Please provide all required fields.' });
  }

  // Employees can only submit leaves for themselves
  if (req.user.role === 'employee' && req.user.employeeId !== parseInt(employee_id)) {
    return res.status(403).json({ error: 'Forbidden. You can only apply leave for yourself.' });
  }

  const duration = Math.ceil((new Date(end_date) - new Date(start_date)) / (1000 * 60 * 60 * 24)) + 1;

  try {
    // Validate balance if not LOP
    if (leave_type !== 'LOP') {
      const balanceCheck = await db.query(
        'SELECT total_leaves, used_leaves FROM leave_balances WHERE employee_id = $1 AND leave_type = $2',
        [employee_id, leave_type]
      );
      
      if (balanceCheck.rows.length > 0) {
        const bal = balanceCheck.rows[0];
        const remaining = bal.total_leaves - bal.used_leaves;
        if (remaining < duration) {
          return res.status(400).json({ 
            error: `Insufficient leave balance for ${leave_type}. Remaining: ${remaining}, Requested: ${duration}` 
          });
        }
      } else {
        return res.status(400).json({ error: 'Leave balance not initialized for this type.' });
      }
    }

    const result = await db.query(
      `INSERT INTO leaves (employee_id, leave_type, start_date, end_date, reason, status)
       VALUES ($1, $2, $3, $4, $5, 'Pending')
       RETURNING *`,
      [employee_id, leave_type, start_date, end_date, reason]
    );

    // Notify admins about new leave request
    try {
      const empRes = await db.query('SELECT first_name, last_name FROM employees WHERE id = $1', [employee_id]);
      const empName = empRes.rows[0] ? `${empRes.rows[0].first_name} ${empRes.rows[0].last_name}` : 'An employee';
      
      const adminRes = await db.query("SELECT id FROM users WHERE role = 'admin'");
      const adminIds = adminRes.rows.map(row => row.id);
      
      const title = 'New Leave Request';
      const message = `${empName} has applied for ${leave_type} leave from ${start_date} to ${end_date}.`;
      
      for (let adminId of adminIds) {
        await db.query(
          `INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, $3, $4)`,
          [adminId, title, message, 'leave_applied']
        );
      }
    } catch (notifErr) {
      console.error('Error sending admin notifications:', notifErr);
    }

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

    const leave = leaveCheck.rows[0];

    const result = await db.query(
      `UPDATE leaves 
       SET status = $1, approved_by = $2
       WHERE id = $3
       RETURNING *`,
      [status, adminUserId, req.params.id]
    );

    const updatedLeave = result.rows[0];

    // Recalculate used leaves for this employee and leave type
    await db.query(
      `UPDATE leave_balances 
       SET used_leaves = (
         SELECT COALESCE(SUM(end_date - start_date + 1), 0)
         FROM leaves
         WHERE employee_id = $1 AND leave_type = $2 AND status = 'Approved'
       )
       WHERE employee_id = $1 AND leave_type = $2`,
      [leave.employee_id, leave.leave_type]
    );

    // Send notification and email to employee
    try {
      const userRes = await db.query(
        `SELECT u.id as user_id, u.email as user_email
         FROM employees e
         JOIN users u ON e.user_id = u.id
         WHERE e.id = $1`,
        [leave.employee_id]
      );
      
      if (userRes.rows.length > 0) {
        const targetUserId = userRes.rows[0].user_id;
        const targetEmail = userRes.rows[0].user_email;
        
        const title = `Leave ${status}`;
        const startStr = new Date(leave.start_date).toISOString().split('T')[0];
        const endStr = new Date(leave.end_date).toISOString().split('T')[0];
        const message = `Your ${leave.leave_type} leave from ${startStr} to ${endStr} has been ${status.toLowerCase()}.`;
        const type = status === 'Approved' ? 'leave_approved' : 'leave_rejected';
        
        // Insert notification
        await db.query(
          `INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, $3, $4)`,
          [targetUserId, title, message, type]
        );
        
        // Send email
        const htmlBody = `
          <div style="font-family: sans-serif; padding: 20px;">
            <h2>Leave Application ${status}</h2>
            <p>${message}</p>
            <hr />
            <p><small>This is an automated notification from College HRMS.</small></p>
          </div>
        `;
        
        sendMail(targetEmail, title, htmlBody);
      }
    } catch (notifErr) {
      console.error('Error sending leave status notification/email:', notifErr);
    }

    // Log Audit
    const action = status === 'Approved' ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED';
    await logAudit(req, action, 'leave', updatedLeave.id, {
      employee_id: leave.employee_id,
      leave_type: leave.leave_type,
      start_date: leave.start_date,
      end_date: leave.end_date
    });

    res.json(updatedLeave);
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
