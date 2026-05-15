const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { getDb } = require('../config/database');
const { authenticateToken, requireProjectRole } = require('../middleware/auth');

// Get tasks for a project
router.get('/project/:projectId', authenticateToken, requireProjectRole(), (req, res) => {
  try {
    const db = getDb();
    const tasks = db.prepare(`
      SELECT t.*, 
        u.name as assigned_to_name, u.email as assigned_to_email,
        c.name as created_by_name
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      JOIN users c ON t.created_by = c.id
      WHERE t.project_id = ?
      ORDER BY t.created_at DESC
    `).all(req.params.projectId);
    res.json({ tasks });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Create task (admin only)
router.post('/', authenticateToken, [
  body('title').trim().notEmpty().withMessage('Title required'),
  body('project_id').isInt().withMessage('Project ID required'),
  body('priority').optional().isIn(['low', 'medium', 'high']),
  body('status').optional().isIn(['todo', 'in_progress', 'done']),
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { title, description, project_id, assigned_to, priority, status, due_date } = req.body;

  try {
    const db = getDb();
    const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(project_id, req.user.id);
    if (!member) return res.status(403).json({ error: 'Not a project member' });
    if (member.role !== 'admin') return res.status(403).json({ error: 'Only admins can create tasks' });

    const result = db.prepare(`
      INSERT INTO tasks (title, description, project_id, assigned_to, created_by, priority, status, due_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(title, description || null, project_id, assigned_to || null, req.user.id, priority || 'medium', status || 'todo', due_date || null);

    const task = db.prepare(`
      SELECT t.*, u.name as assigned_to_name, c.name as created_by_name
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      JOIN users c ON t.created_by = c.id
      WHERE t.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ message: 'Task created', task });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Update task
router.put('/:taskId', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.taskId);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(task.project_id, req.user.id);
    if (!member) return res.status(403).json({ error: 'Not a project member' });

    // Members can only update status of their own tasks
    if (member.role === 'member') {
      if (task.assigned_to !== req.user.id) return res.status(403).json({ error: 'Can only update your own tasks' });
      const { status } = req.body;
      if (!status || !['todo', 'in_progress', 'done'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
      db.prepare('UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, req.params.taskId);
      return res.json({ message: 'Task status updated' });
    }

    // Admin can update everything
    const { title, description, assigned_to, priority, status, due_date } = req.body;
    db.prepare(`
      UPDATE tasks SET title = ?, description = ?, assigned_to = ?, priority = ?, status = ?, due_date = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      title || task.title,
      description !== undefined ? description : task.description,
      assigned_to !== undefined ? assigned_to : task.assigned_to,
      priority || task.priority,
      status || task.status,
      due_date !== undefined ? due_date : task.due_date,
      req.params.taskId
    );

    res.json({ message: 'Task updated' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete task (admin only)
router.delete('/:taskId', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.taskId);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(task.project_id, req.user.id);
    if (!member || member.role !== 'admin') return res.status(403).json({ error: 'Only admins can delete tasks' });

    db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.taskId);
    res.json({ message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single task
router.get('/:taskId', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const task = db.prepare(`
      SELECT t.*, u.name as assigned_to_name, u.email as assigned_to_email, c.name as created_by_name
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      JOIN users c ON t.created_by = c.id
      WHERE t.id = ?
    `).get(req.params.taskId);
    
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(task.project_id, req.user.id);
    if (!member) return res.status(403).json({ error: 'Not a project member' });

    res.json({ task });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
