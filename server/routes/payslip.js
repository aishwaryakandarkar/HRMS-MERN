const express = require('express');
const router = express.Router();
const PDFDocument = require('pdfkit');
const db = require('../db');
const { verifyToken } = require('../middleware/auth');

// @route   GET /api/payroll/payslip/:employeeId
// @desc    Generate PDF payslip
// @access  Private
router.get('/:employeeId', verifyToken, async (req, res) => {
  const { employeeId } = req.params;

  // Role guard: employees can only fetch their own payslip
  if (req.user.role !== 'admin' && String(req.user.employeeId) !== String(employeeId)) {
    return res.status(403).json({ error: 'Forbidden. You can only download your own payslip.' });
  }

  const currentDate = new Date();
  const month = req.query.month ? parseInt(req.query.month) : currentDate.getMonth() + 1;
  const year = req.query.year ? parseInt(req.query.year) : currentDate.getFullYear();

  try {
    // Fetch employee details
    const empResult = await db.query(
      `SELECT e.*, u.email as user_email
       FROM employees e
       LEFT JOIN users u ON e.user_id = u.id
       WHERE e.id = $1`,
      [employeeId]
    );

    if (empResult.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found.' });
    }

    const emp = empResult.rows[0];
    const gross = parseFloat(emp.salary);

    // Fetch attendance days present for the month
    const attendanceResult = await db.query(
      `SELECT COUNT(*) as days_present
       FROM attendance
       WHERE employee_id = $1
       AND EXTRACT(MONTH FROM date) = $2
       AND EXTRACT(YEAR FROM date) = $3
       AND status = 'Present'`,
      [employeeId, month, year]
    );
    const daysPresent = parseInt(attendanceResult.rows[0]?.days_present || 0);

    // Payroll rules calculation
    const basic = gross * 0.50;
    const hra = gross * 0.20;
    const specialAllowance = gross * 0.30;

    let epf = 0;
    if (basic <= 15000) {
      epf = basic * 0.12;
    } else {
      epf = 1800;
    }

    let esi = 0;
    if (gross <= 21000) {
      esi = gross * 0.0075;
    }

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
    const netPay = gross - totalDeductions;

    // Create PDF Document
    const doc = new PDFDocument({ margin: 40 });

    const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'long' });
    const filename = `payslip_${emp.first_name.replace(/\s+/g, '_')}_${month}_${year}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    doc.pipe(res);

    // Insert Notification & Audit Log
    try {
      if (emp.user_id) {
        await db.query(
          `INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, $3, $4)`,
          [emp.user_id, 'Payslip Ready', `Your payslip for ${monthName} ${year} is ready for download.`, 'payslip_ready']
        );
      }
      
      const { logAudit } = require('../utils/audit');
      await logAudit(req, 'PAYSLIP_DOWNLOADED', 'employee', emp.id, {
        month,
        year,
        gross,
        netPay
      });
    } catch (notifErr) {
      console.error('Payslip notification/audit error:', notifErr);
    }

    // Header Bar
    doc.rect(0, 0, doc.page.width, 80).fill('#1a3c5e');
    doc.fillColor('#ffffff').fontSize(24).font('Helvetica-Bold').text('COLLEGE HRMS', 40, 25);
    doc.fontSize(12).font('Helvetica').text('Salary Slip', doc.page.width - 120, 35);

    // Pay Period Label
    doc.fillColor('#333333').fontSize(14).font('Helvetica-Bold').text(`Payslip for ${monthName} ${year}`, 40, 100);
    doc.moveDown(1.5);

    // Employee Details Grid
    const startY = doc.y;
    doc.fontSize(10).font('Helvetica-Bold').text('Employee Name:', 40, startY);
    doc.font('Helvetica').text(`${emp.first_name} ${emp.last_name}`, 140, startY);
    
    doc.font('Helvetica-Bold').text('Employee ID:', 300, startY);
    doc.font('Helvetica').text(emp.employee_code, 400, startY);

    doc.font('Helvetica-Bold').text('Designation:', 40, startY + 20);
    doc.font('Helvetica').text(emp.designation, 140, startY + 20);

    doc.font('Helvetica-Bold').text('Department:', 300, startY + 20);
    doc.font('Helvetica').text(emp.department, 400, startY + 20);

    doc.font('Helvetica-Bold').text('Date of Joining:', 40, startY + 40);
    doc.font('Helvetica').text(new Date(emp.joining_date).toLocaleDateString(), 140, startY + 40);

    doc.font('Helvetica-Bold').text('Days Present:', 300, startY + 40);
    doc.font('Helvetica').text(daysPresent.toString(), 400, startY + 40);

    doc.font('Helvetica-Bold').text('Email:', 40, startY + 60);
    doc.font('Helvetica').text(emp.user_email || emp.email, 140, startY + 60);

    doc.font('Helvetica-Bold').text('Bank Account:', 300, startY + 60);
    doc.font('Helvetica').text(emp.bank_account || 'N/A', 400, startY + 60);

    doc.moveDown(3);

    // Tables Header helper
    const drawTableHeader = (y, leftTitle, rightTitle, color) => {
      doc.rect(40, y, (doc.page.width - 80) / 2 - 10, 20).fill(color);
      doc.rect(doc.page.width / 2 + 10, y, (doc.page.width - 80) / 2 - 10, 20).fill(color);
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(10);
      doc.text(leftTitle, 50, y + 5);
      doc.text(rightTitle, doc.page.width / 2 + 20, y + 5);
    };

    const drawRow = (y, label1, value1, label2, value2) => {
      doc.fillColor('#333333').font('Helvetica').fontSize(10);
      doc.text(label1, 50, y + 5);
      doc.text(`Rs. ${value1.toFixed(2)}`, doc.page.width / 2 - 80, y + 5, { width: 70, align: 'right' });
      doc.text(label2, doc.page.width / 2 + 20, y + 5);
      doc.text(`Rs. ${value2.toFixed(2)}`, doc.page.width - 90, y + 5, { width: 70, align: 'right' });
      doc.rect(40, y, (doc.page.width - 80) / 2 - 10, 20).stroke('#cccccc');
      doc.rect(doc.page.width / 2 + 10, y, (doc.page.width - 80) / 2 - 10, 20).stroke('#cccccc');
    };

    const tableY = doc.y;
    drawTableHeader(tableY, 'EARNINGS', 'DEDUCTIONS', '#2e7d32'); // Green header for earnings, let's use red for deductions
    
    // We actually want different colors for earnings and deductions headers as per requirements
    // Redraw deductions header
    doc.rect(doc.page.width / 2 + 10, tableY, (doc.page.width - 80) / 2 - 10, 20).fill('#c62828');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(10);
    doc.text('DEDUCTIONS', doc.page.width / 2 + 20, tableY + 5);

    let currentY = tableY + 20;

    // Row 1
    drawRow(currentY, 'Basic Salary', basic, 'Provident Fund (EPF)', epf);
    currentY += 20;

    // Row 2
    let esiDisplayLabel = 'Employee State Insurance (ESI)';
    let esiDisplayValue = esi;
    if (gross > 21000) {
      esiDisplayLabel = 'ESI (exempt)';
      // We will render it as Rs. 0.00 for value
    }
    drawRow(currentY, 'House Rent Allowance', hra, esiDisplayLabel, esiDisplayValue);
    currentY += 20;

    // Row 3
    drawRow(currentY, 'Special Allowance', specialAllowance, 'Professional Tax (PT)', pt);
    currentY += 20;

    // Gross and Total Deductions Row
    doc.rect(40, currentY, (doc.page.width - 80) / 2 - 10, 20).fill('#f5f5f5').stroke('#cccccc');
    doc.rect(doc.page.width / 2 + 10, currentY, (doc.page.width - 80) / 2 - 10, 20).fill('#f5f5f5').stroke('#cccccc');
    doc.fillColor('#333333').font('Helvetica-Bold').fontSize(10);
    doc.text('Gross Salary', 50, currentY + 5);
    doc.text(`Rs. ${gross.toFixed(2)}`, doc.page.width / 2 - 80, currentY + 5, { width: 70, align: 'right' });
    doc.text('Total Deductions', doc.page.width / 2 + 20, currentY + 5);
    doc.text(`Rs. ${totalDeductions.toFixed(2)}`, doc.page.width - 90, currentY + 5, { width: 70, align: 'right' });

    currentY += 40;

    // Net Pay Box
    doc.rect(40, currentY, doc.page.width - 80, 50).fill('#1a3c5e');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(14);
    doc.text('Net Pay:', 60, currentY + 18);
    doc.fontSize(18).text(`Rs. ${netPay.toFixed(2)}`, 140, currentY + 15, { width: doc.page.width - 240, align: 'right' });

    // Footer
    doc.fillColor('#888888').font('Helvetica-Oblique').fontSize(9);
    doc.text('This is a computer-generated payslip and does not require a signature.', 40, doc.page.height - 60, { align: 'center' });

    doc.end();
  } catch (error) {
    console.error('Error generating payslip:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Server error generating payslip.' });
    }
  }
});

module.exports = router;
