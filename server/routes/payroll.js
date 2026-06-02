const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');

// @route   POST /api/payroll/calculate
// @desc    Calculate Indian Payroll components (Basic, HRA, PF, ESI, PT, Gratuity, Net Take-Home, CTC)
// @access  Private
router.post('/calculate', verifyToken, (req, res) => {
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
    // General rule
    if (parsedGross > 15000) pt = 200;
  }

  // Deductions sum
  const totalDeductions = pf + esi + pt;
  const netTakeHome = Math.max(0, parsedGross - totalDeductions);

  // 4. Gratuity - (15 * Last drawn Basic * years) / 26, payable only after 5 years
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
