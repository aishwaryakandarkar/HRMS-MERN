const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken } = require('../middleware/auth');

// @route   GET /api/attendance
// @desc    Get attendance records. Admin sees all; Employee sees only their own.
// @access  Private
router.get('/', verifyToken, async (req, res) => {
  const { date } = req.query;
  
  try {
    let queryText = `
      SELECT a.*, e.first_name, e.last_name, e.employee_code, e.department
      FROM attendance a
      JOIN employees e ON a.employee_id = e.id
    `;
    const params = [];
    const conditions = [];

    // Server-side enforcement: employees only see their own attendance
    if (req.user.role === 'employee') {
      if (req.user.employeeId) {
        params.push(req.user.employeeId);
        conditions.push(`a.employee_id = $${params.length}`);
      } else {
        return res.json([]);
      }
    } else {
      // Admin: support optional employeeId filter from query params
      const { employeeId } = req.query;
      if (employeeId) {
        params.push(employeeId);
        conditions.push(`a.employee_id = $${params.length}`);
      }
    }

    if (date) {
      params.push(date);
      conditions.push(`a.date = $${params.length}`);
    }

    if (conditions.length > 0) {
      queryText += ' WHERE ' + conditions.join(' AND ');
    }

    queryText += ' ORDER BY a.date DESC, a.clock_in DESC';

    const result = await db.query(queryText, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching attendance:', error);
    res.status(500).json({ error: 'Server error fetching attendance.' });
  }
});

// @route   POST /api/attendance
// @desc    Log or update attendance (Clock-in / Clock-out)
// @access  Private
router.post('/', verifyToken, async (req, res) => {
  const { employee_id, date, status, clock_in, clock_out } = req.body;

  if (!employee_id) {
    return res.status(400).json({ error: 'Employee ID is required.' });
  }

  // Employees can only clock in/out for themselves
  if (req.user.role === 'employee' && req.user.employeeId !== parseInt(employee_id)) {
    return res.status(403).json({ error: 'Forbidden. You can only log your own attendance.' });
  }

  const attendanceDate = date || new Date().toISOString().split('T')[0];
  const currentTime = new Date().toTimeString().split(' ')[0]; // HH:MM:SS
  const finalClockIn = clock_in || currentTime;
  let finalStatus = status || 'Present';

  // If clock in is past 9:30 AM, set as Late
  if (!status && finalClockIn > '09:30:00') {
    finalStatus = 'Late';
  }

  try {
    // Check if attendance already exists for this day
    const checkExist = await db.query(
      'SELECT * FROM attendance WHERE employee_id = $1 AND date = $2',
      [employee_id, attendanceDate]
    );

    let result;
    if (checkExist.rows.length > 0) {
      // Record exists -> this is a clock-out request or update
      const existing = checkExist.rows[0];
      const finalClockOut = clock_out || currentTime;
      
      result = await db.query(
        `UPDATE attendance 
         SET clock_out = $1, status = $2
         WHERE id = $3
         RETURNING *`,
        [finalClockOut, status || existing.status, existing.id]
      );
    } else {
      // Record does not exist -> clock-in
      result = await db.query(
        `INSERT INTO attendance (employee_id, date, clock_in, clock_out, status)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [employee_id, attendanceDate, finalClockIn, clock_out || null, finalStatus]
      );
    }

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error logging attendance:', error);
    res.status(500).json({ error: 'Server error logging attendance.' });
  }
});

module.exports = router;
