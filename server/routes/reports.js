const express = require('express');
const router = express.Router();
const ExcelJS = require('exceljs');
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');

// @route   GET /api/reports/payroll-summary
// @desc    Export monthly payroll summary to excel
// @access  Private/Admin
router.get('/payroll-summary', verifyToken, isAdmin, async (req, res) => {
  const currentDate = new Date();
  const month = req.query.month ? parseInt(req.query.month) : currentDate.getMonth() + 1;
  const year = req.query.year ? parseInt(req.query.year) : currentDate.getFullYear();

  try {
    const result = await db.query(
      `SELECT e.id, e.first_name, e.last_name, e.department, e.salary
       FROM employees e
       ORDER BY e.department, e.first_name`
    );

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Payroll Summary');

    worksheet.columns = [
      { header: 'Employee Name', key: 'name', width: 25 },
      { header: 'Department', key: 'department', width: 20 },
      { header: 'Gross', key: 'gross', width: 15 },
      { header: 'EPF', key: 'epf', width: 15 },
      { header: 'ESI', key: 'esi', width: 15 },
      { header: 'PT', key: 'pt', width: 15 },
      { header: 'Net Pay', key: 'net', width: 15 }
    ];

    // Style headers
    worksheet.getRow(1).font = { bold: true };

    let totalGross = 0;
    let totalEpf = 0;
    let totalEsi = 0;
    let totalPt = 0;
    let totalNet = 0;

    result.rows.forEach(emp => {
      const gross = parseFloat(emp.salary);
      
      const basic = gross * 0.50;
      let epf = basic <= 15000 ? basic * 0.12 : 1800;
      let esi = gross <= 21000 ? gross * 0.0075 : 0;
      
      let pt = 0;
      if (gross <= 7500) {
        pt = 0;
      } else if (gross <= 10000) {
        pt = 175;
      } else if (month === 2) {
        pt = 300;
      } else {
        pt = 200;
      }

      const totalDeductions = epf + esi + pt;
      const net = gross - totalDeductions;

      totalGross += gross;
      totalEpf += epf;
      totalEsi += esi;
      totalPt += pt;
      totalNet += net;

      worksheet.addRow({
        name: `${emp.first_name} ${emp.last_name}`,
        department: emp.department,
        gross: gross,
        epf: epf,
        esi: esi,
        pt: pt,
        net: net
      });
    });

    // Add totals row
    const totalRow = worksheet.addRow({
      name: 'TOTALS',
      department: '',
      gross: totalGross,
      epf: totalEpf,
      esi: totalEsi,
      pt: totalPt,
      net: totalNet
    });
    totalRow.font = { bold: true };

    // Format numbers as currency
    ['C', 'D', 'E', 'F', 'G'].forEach(col => {
      worksheet.getColumn(col).numFmt = '"₹"#,##0.00';
    });

    const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'short' });
    const filename = `Payroll_Summary_${monthName}_${year}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Payroll summary export error:', error);
    res.status(500).json({ error: 'Server error exporting payroll summary.' });
  }
});

// @route   GET /api/reports/leave-balances
// @desc    Export leave balances to excel
// @access  Private/Admin
router.get('/leave-balances', verifyToken, isAdmin, async (req, res) => {
  const ExcelJS = require('exceljs');

  try {
    const result = await db.query(
      `SELECT 
        e.id, e.first_name, e.last_name, e.department,
        MAX(CASE WHEN lb.leave_type = 'CL' THEN lb.total_leaves ELSE 0 END) as cl_total,
        MAX(CASE WHEN lb.leave_type = 'CL' THEN lb.used_leaves ELSE 0 END) as cl_used,
        MAX(CASE WHEN lb.leave_type = 'SL' THEN lb.total_leaves ELSE 0 END) as sl_total,
        MAX(CASE WHEN lb.leave_type = 'SL' THEN lb.used_leaves ELSE 0 END) as sl_used,
        MAX(CASE WHEN lb.leave_type = 'EL' THEN lb.total_leaves ELSE 0 END) as el_total,
        MAX(CASE WHEN lb.leave_type = 'EL' THEN lb.used_leaves ELSE 0 END) as el_used,
        MAX(CASE WHEN lb.leave_type = 'ML' THEN lb.total_leaves ELSE 0 END) as ml_total,
        MAX(CASE WHEN lb.leave_type = 'ML' THEN lb.used_leaves ELSE 0 END) as ml_used,
        MAX(CASE WHEN lb.leave_type = 'PL' THEN lb.total_leaves ELSE 0 END) as pl_total,
        MAX(CASE WHEN lb.leave_type = 'PL' THEN lb.used_leaves ELSE 0 END) as pl_used
       FROM employees e
       LEFT JOIN leave_balances lb ON e.id = lb.employee_id
       GROUP BY e.id, e.first_name, e.last_name, e.department
       ORDER BY e.department, e.first_name`
    );

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Leave Balances');

    worksheet.columns = [
      { header: 'Employee Name', key: 'name', width: 25 },
      { header: 'Department', key: 'department', width: 20 },
      { header: 'CL Total', key: 'cl_total', width: 10 },
      { header: 'CL Used', key: 'cl_used', width: 10 },
      { header: 'SL Total', key: 'sl_total', width: 10 },
      { header: 'SL Used', key: 'sl_used', width: 10 },
      { header: 'EL Total', key: 'el_total', width: 10 },
      { header: 'EL Used', key: 'el_used', width: 10 },
      { header: 'ML Total', key: 'ml_total', width: 10 },
      { header: 'ML Used', key: 'ml_used', width: 10 },
      { header: 'PL Total', key: 'pl_total', width: 10 },
      { header: 'PL Used', key: 'pl_used', width: 10 }
    ];

    worksheet.getRow(1).font = { bold: true };

    result.rows.forEach(emp => {
      worksheet.addRow({
        name: `${emp.first_name} ${emp.last_name}`,
        department: emp.department,
        cl_total: emp.cl_total,
        cl_used: emp.cl_used,
        sl_total: emp.sl_total,
        sl_used: emp.sl_used,
        el_total: emp.el_total,
        el_used: emp.el_used,
        ml_total: emp.ml_total,
        ml_used: emp.ml_used,
        pl_total: emp.pl_total,
        pl_used: emp.pl_used
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="Leave_Balances_Report.xlsx"');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Leave balances report error:', error);
    res.status(500).json({ error: 'Server error exporting leave balances.' });
  }
});

module.exports = router;
