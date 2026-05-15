const jwt = require('jsonwebtoken');
const { getDb } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'taskflow_secret_key_change_in_production';

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const db = getDb();
    const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(decoded.userId);
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    
    req.user = user;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

function requireProjectRole(roles) {
  return (req, res, next) => {
    const db = getDb();
    const projectId = req.params.projectId || req.body.project_id;
    
    const member = db.prepare(
      'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?'
    ).get(projectId, req.user.id);

    if (!member) {
      return res.status(403).json({ error: 'Not a member of this project' });
    }

    if (roles && !roles.includes(member.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    req.projectRole = member.role;
    next();
  };
}

module.exports = { authenticateToken, requireProjectRole, JWT_SECRET };
