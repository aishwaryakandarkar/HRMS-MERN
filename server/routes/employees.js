const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');
const bcrypt = require('bcryptjs');

// @route   GET /api/employees
// @desc    Get all employees
// @access  Private
router.get('/', verifyToken, async (req, res) => {
  try {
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
  try {
    const result = await db.query('SELECT * FROM employees WHERE id = $1', [req.params.id]);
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
router.post('/', verifyToken, isAdmin, async (req, res) => {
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
    password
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
      (user_id, employee_code, first_name, last_name, email, phone, department, designation, joining_date, salary, pan, aadhar, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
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
        status || 'Active'
      ]
    );

    res.status(201).json(result.rows[0]);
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
    status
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
          designation = $6, joining_date = $7, salary = $8, pan = $9, aadhar = $10, status = $11
      WHERE id = $12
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
        req.params.id
      ]
    );

    // If email is updated and user_id exists, optionally update email in users table
    if (email && currentEmp.user_id && email !== currentEmp.email) {
      await db.query('UPDATE users SET email = $1 WHERE id = $2', [email, currentEmp.user_id]);
    }

    res.json(result.rows[0]);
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
      await db.query('DELETE JOIN users WHERE id = $1', [emp.user_id]).catch(() => {}); // catch any issue, cascade handles it if needed
      await db.query('DELETE FROM users WHERE id = $1', [emp.user_id]);
    }

    // Delete employee
    await db.query('DELETE FROM employees WHERE id = $1', [req.params.id]);

    res.json({ message: 'Employee profile deleted successfully.' });
  } catch (error) {
    console.error('Error deleting employee:', error);
    res.status(500).json({ error: 'Server error deleting employee.' });
  }
});

module.exports = router;
