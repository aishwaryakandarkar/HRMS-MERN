const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');

// ─── Helper: get employeeId from JWT ─────────────────────────────────────────
const getEmpId = (req) => req.user.employeeId || req.user.employee_id;

// ─── Helper: format time string "HH:MM:SS" → AM/PM ──────────────────────────
const fmtTime = (t) => {
  if (!t) return '—';
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
};

// ─────────────────────────────────────────────────────────────────────────────
// 1. GET /api/attendance/today  — employee's today record
// ─────────────────────────────────────────────────────────────────────────────
router.get('/today', verifyToken, async (req, res) => {
  const empId = getEmpId(req);
  if (!empId) return res.json(null);

  try {
    const result = await db.query(
      `SELECT id, date, clock_in, clock_out, status
       FROM attendance
       WHERE employee_id = $1
         AND date = CURRENT_DATE`,
      [empId]
    );
    res.json(result.rows.length > 0 ? result.rows[0] : null);
  } catch (err) {
    console.error('Error fetching today record:', err);
    res.status(500).json({ error: 'Server error fetching today record.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. POST /api/attendance/clockin
// ─────────────────────────────────────────────────────────────────────────────
router.post('/clockin', verifyToken, async (req, res) => {
  if (req.user.role !== 'employee') {
    return res.status(403).json({ error: 'Only employees can clock in.' });
  }
  const empId = getEmpId(req);

  try {
    // Duplicate guard
    const check = await db.query(
      `SELECT id FROM attendance WHERE employee_id = $1 AND date = CURRENT_DATE`,
      [empId]
    );
    if (check.rows.length > 0) {
      return res.status(400).json({ error: 'Already clocked in today' });
    }

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const clockInTime = `${hh}:${mm}:${ss}`;

    const status = clockInTime > '09:30:00' ? 'Late' : 'Present';

    const result = await db.query(
      `INSERT INTO attendance (employee_id, date, clock_in, clock_out, status)
       VALUES ($1, CURRENT_DATE, $2, NULL, $3)
       RETURNING *`,
      [empId, clockInTime, status]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Clock-in error:', err);
    res.status(500).json({ error: 'Server error during clock-in.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. POST /api/attendance/clockout
// ─────────────────────────────────────────────────────────────────────────────
router.post('/clockout', verifyToken, async (req, res) => {
  if (req.user.role !== 'employee') {
    return res.status(403).json({ error: 'Only employees can clock out.' });
  }
  const empId = getEmpId(req);

  try {
    const check = await db.query(
      `SELECT id FROM attendance
       WHERE employee_id = $1
         AND date = CURRENT_DATE
         AND clock_out IS NULL`,
      [empId]
    );
    if (check.rows.length === 0) {
      return res.status(400).json({ error: 'No active clock-in found' });
    }

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const clockOutTime = `${hh}:${mm}:${ss}`;

    const result = await db.query(
      `UPDATE attendance
       SET clock_out = $1
       WHERE id = $2
       RETURNING *`,
      [clockOutTime, check.rows[0].id]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Clock-out error:', err);
    res.status(500).json({ error: 'Server error during clock-out.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. GET /api/attendance/my?month=6&year=2026  — employee's own monthly log
// ─────────────────────────────────────────────────────────────────────────────
router.get('/my', verifyToken, async (req, res) => {
  const empId = getEmpId(req);
  if (!empId) return res.json([]);

  const { month, year } = req.query;

  try {
    const result = await db.query(
      `SELECT id, date, clock_in, clock_out, status
       FROM attendance
       WHERE employee_id = $1
         AND EXTRACT(MONTH FROM date) = $2
         AND EXTRACT(YEAR  FROM date) = $3
       ORDER BY date ASC`,
      [empId, month, year]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching monthly attendance:', err);
    res.status(500).json({ error: 'Server error fetching monthly attendance.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. GET /api/attendance/logs?date=2026-06-03  — admin: all logs for a date
// ─────────────────────────────────────────────────────────────────────────────
router.get('/logs', verifyToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }

  const { date } = req.query;
  if (!date) return res.status(400).json({ error: 'date query param required.' });

  try {
    const result = await db.query(
      `SELECT a.*,
              e.first_name, e.last_name, e.department,
              CONCAT('EMP-', LPAD(e.id::text, 4, '0')) AS faculty_id
       FROM attendance a
       JOIN employees e ON e.id = a.employee_id
       WHERE a.date = $1
       ORDER BY e.first_name ASC`,
      [date]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching logs:', err);
    res.status(500).json({ error: 'Server error fetching logs.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. GET /api/attendance/roster?date=2026-06-03  — admin: full roster status
// ─────────────────────────────────────────────────────────────────────────────
router.get('/roster', verifyToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }

  const { date } = req.query;
  if (!date) return res.status(400).json({ error: 'date query param required.' });

  try {
    const result = await db.query(
      `SELECT
         e.id,
         CONCAT('EMP-', LPAD(e.id::text, 4, '0')) AS faculty_id,
         e.first_name, e.last_name, e.department,
         CASE WHEN a.id IS NOT NULL THEN 'Present' ELSE 'Absent' END AS status
       FROM employees e
       LEFT JOIN attendance a
         ON a.employee_id = e.id AND a.date = $1
       ORDER BY e.first_name ASC`,
      [date]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching roster:', err);
    res.status(500).json({ error: 'Server error fetching roster.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 7. GET /api/attendance/late-rate?date=2026-06-03  — admin
// ─────────────────────────────────────────────────────────────────────────────
router.get('/late-rate', verifyToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }

  const { date } = req.query;
  if (!date) return res.status(400).json({ error: 'date query param required.' });

  try {
    const result = await db.query(
      `SELECT
         COUNT(*)                                            AS total_present,
         COUNT(*) FILTER (WHERE clock_in > '09:30:00'::time) AS late_count
       FROM attendance
       WHERE date = $1`,
      [date]
    );
    const { total_present, late_count } = result.rows[0];
    const tp = parseInt(total_present, 10);
    const lc = parseInt(late_count, 10);
    const late_pct = tp > 0 ? Math.round((lc / tp) * 100) : 0;
    res.json({ total_present: tp, late_count: lc, late_pct });
  } catch (err) {
    console.error('Error fetching late-rate:', err);
    res.status(500).json({ error: 'Server error fetching late rate.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Legacy: GET /api/attendance  — kept for backward compat
// ─────────────────────────────────────────────────────────────────────────────
router.get('/', verifyToken, async (req, res) => {
  const { date, employeeId } = req.query;

  try {
    let queryText = `
      SELECT a.*, e.first_name, e.last_name, e.employee_code, e.department
      FROM attendance a
      JOIN employees e ON a.employee_id = e.id
    `;
    const params = [];
    const conditions = [];

    if (req.user.role === 'employee') {
      const empId = getEmpId(req);
      if (empId) {
        params.push(empId);
        conditions.push(`a.employee_id = $${params.length}`);
      } else {
        return res.json([]);
      }
    } else {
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
  } catch (err) {
    console.error('Error fetching attendance:', err);
    res.status(500).json({ error: 'Server error fetching attendance.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Legacy: POST /api/attendance  — kept for backward compat
// ─────────────────────────────────────────────────────────────────────────────
router.post('/', verifyToken, async (req, res) => {
  const { employee_id, date, status, clock_in, clock_out } = req.body;

  if (!employee_id) {
    return res.status(400).json({ error: 'Employee ID is required.' });
  }

  if (req.user.role === 'employee' && getEmpId(req) !== parseInt(employee_id)) {
    return res.status(403).json({ error: 'Forbidden. You can only log your own attendance.' });
  }

  const attendanceDate = date || new Date().toISOString().split('T')[0];
  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
  const finalClockIn = clock_in || currentTime;
  let finalStatus = status || 'Present';
  if (!status && finalClockIn > '09:30:00') finalStatus = 'Late';

  try {
    const checkExist = await db.query(
      'SELECT * FROM attendance WHERE employee_id = $1 AND date = $2',
      [employee_id, attendanceDate]
    );

    let result;
    if (checkExist.rows.length > 0) {
      const existing = checkExist.rows[0];
      const finalClockOut = clock_out || currentTime;
      result = await db.query(
        `UPDATE attendance SET clock_out = $1, status = $2 WHERE id = $3 RETURNING *`,
        [finalClockOut, status || existing.status, existing.id]
      );
    } else {
      result = await db.query(
        `INSERT INTO attendance (employee_id, date, clock_in, clock_out, status)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [employee_id, attendanceDate, finalClockIn, clock_out || null, finalStatus]
      );
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error logging attendance:', err);
    res.status(500).json({ error: 'Server error logging attendance.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Export Excel  — admin only
// ─────────────────────────────────────────────────────────────────────────────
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
      { header: 'Status', key: 'status', width: 12 },
    ];
    worksheet.getRow(1).font = { bold: true };

    result.rows.forEach(row => {
      const dateStr = row.date instanceof Date
        ? row.date.toISOString().split('T')[0]
        : row.date;
      worksheet.addRow({
        name: `${row.first_name} ${row.last_name}`,
        date: dateStr,
        clock_in: row.clock_in || 'N/A',
        clock_out: row.clock_out || 'N/A',
        status: row.status,
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=attendance_export.xlsx');
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Server error exporting attendance.' });
  }
});

module.exports = router;
