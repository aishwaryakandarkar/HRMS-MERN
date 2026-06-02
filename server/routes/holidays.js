const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken, isAdmin } = require('../middleware/auth');

// @route   GET /api/holidays
// @desc    Get holiday list
// @access  Private
router.get('/', verifyToken, async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM holidays ORDER BY date ASC');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching holidays:', error);
    res.status(500).json({ error: 'Server error fetching holiday list.' });
  }
});

// @route   POST /api/holidays
// @desc    Add a holiday (Admin only)
// @access  Private/Admin
router.post('/', verifyToken, isAdmin, async (req, res) => {
  const { name, date, type } = req.body;

  if (!name || !date) {
    return res.status(400).json({ error: 'Holiday name and date are required.' });
  }

  try {
    const result = await db.query(
      `INSERT INTO holidays (name, date, type)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name, date, type || 'Public Holiday']
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error adding holiday:', error);
    res.status(500).json({ error: 'Server error adding holiday.' });
  }
});

// @route   DELETE /api/holidays/:id
// @desc    Delete a holiday (Admin only)
// @access  Private/Admin
router.delete('/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const checkExist = await db.query('SELECT * FROM holidays WHERE id = $1', [req.params.id]);
    if (checkExist.rows.length === 0) {
      return res.status(404).json({ error: 'Holiday not found.' });
    }

    await db.query('DELETE FROM holidays WHERE id = $1', [req.params.id]);
    res.json({ message: 'Holiday deleted successfully.' });
  } catch (error) {
    console.error('Error deleting holiday:', error);
    res.status(500).json({ error: 'Server error deleting holiday.' });
  }
});

module.exports = router;
