const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');
const Joi = require('joi');
const validate = require('../middleware/validate');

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

// @route   GET /api/attendance/today/:employee_id
// @desc    Check today's attendance status for an employee
// @access  Private
router.get('/today/:employee_id', verifyToken, async (req, res) => {
  const { employee_id } = req.params;

  if (req.user.role === 'employee' && req.user.employeeId !== parseInt(employee_id)) {
    return res.status(403).json({ error: 'Forbidden. You can only view your own attendance.' });
  }

  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const result = await db.query(
      'SELECT * FROM attendance WHERE employee_id = $1 AND date = $2',
      [employee_id, todayStr]
    );

    if (result.rows.length === 0) {
      return res.json({ clockedIn: false, clockedOut: false, record: null });
    }

    const record = result.rows[0];
    res.json({
      clockedIn: !!record.clock_in,
      clockedOut: !!record.clock_out,
      record
    });
  } catch (error) {
    console.error('Error fetching today\'s attendance status:', error);
    res.status(500).json({ error: 'Server error fetching today\'s status.' });
  }
});

// @route   POST /api/attendance/clockin
// @desc    Clock in for today
// @access  Private
const clockinSchema = Joi.object().unknown(true);

router.post('/clockin', verifyToken, validate(clockinSchema), async (req, res) => {
  const { employee_id } = req.body;

  if (!employee_id) {
    return res.status(400).json({ error: 'Employee ID is required.' });
  }

  if (req.user.role === 'employee' && req.user.employeeId !== parseInt(employee_id)) {
    return res.status(403).json({ error: 'Forbidden. You can only log your own attendance.' });
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const currentTime = new Date().toTimeString().split(' ')[0]; // HH:MM:SS
  let finalStatus = 'Present';

  // Late grace period: 9:30 AM
  if (currentTime > '09:30:00') {
    finalStatus = 'Late';
  }

  try {
    const checkExist = await db.query(
      'SELECT * FROM attendance WHERE employee_id = $1 AND date = $2',
      [employee_id, todayStr]
    );

    if (checkExist.rows.length > 0) {
      return res.status(400).json({ error: 'You have already clocked in today!' });
    }

    const result = await db.query(
      `INSERT INTO attendance (employee_id, date, clock_in, clock_out, status)
       VALUES ($1, $2, $3, NULL, $4)
       RETURNING *`,
      [employee_id, todayStr, currentTime, finalStatus]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error in clock-in:', error);
    res.status(500).json({ error: 'Server error during clock-in.' });
  }
});

// @route   POST /api/attendance/clockout
// @desc    Clock out for today
// @access  Private
router.post('/clockout', verifyToken, async (req, res) => {
  const { employee_id } = req.body;

  if (!employee_id) {
    return res.status(400).json({ error: 'Employee ID is required.' });
  }

  if (req.user.role === 'employee' && req.user.employeeId !== parseInt(employee_id)) {
    return res.status(403).json({ error: 'Forbidden. You can only log your own attendance.' });
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const currentTime = new Date().toTimeString().split(' ')[0]; // HH:MM:SS

  try {
    const checkExist = await db.query(
      'SELECT * FROM attendance WHERE employee_id = $1 AND date = $2',
      [employee_id, todayStr]
    );

    if (checkExist.rows.length === 0) {
      return res.status(400).json({ error: 'No clock-in record found for today.' });
    }

    const record = checkExist.rows[0];
    if (record.clock_out) {
      return res.status(400).json({ error: 'You have already clocked out today.' });
    }

    const result = await db.query(
      `UPDATE attendance 
       SET clock_out = $1 
       WHERE id = $2
       RETURNING *`,
      [currentTime, record.id]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error in clock-out:', error);
    res.status(500).json({ error: 'Server error during clock-out.' });
  }
});

// @route   GET /api/attendance/export
// @desc    Export attendance records to excel
// @access  Private/Admin
router.get('/export', verifyToken, isAdmin, async (req, res) => {
  const { month, year, employeeId } = req.query;
  const ExcelJS = require('exceljs');

  try {
    let queryText = `
      SELECT a.*, e.first_name, e.last_name
      FROM attendance a
      JOIN employees e ON a.employee_id = e.id
      WHERE 1=1
    `;
    const params = [];
    
    if (month && year) {
      params.push(month, year);
      queryText += ` AND EXTRACT(MONTH FROM a.date) = $${params.length - 1} AND EXTRACT(YEAR FROM a.date) = $${params.length}`;
    }
    
    if (employeeId) {
      params.push(employeeId);
      queryText += ` AND a.employee_id = $${params.length}`;
    }

    queryText += ' ORDER BY a.date DESC, a.clock_in DESC';

    const result = await db.query(queryText, params);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Attendance');

    worksheet.columns = [
      { header: 'Employee Name', key: 'name', width: 25 },
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Clock In', key: 'clock_in', width: 15 },
      { header: 'Clock Out', key: 'clock_out', width: 15 },
      { header: 'Hours Worked', key: 'hours', width: 15 }
    ];

    // Style headers
    worksheet.getRow(1).font = { bold: true };

    result.rows.forEach(row => {
      let hours = 0;
      if (row.clock_in && row.clock_out) {
        // Simple time diff assuming same day
        const inParts = row.clock_in.split(':');
        const outParts = row.clock_out.split(':');
        const inMs = (+inParts[0]) * 60 * 60 + (+inParts[1]) * 60 + (+inParts[2] || 0);
        const outMs = (+outParts[0]) * 60 * 60 + (+outParts[1]) * 60 + (+outParts[2] || 0);
        hours = (outMs - inMs) / 3600;
      }
      
      const dateStr = row.date instanceof Date ? row.date.toISOString().split('T')[0] : row.date;

      worksheet.addRow({
        name: `${row.first_name} ${row.last_name}`,
        date: dateStr,
        clock_in: row.clock_in,
        clock_out: row.clock_out || 'N/A',
        hours: hours > 0 ? hours.toFixed(2) : 0
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=attendance_export.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: 'Server error exporting attendance.' });
  }
});

module.exports = router;
