const db = require('../db');

/**
 * Log an action to the audit trail
 * @param {Object} req - Express request object
 * @param {string} action - Action performed (e.g. 'LEAVE_APPROVED')
 * @param {string} targetType - Target resource type (e.g. 'leave')
 * @param {number} targetId - ID of the target resource
 * @param {Object} details - Additional JSON details
 */
const logAudit = async (req, action, targetType = null, targetId = null, details = null) => {
  try {
    const userId = req.user ? req.user.id : null;
    const userEmail = req.user ? req.user.email : null;
    const ipAddress = req.ip || req.connection.remoteAddress;
    
    await db.query(
      `INSERT INTO audit_logs (user_id, user_email, action, target_type, target_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [userId, userEmail, action, targetType, targetId, details ? JSON.stringify(details) : null, ipAddress]
    );
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
};

module.exports = { logAudit };
