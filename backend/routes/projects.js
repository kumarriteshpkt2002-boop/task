const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { getDb } = require('../config/database');
const { authenticateToken, requireProjectRole } = require('../middleware/auth');

// Get all projects for user
router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const projects = db.prepare(`
      SELECT p.*, pm.role, u.name as creator_name,
        (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as member_count,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as task_count
      FROM projects p
      JOIN project_members pm ON p.id = pm.project_id
      JOIN users u ON p.created_by = u.id
      WHERE pm.user_id = ?
      ORDER BY p.created_at DESC
    `).all(req.user.id);
    res.json({ projects });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Create project
router.post('/', authenticateToken, [
  body('name').trim().notEmpty().withMessage('Project name required'),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { name, description } = req.body;
  try {
    const db = getDb();
    const result = db.prepare('INSERT INTO projects (name, description, created_by) VALUES (?, ?, ?)').run(name, description || null, req.user.id);
    db.prepare('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)').run(result.lastInsertRowid, req.user.id, 'admin');
    
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ message: 'Project created', project });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single project
router.get('/:projectId', authenticateToken, requireProjectRole(), (req, res) => {
  try {
    const db = getDb();
    const project = db.prepare(`
      SELECT p.*, u.name as creator_name
      FROM projects p JOIN users u ON p.created_by = u.id
      WHERE p.id = ?
    `).get(req.params.projectId);
    
    if (!project) return res.status(404).json({ error: 'Project not found' });
    
    const members = db.prepare(`
      SELECT u.id, u.name, u.email, pm.role, pm.joined_at
      FROM project_members pm JOIN users u ON pm.user_id = u.id
      WHERE pm.project_id = ?
    `).all(req.params.projectId);

    res.json({ project: { ...project, members, userRole: req.projectRole } });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Update project (admin only)
router.put('/:projectId', authenticateToken, requireProjectRole(['admin']), [
  body('name').trim().notEmpty(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { name, description } = req.body;
  try {
    const db = getDb();
    db.prepare('UPDATE projects SET name = ?, description = ? WHERE id = ?').run(name, description || null, req.params.projectId);
    res.json({ message: 'Project updated' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete project (admin only)
router.delete('/:projectId', authenticateToken, requireProjectRole(['admin']), (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.projectId);
    res.json({ message: 'Project deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Add member (admin only)
router.post('/:projectId/members', authenticateToken, requireProjectRole(['admin']), [
  body('email').isEmail().normalizeEmail(),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { email, role = 'member' } = req.body;
  try {
    const db = getDb();
    const user = db.prepare('SELECT id, name, email FROM users WHERE email = ?').get(email);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const existing = db.prepare('SELECT id FROM project_members WHERE project_id = ? AND user_id = ?').get(req.params.projectId, user.id);
    if (existing) return res.status(409).json({ error: 'User already a member' });

    db.prepare('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)').run(req.params.projectId, user.id, role);
    res.status(201).json({ message: 'Member added', user });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Remove member (admin only)
router.delete('/:projectId/members/:userId', authenticateToken, requireProjectRole(['admin']), (req, res) => {
  try {
    const db = getDb();
    if (parseInt(req.params.userId) === req.user.id) {
      return res.status(400).json({ error: 'Cannot remove yourself' });
    }
    db.prepare('DELETE FROM project_members WHERE project_id = ? AND user_id = ?').run(req.params.projectId, req.params.userId);
    res.json({ message: 'Member removed' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all users (for adding members)
router.get('/:projectId/available-users', authenticateToken, requireProjectRole(['admin']), (req, res) => {
  try {
    const db = getDb();
    const users = db.prepare(`
      SELECT id, name, email FROM users
      WHERE id NOT IN (SELECT user_id FROM project_members WHERE project_id = ?)
    `).all(req.params.projectId);
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
