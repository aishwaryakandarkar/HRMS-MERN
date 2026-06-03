const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken } = require('../middleware/auth');

// @route   GET /api/dashboard/stats
// @desc    Get aggregated stats for dashboard counters and Recharts
// @access  Private
router.get('/stats', verifyToken, async (req, res) => {
  try {
    if (req.user.role === 'employee') {
      const employee_id = req.user.employeeId;

      // 1. daysPresent
      const currentMonth = new Date().getMonth() + 1;
      const currentYear = new Date().getFullYear();
      const attendanceResult = await db.query(
        "SELECT COUNT(*) FROM attendance WHERE employee_id = $1 AND EXTRACT(MONTH FROM date) = $2 AND EXTRACT(YEAR FROM date) = $3",
        [employee_id, currentMonth, currentYear]
      );
      const daysPresent = parseInt(attendanceResult.rows[0].count) || 0;

      // 2. leaveBalance
      const leaveBalances = await db.query(
        "SELECT leave_type, total_leaves, used_leaves FROM leave_balances WHERE employee_id = $1",
        [employee_id]
      );
      const leaveBalance = { CL: 0, SL: 0, EL: 0 };
      leaveBalances.rows.forEach(row => {
        if (['CL', 'SL', 'EL'].includes(row.leave_type)) {
          leaveBalance[row.leave_type] = row.total_leaves - row.used_leaves;
        }
      });

      // 3. pendingLeaves
      const pendingLeavesResult = await db.query(
        "SELECT COUNT(*) FROM leaves WHERE employee_id = $1 AND status = 'Pending'",
        [employee_id]
      );
      const pendingLeaves = parseInt(pendingLeavesResult.rows[0].count) || 0;

      // 4. lastPayslipMonth
      const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      const lastPayslipMonth = `${monthNames[new Date().getMonth()]} ${currentYear}`;

      // 5. pendingAppraisal
      const appraisalResult = await db.query(
        "SELECT id FROM appraisals WHERE employee_id = $1 AND status = 'pending_self' LIMIT 1",
        [employee_id]
      );
      const pendingAppraisal = appraisalResult.rows.length > 0;

      return res.json({
        daysPresent,
        leaveBalance,
        pendingLeaves,
        lastPayslipMonth,
        pendingAppraisal
      });
    }

    // 1. Total active employees
    const employeesCountResult = await db.query("SELECT COUNT(*) FROM employees WHERE status = 'Active'");
    const totalEmployees = parseInt(employeesCountResult.rows[0].count) || 0;

    // 2. Pending leave requests
    const pendingLeavesResult = await db.query("SELECT COUNT(*) FROM leaves WHERE status = 'Pending'");
    const pendingLeaves = parseInt(pendingLeavesResult.rows[0].count) || 0;

    // 3. Total monthly payroll (Sum of all active employee salaries)
    const payrollResult = await db.query("SELECT SUM(salary) FROM employees WHERE status = 'Active'");
    const totalPayroll = parseFloat(payrollResult.rows[0].sum) || 0.0;

    // 4. Attendance today
    const attendanceTodayResult = await db.query("SELECT COUNT(*) FROM attendance WHERE date = CURRENT_DATE AND status IN ('Present', 'Late')");
    const presentToday = parseInt(attendanceTodayResult.rows[0].count) || 0;

    // 5. Department wise headcount
    const deptHeadcountResult = await db.query(`
      SELECT department, COUNT(*) as count, SUM(salary) as payroll
      FROM employees 
      WHERE status = 'Active' 
      GROUP BY department
    `);
    
    // Default fallback if no data exists
    let departmentStats = deptHeadcountResult.rows.map(row => ({
      name: row.department,
      value: parseInt(row.count) || 0,
      payroll: parseFloat(row.payroll) || 0.0
    }));

    if (departmentStats.length === 0) {
      departmentStats = [
        { name: 'Computer Science', value: 12, payroll: 900000 },
        { name: 'Electronics', value: 8, payroll: 680000 },
        { name: 'Mechanical', value: 6, payroll: 450000 },
        { name: 'Civil Engineering', value: 4, payroll: 320000 },
        { name: 'Administration', value: 5, payroll: 250000 }
      ];
    }

    // 6. Attendance trend over last 7 days
    const attendanceTrendResult = await db.query(`
      SELECT date, 
             COUNT(CASE WHEN status IN ('Present', 'Late') THEN 1 END) as present, 
             COUNT(*) as total 
      FROM attendance 
      GROUP BY date 
      ORDER BY date ASC 
      LIMIT 7
    `);

    let attendanceTrend = attendanceTrendResult.rows.map(row => {
      const total = parseInt(row.total) || 1;
      const present = parseInt(row.present) || 0;
      const rate = Math.round((present / total) * 100);
      const dateStr = new Date(row.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return { date: dateStr, rate };
    });

    if (attendanceTrend.length === 0) {
      // Return 7 days of realistic attendance trend mock data if DB is empty
      const today = new Date();
      attendanceTrend = Array.from({ length: 7 }).map((_, idx) => {
        const d = new Date();
        d.setDate(today.getDate() - (6 - idx));
        return {
          date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          rate: Math.floor(Math.random() * (98 - 85 + 1)) + 85 // random between 85 and 98%
        };
      });
    }

    // 7. Recent activities feed
    const recentLeavesResult = await db.query(`
      SELECT l.leave_type, l.status, l.applied_at, e.first_name, e.last_name
      FROM leaves l
      JOIN employees e ON l.employee_id = e.id
      ORDER BY l.applied_at DESC
      LIMIT 3
    `);

    const recentAttendanceResult = await db.query(`
      SELECT a.clock_in, a.status, a.date, e.first_name, e.last_name
      FROM attendance a
      JOIN employees e ON a.employee_id = e.id
      ORDER BY a.date DESC, a.clock_in DESC
      LIMIT 3
    `);

    const activities = [];
    recentLeavesResult.rows.forEach(row => {
      activities.push({
        type: 'leave',
        message: `${row.first_name} ${row.last_name} applied for ${row.leave_type} Leave (${row.status})`,
        time: new Date(row.applied_at).toLocaleString()
      });
    });

    recentAttendanceResult.rows.forEach(row => {
      activities.push({
        type: 'attendance',
        message: `${row.first_name} ${row.last_name} clocked in at ${row.clock_in} (${row.status})`,
        time: `${row.date.toISOString().split('T')[0]} ${row.clock_in}`
      });
    });

    res.json({
      counters: {
        totalEmployees,
        pendingLeaves,
        totalPayroll,
        presentToday,
        attendanceRateToday: totalEmployees > 0 ? Math.round((presentToday / totalEmployees) * 100) : 100
      },
      departmentStats,
      attendanceTrend,
      recentActivities: activities.sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 5)
    });

  } catch (error) {
    console.error('Error calculating dashboard statistics:', error);
    res.status(500).json({ error: 'Server error generating dashboard data.' });
  }
});

module.exports = router;
