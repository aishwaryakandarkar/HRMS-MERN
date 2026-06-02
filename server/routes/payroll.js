const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');

// @route   GET /api/payroll/mysalary
// @desc    Get logged-in employee's own salary slip breakdown
// @access  Private (Employee)
router.get('/mysalary', verifyToken, async (req, res) => {
  try {
    const employeeId = req.user.employeeId;

    if (!employeeId) {
      return res.status(404).json({ error: 'No employee profile linked to your account.' });
    }

    const result = await db.query(
      `SELECT e.id, e.employee_code, e.first_name, e.last_name, e.designation,
              e.department, e.joining_date, e.salary as gross_salary, e.status
       FROM employees e
       WHERE e.id = $1`,
      [employeeId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Employee profile not found.' });
    }

    const emp = result.rows[0];
    const gross = parseFloat(emp.gross_salary);

    // Salary structure
    const basicSalary = gross * 0.50;
    const hra = gross * 0.20;
    const specialAllowance = gross * 0.30;

    // Deductions
    const epfDeduction = Math.round(basicSalary * 0.12);

    // Professional Tax (General rule)
    let professionalTax = 0;
    if (gross > 15000) professionalTax = 200;

    const totalDeductions = epfDeduction + professionalTax;
    const netTakeHome = Math.max(0, gross - totalDeductions);

    res.json({
      employee: {
        id: emp.id,
        employee_code: emp.employee_code,
        name: `${emp.first_name} ${emp.last_name}`,
        designation: emp.designation,
        department: emp.department,
        joining_date: emp.joining_date,
        status: emp.status
      },
      salary: {
        grossSalary: gross,
        earnings: {
          basicSalary,
          hra,
          specialAllowance
        },
        deductions: {
          epfDeduction,
          professionalTax,
          totalDeductions
        },
        netTakeHome
      }
    });
  } catch (error) {
    console.error('Error fetching salary slip:', error);
    res.status(500).json({ error: 'Server error fetching salary slip.' });
  }
});

// @route   POST /api/payroll/calculate
// @desc    Calculate Indian Payroll components (Admin tool)
// @access  Private/Admin
router.post('/calculate', verifyToken, isAdmin, (req, res) => {
  const { grossSalary, yearsOfService = 0, state = 'General', basicPct = 50, hraPct = 20 } = req.body;

  if (grossSalary === undefined || grossSalary === null || isNaN(grossSalary) || grossSalary < 0) {
    return res.status(400).json({ error: 'Please provide a valid gross salary.' });
  }

  const parsedGross = parseFloat(grossSalary);
  const parsedYears = parseInt(yearsOfService) || 0;
  const parsedBasicPct = parseFloat(basicPct) || 50;
  const parsedHraPct = parseFloat(hraPct) || 20;

  // Earnings break-up
  const basicSalary = parsedGross * (parsedBasicPct / 100);
  const hra = parsedGross * (parsedHraPct / 100);
  const specialAllowance = Math.max(0, parsedGross - (basicSalary + hra));

  // 1. PF (Provident Fund) - Employee contribution is 12% of Basic
  const pf = Math.round(basicSalary * 0.12);

  // 2. ESI (Employee State Insurance) - 0.75% of Gross, only if Gross <= 21,000
  let esi = 0;
  if (parsedGross <= 21000) {
    esi = Math.round(parsedGross * 0.0075);
  }

  // 3. PT (Professional Tax) calculation based on State slab rates
  let pt = 0;
  if (state === 'Maharashtra') {
    if (parsedGross > 7500 && parsedGross <= 10000) pt = 175;
    else if (parsedGross > 10000) pt = 200;
  } else if (state === 'Karnataka') {
    if (parsedGross > 25000) pt = 200;
  } else if (state === 'Tamil Nadu') {
    if (parsedGross > 12000) pt = 200;
  } else {
    if (parsedGross > 15000) pt = 200;
  }

  // Deductions sum
  const totalDeductions = pf + esi + pt;
  const netTakeHome = Math.max(0, parsedGross - totalDeductions);

  // 4. Gratuity
  const isGratuityEligible = parsedYears >= 5;
  const gratuity = isGratuityEligible ? Math.round((15 * basicSalary * parsedYears) / 26) : 0;
  const monthlyGratuityProvision = Math.round((15 * basicSalary / 26) / 12);

  // Employer Contributions (CTC calculation)
  const employerPf = Math.round(basicSalary * 0.12);
  const employerEsi = parsedGross <= 21000 ? Math.round(parsedGross * 0.0325) : 0;
  const ctc = Math.round(parsedGross + employerPf + employerEsi + monthlyGratuityProvision);

  res.json({
    earnings: {
      basicSalary,
      hra,
      specialAllowance,
      totalGross: parsedGross
    },
    deductions: {
      providentFund: pf,
      employeeStateInsurance: esi,
      professionalTax: pt,
      totalDeductions
    },
    takeHome: {
      netSalary: netTakeHome
    },
    gratuity: {
      eligible: isGratuityEligible,
      yearsOfService: parsedYears,
      totalGratuityPayable: gratuity,
      monthlyProvision: monthlyGratuityProvision
    },
    employerContribution: {
      employerPf,
      employerEsi,
      monthlyGratuityProvision,
      ctc
    }
  });
});

module.exports = router;
