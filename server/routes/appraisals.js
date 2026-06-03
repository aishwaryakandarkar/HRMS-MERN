const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');
const Joi = require('joi');
const validate = require('../middleware/validate');

// ========================
// EMPLOYEE ROUTES
// ========================

// @route   GET /api/appraisals/my
// @desc    Get all appraisals for the logged in employee
router.get('/my', verifyToken, async (req, res) => {
  if (req.user.role !== 'employee' || !req.user.employeeId) {
    return res.status(403).json({ error: 'Employee profile required' });
  }

  try {
    const result = await db.query(
      `SELECT a.*, c.title as cycle_title, c.year, c.status as cycle_status
       FROM appraisals a
       JOIN appraisal_cycles c ON a.cycle_id = c.id
       WHERE a.employee_id = $1
       ORDER BY c.year DESC`,
      [req.user.employeeId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   GET /api/appraisals/open-cycles
// @desc    Get open cycles employee has not completed self-assessment for
router.get('/open-cycles', verifyToken, async (req, res) => {
  if (req.user.role !== 'employee' || !req.user.employeeId) {
    return res.status(403).json({ error: 'Employee profile required' });
  }

  try {
    const result = await db.query(
      `SELECT c.* 
       FROM appraisal_cycles c
       WHERE c.status = 'open'
       AND c.id NOT IN (
         SELECT cycle_id FROM appraisals WHERE employee_id = $1
       )
       ORDER BY c.start_date ASC`,
      [req.user.employeeId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   POST /api/appraisals/cycles/:cycleId/self-assess
// @desc    Submit self-assessment for a cycle
const selfAssessSchema = Joi.object({
  self_rating: Joi.number().min(1).max(5).required(),
  self_comments: Joi.string().required(),
  kpis: Joi.object({
    Attendance: Joi.number().min(1).max(5).required(),
    'Task Completion': Joi.number().min(1).max(5).required(),
    Communication: Joi.number().min(1).max(5).required(),
    Teamwork: Joi.number().min(1).max(5).required(),
    'Technical Skills': Joi.number().min(1).max(5).required(),
  }).required()
});

router.post('/cycles/:cycleId/self-assess', verifyToken, validate(selfAssessSchema), async (req, res) => {
  if (req.user.role !== 'employee' || !req.user.employeeId) {
    return res.status(403).json({ error: 'Employee profile required' });
  }

  const { cycleId } = req.params;
  const { self_rating, self_comments, kpis } = req.body;
  const employeeId = req.user.employeeId;

  try {
    // Check if cycle is open
    const cycleRes = await db.query('SELECT * FROM appraisal_cycles WHERE id = $1', [cycleId]);
    if (cycleRes.rows.length === 0 || cycleRes.rows[0].status !== 'open') {
      return res.status(400).json({ error: 'Cycle not found or is closed' });
    }

    // Insert or update appraisal
    const appRes = await db.query(
      `INSERT INTO appraisals (cycle_id, employee_id, self_rating, self_comments, self_submitted_at, status)
       VALUES ($1, $2, $3, $4, NOW(), 'pending_manager')
       ON CONFLICT (cycle_id, employee_id)
       DO UPDATE SET self_rating = $3, self_comments = $4, self_submitted_at = NOW(), status = 'pending_manager'
       RETURNING id`,
      [cycleId, employeeId, self_rating, self_comments]
    );

    const appraisalId = appRes.rows[0].id;

    // Upsert KPIs
    for (const [kpi_name, score] of Object.entries(kpis)) {
      const existing = await db.query('SELECT id FROM kpi_scores WHERE appraisal_id = $1 AND kpi_name = $2', [appraisalId, kpi_name]);
      if (existing.rows.length > 0) {
        await db.query('UPDATE kpi_scores SET self_score = $1 WHERE id = $2', [score, existing.rows[0].id]);
      } else {
        await db.query('INSERT INTO kpi_scores (appraisal_id, kpi_name, self_score) VALUES ($1, $2, $3)', [appraisalId, kpi_name, score]);
      }
    }

    res.json({ message: 'Self assessment submitted successfully', id: appraisalId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});


// ========================
// ADMIN ROUTES
// ========================

// @route   POST /api/appraisals/cycles
// @desc    Create new appraisal cycle
const createCycleSchema = Joi.object({
  title: Joi.string().required(),
  year: Joi.number().required(),
  start_date: Joi.date().iso().required(),
  end_date: Joi.date().iso().min(Joi.ref('start_date')).required()
});

router.post('/cycles', verifyToken, isAdmin, validate(createCycleSchema), async (req, res) => {
  const { title, year, start_date, end_date } = req.body;
  try {
    const result = await db.query(
      'INSERT INTO appraisal_cycles (title, year, start_date, end_date) VALUES ($1, $2, $3, $4) RETURNING *',
      [title, year, start_date, end_date]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   GET /api/appraisals/cycles
// @desc    List all appraisal cycles
router.get('/cycles', verifyToken, async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM appraisal_cycles ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   PATCH /api/appraisals/cycles/:id/close
// @desc    Close an appraisal cycle
router.patch('/cycles/:id/close', verifyToken, isAdmin, async (req, res) => {
  try {
    const result = await db.query(
      "UPDATE appraisal_cycles SET status = 'closed' WHERE id = $1 RETURNING *",
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Cycle not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   GET /api/appraisals/cycles/:cycleId/appraisals
// @desc    List all appraisals for a cycle
router.get('/cycles/:cycleId/appraisals', verifyToken, isAdmin, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT a.*, e.first_name, e.last_name, e.department
       FROM appraisals a
       JOIN employees e ON a.employee_id = e.id
       WHERE a.cycle_id = $1`,
      [req.params.cycleId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// @route   PATCH /api/appraisals/:id/manager-review
// @desc    Submit manager review
const managerReviewSchema = Joi.object({
  manager_rating: Joi.number().min(1).max(5).required(),
  manager_comments: Joi.string().required(),
  recommended_increment_pct: Joi.number().min(0).max(100).required(),
  kpis: Joi.object({
    Attendance: Joi.number().min(1).max(5).required(),
    'Task Completion': Joi.number().min(1).max(5).required(),
    Communication: Joi.number().min(1).max(5).required(),
    Teamwork: Joi.number().min(1).max(5).required(),
    'Technical Skills': Joi.number().min(1).max(5).required(),
  }).required()
});

router.patch('/:id/manager-review', verifyToken, isAdmin, validate(managerReviewSchema), async (req, res) => {
  const { manager_rating, manager_comments, recommended_increment_pct, kpis } = req.body;
  const appraisalId = req.params.id;

  try {
    // Update appraisal
    const appRes = await db.query(
      `UPDATE appraisals 
       SET manager_rating = $1, manager_comments = $2, recommended_increment_pct = $3, manager_reviewed_at = NOW(), status = 'completed'
       WHERE id = $4 RETURNING *`,
      [manager_rating, manager_comments, recommended_increment_pct, appraisalId]
    );

    if (appRes.rows.length === 0) {
      return res.status(404).json({ error: 'Appraisal not found' });
    }

    const appraisal = appRes.rows[0];

    // Upsert KPI manager scores
    for (const [kpi_name, score] of Object.entries(kpis)) {
      const existing = await db.query('SELECT id FROM kpi_scores WHERE appraisal_id = $1 AND kpi_name = $2', [appraisalId, kpi_name]);
      if (existing.rows.length > 0) {
        await db.query('UPDATE kpi_scores SET manager_score = $1 WHERE id = $2', [score, existing.rows[0].id]);
      } else {
        await db.query('INSERT INTO kpi_scores (appraisal_id, kpi_name, manager_score) VALUES ($1, $2, $3)', [appraisalId, kpi_name, score]);
      }
    }

    // Get employee details and cycle info for notifications
    const empRes = await db.query('SELECT e.first_name, e.last_name, e.salary, u.id as user_id FROM employees e JOIN users u ON e.user_id = u.id WHERE e.id = $1', [appraisal.employee_id]);
    const cycleRes = await db.query('SELECT title FROM appraisal_cycles WHERE id = $1', [appraisal.cycle_id]);
    
    if (empRes.rows.length > 0) {
      const emp = empRes.rows[0];
      const cycleTitle = cycleRes.rows[0].title;
      
      // Notify employee
      if (emp.user_id) {
        await db.query(
          `INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, $3, $4)`,
          [emp.user_id, 'Appraisal Reviewed', `Your appraisal for ${cycleTitle} has been reviewed. Rating: ${manager_rating}/5`, 'general']
        );
      }

      // Notify admins if increment is recommended
      if (recommended_increment_pct > 0) {
        const newSalary = parseFloat(emp.salary) * (1 + recommended_increment_pct / 100);
        
        const adminRes = await db.query("SELECT id FROM users WHERE role = 'admin'");
        for (const admin of adminRes.rows) {
          await db.query(
            `INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, $3, $4)`,
            [
              admin.id, 
              'Increment Recommendation', 
              `${emp.first_name} ${emp.last_name} rated ${manager_rating}/5. Recommended increment: ${recommended_increment_pct}%. Suggested new salary: ₹${newSalary.toFixed(2)}. Review in Employees page.`, 
              'general'
            ]
          );
        }
      }
    }

    res.json({ message: 'Manager review completed successfully', appraisal });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ========================
// SHARED ROUTES (must be last — /:id is a catch-all)
// ========================

// @route   GET /api/appraisals/:id
// @desc    Get single appraisal detail with KPIs
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const appraisalRes = await db.query(
      `SELECT a.*, c.title as cycle_title, c.year, e.first_name, e.last_name, e.department, e.designation
       FROM appraisals a
       JOIN appraisal_cycles c ON a.cycle_id = c.id
       JOIN employees e ON a.employee_id = e.id
       WHERE a.id = $1`,
      [req.params.id]
    );

    if (appraisalRes.rows.length === 0) {
      return res.status(404).json({ error: 'Appraisal not found' });
    }

    const appraisal = appraisalRes.rows[0];

    if (req.user.role !== 'admin' && req.user.employeeId !== appraisal.employee_id) {
      return res.status(403).json({ error: 'Forbidden. You can only view your own appraisal.' });
    }

    const kpisRes = await db.query('SELECT * FROM kpi_scores WHERE appraisal_id = $1', [req.params.id]);

    res.json({
      ...appraisal,
      kpis: kpisRes.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
