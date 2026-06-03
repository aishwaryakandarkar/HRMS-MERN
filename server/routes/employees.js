const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');
const { logAudit } = require('../utils/audit');
const Joi = require('joi');
const validate = require('../middleware/validate');

// @route   GET /api/employees
// @desc    Get employees. Admin sees all; Employee sees only their own profile.
// @access  Private
router.get('/', verifyToken, async (req, res) => {
  try {
    // Server-side enforcement: employees only see their own profile
    if (req.user.role === 'employee') {
      if (!req.user.employeeId) {
        return res.json([]);
      }
      const result = await db.query(`
        SELECT e.*, u.email as user_email, u.role 
        FROM employees e
        LEFT JOIN users u ON e.user_id = u.id
        WHERE e.id = $1
      `, [req.user.employeeId]);
      return res.json(result.rows);
    }

    // Admin: get all employees
    const result = await db.query(`
      SELECT e.*, u.email as user_email, u.role 
      FROM employees e
      LEFT JOIN users u ON e.user_id = u.id
      ORDER BY e.employee_code ASC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching employees:', error);
    res.status(500).json({ error: 'Server error fetching employees.' });
  }
});

// @route   GET /api/employees/:id
// @desc    Get employee by ID
// @access  Private
router.get('/:id', verifyToken, async (req, res) => {
  // Employees can only view their own profile
  if (req.user.role === 'employee' && req.user.employeeId !== parseInt(req.params.id)) {
    return res.status(403).json({ error: 'Forbidden. You can only view your own profile.' });
  }

  try {
    const result = await db.query(
      'SELECT e.*, u.email as user_email FROM employees e LEFT JOIN users u ON e.user_id = u.id WHERE e.id = $1',
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found.' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching employee:', error);
    res.status(500).json({ error: 'Server error fetching employee.' });
  }
});

// @route   POST /api/employees
// @desc    Create new employee (Admin only)
// @access  Private/Admin
const createEmployeeSchema = Joi.object({
  first_name: Joi.string().min(2).required(),
  last_name: Joi.string().min(2).required(),
  email: Joi.string().email().required(),
  salary: Joi.number().min(0).required(),
  designation: Joi.string().optional(),
  department: Joi.string().optional()
}).unknown(true);

router.post('/', verifyToken, isAdmin, validate(createEmployeeSchema), async (req, res) => {
  const {
    employee_code,
    first_name,
    last_name,
    email,
    phone,
    department,
    designation,
    joining_date,
    salary,
    pan,
    aadhar,
    status,
    create_login,
    password,
    total_leaves,
    gender
  } = req.body;

  if (!employee_code || !first_name || !last_name || !email || !department || !designation || !joining_date || !salary) {
    return res.status(400).json({ error: 'Please provide all required fields.' });
  }

  try {
    // Check if code or email exists
    const codeCheck = await db.query('SELECT * FROM employees WHERE employee_code = $1 OR email = $2', [employee_code, email]);
    if (codeCheck.rows.length > 0) {
      return res.status(400).json({ error: 'Employee Code or Email already registered.' });
    }

    let userId = null;

    // If create_login is requested, insert into users first
    if (create_login && password) {
      const bcrypt = require('bcryptjs');
      const userCheck = await db.query('SELECT * FROM users WHERE email = $1', [email]);
      if (userCheck.rows.length > 0) {
        return res.status(400).json({ error: 'A login account with this email already exists.' });
      }

      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password, salt);

      const userResult = await db.query(
        'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id',
        [email, passwordHash, 'employee']
      );
      userId = userResult.rows[0].id;
    }

    // Insert Employee profile
    const result = await db.query(
      `INSERT INTO employees 
      (user_id, employee_code, first_name, last_name, email, phone, department, designation, joining_date, salary, pan, aadhar, status, total_leaves, gender)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *`,
      [
        userId,
        employee_code,
        first_name,
        last_name,
        email,
        phone || null,
        department,
        designation,
        joining_date,
        salary,
        pan || null,
        aadhar || null,
        status || 'Active',
        total_leaves || 35,
        gender || 'Male'
      ]
    );

    const newEmp = result.rows[0];

    // Seed default leave balances for this new employee
    const isFemale = (gender || 'Male').toLowerCase() === 'female';
    const balances = [
      { type: 'CL', total: 12 },
      { type: 'SL', total: 15 },
      { type: 'EL', total: 15 },
      { type: 'ML', total: isFemale ? 90 : 0 },
      { type: 'PL', total: 3 },
      { type: 'LOP', total: 999 }
    ];

    for (const bal of balances) {
      await db.query(
        'INSERT INTO leave_balances (employee_id, leave_type, total_leaves, used_leaves) VALUES ($1, $2, $3, 0)',
        [newEmp.id, bal.type, bal.total]
      );
    }

    res.status(201).json(newEmp);
  } catch (error) {
    console.error('Error creating employee:', error);
    res.status(500).json({ error: 'Server error creating employee profile.' });
  }
});

// @route   PUT /api/employees/:id
// @desc    Update employee (Admin only)
// @access  Private/Admin
router.put('/:id', verifyToken, isAdmin, async (req, res) => {
  const {
    first_name,
    last_name,
    email,
    phone,
    department,
    designation,
    joining_date,
    salary,
    pan,
    aadhar,
    status,
    total_leaves,
    gender
  } = req.body;

  try {
    // Check if employee exists
    const empCheck = await db.query('SELECT * FROM employees WHERE id = $1', [req.params.id]);
    if (empCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Employee profile not found.' });
    }

    const currentEmp = empCheck.rows[0];

    // Update fields
    const result = await db.query(
      `UPDATE employees 
      SET first_name = $1, last_name = $2, email = $3, phone = $4, department = $5, 
          designation = $6, joining_date = $7, salary = $8, pan = $9, aadhar = $10, status = $11,
          total_leaves = $12, gender = $13
      WHERE id = $14
      RETURNING *`,
      [
        first_name || currentEmp.first_name,
        last_name || currentEmp.last_name,
        email || currentEmp.email,
        phone !== undefined ? phone : currentEmp.phone,
        department || currentEmp.department,
        designation || currentEmp.designation,
        joining_date || currentEmp.joining_date,
        salary || currentEmp.salary,
        pan !== undefined ? pan : currentEmp.pan,
        aadhar !== undefined ? aadhar : currentEmp.aadhar,
        status || currentEmp.status,
        total_leaves !== undefined ? total_leaves : currentEmp.total_leaves,
        gender || currentEmp.gender,
        req.params.id
      ]
    );

    // If email is updated and user_id exists, optionally update email in users table
    if (email && currentEmp.user_id && email !== currentEmp.email) {
      await db.query('UPDATE users SET email = $1 WHERE id = $2', [email, currentEmp.user_id]);
    }

    const updatedEmp = result.rows[0];

    // Log Audit
    await logAudit(req, 'EMPLOYEE_UPDATED', 'employee', updatedEmp.id, {
      employee_code: updatedEmp.employee_code,
      name: `${updatedEmp.first_name} ${updatedEmp.last_name}`
    });

    res.json(updatedEmp);
  } catch (error) {
    console.error('Error updating employee:', error);
    res.status(500).json({ error: 'Server error updating employee.' });
  }
});

// @route   DELETE /api/employees/:id
// @desc    Delete employee (Admin only)
// @access  Private/Admin
router.delete('/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const empCheck = await db.query('SELECT * FROM employees WHERE id = $1', [req.params.id]);
    if (empCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found.' });
    }
    
    const emp = empCheck.rows[0];

    // Delete associated login user if any
    if (emp.user_id) {
      await db.query('DELETE FROM users WHERE id = $1', [emp.user_id]);
    }

    // Delete employee
    await db.query('DELETE FROM employees WHERE id = $1', [req.params.id]);

    // Log Audit
    await logAudit(req, 'EMPLOYEE_DELETED', 'employee', req.params.id, {
      employee_code: emp.employee_code,
      name: `${emp.first_name} ${emp.last_name}`
    });

    res.json({ message: 'Employee profile deleted successfully.' });
  } catch (error) {
    console.error('Error deleting employee:', error);
    res.status(500).json({ error: 'Server error deleting employee.' });
  }
});
// @route   PATCH /api/employees/:id
// @desc    Update employee profile (Employee can only update phone and bank_account)
// @access  Private
router.patch('/:id', verifyToken, async (req, res) => {
  if (req.user.role !== 'employee') {
    return res.status(403).json({ error: 'Only employees can use this endpoint to update their profiles.' });
  }

  const targetId = parseInt(req.params.id);
  const myEmpId = req.user.employeeId || req.user.employee_id;

  if (targetId !== parseInt(myEmpId)) {
    return res.status(403).json({ error: 'Forbidden. You can only update your own profile.' });
  }

  const { phone, bank_account } = req.body;

  try {
    const empCheck = await db.query('SELECT * FROM employees WHERE id = $1', [targetId]);
    if (empCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found.' });
    }

    const currentEmp = empCheck.rows[0];

    const result = await db.query(
      `UPDATE employees 
       SET phone = $1, bank_account = $2
       WHERE id = $3
       RETURNING *`,
      [
        phone !== undefined ? phone : currentEmp.phone,
        bank_account !== undefined ? bank_account : currentEmp.bank_account,
        targetId
      ]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating employee profile (PATCH):', error);
    res.status(500).json({ error: 'Server error updating profile.' });
  }
});

module.exports = router;
