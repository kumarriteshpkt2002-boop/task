const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

// Global dashboard - all user's tasks across projects
router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDb();

    const totalTasks = db.prepare(`
      SELECT COUNT(*) as count FROM tasks t
      JOIN project_members pm ON t.project_id = pm.project_id
      WHERE pm.user_id = ?
    `).get(req.user.id);

    const tasksByStatus = db.prepare(`
      SELECT t.status, COUNT(*) as count FROM tasks t
      JOIN project_members pm ON t.project_id = pm.project_id
      WHERE pm.user_id = ?
      GROUP BY t.status
    `).all(req.user.id);

    const overdueTasks = db.prepare(`
      SELECT COUNT(*) as count FROM tasks t
      JOIN project_members pm ON t.project_id = pm.project_id
      WHERE pm.user_id = ? AND t.due_date < DATE('now') AND t.status != 'done'
    `).get(req.user.id);

    const tasksByUser = db.prepare(`
      SELECT u.name, u.id, COUNT(t.id) as task_count,
        SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END) as done_count
      FROM users u
      JOIN tasks t ON t.assigned_to = u.id
      JOIN project_members pm ON t.project_id = pm.project_id
      WHERE pm.user_id = ?
      GROUP BY u.id
      ORDER BY task_count DESC LIMIT 10
    `).all(req.user.id);

    const myTasks = db.prepare(`
      SELECT t.*, p.name as project_name, u.name as assigned_to_name
      FROM tasks t
      JOIN projects p ON t.project_id = p.id
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.assigned_to = ?
      ORDER BY t.due_date ASC NULLS LAST, t.priority DESC
      LIMIT 10
    `).all(req.user.id);

    const recentProjects = db.prepare(`
      SELECT p.*, pm.role,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as task_count,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id AND status = 'done') as done_count
      FROM projects p JOIN project_members pm ON p.id = pm.project_id
      WHERE pm.user_id = ?
      ORDER BY p.created_at DESC LIMIT 5
    `).all(req.user.id);

    const overdueTasksList = db.prepare(`
      SELECT t.*, p.name as project_name, u.name as assigned_to_name
      FROM tasks t
      JOIN projects p ON t.project_id = p.id
      LEFT JOIN users u ON t.assigned_to = u.id
      JOIN project_members pm ON t.project_id = pm.project_id
      WHERE pm.user_id = ? AND t.due_date < DATE('now') AND t.status != 'done'
      ORDER BY t.due_date ASC LIMIT 5
    `).all(req.user.id);

    res.json({
      stats: {
        totalTasks: totalTasks.count,
        overdueTasks: overdueTasks.count,
        tasksByStatus,
        tasksByUser,
      },
      myTasks,
      recentProjects,
      overdueTasksList,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Project-specific dashboard
router.get('/project/:projectId', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(req.params.projectId, req.user.id);
    if (!member) return res.status(403).json({ error: 'Not a project member' });

    const tasksByStatus = db.prepare(`
      SELECT status, COUNT(*) as count FROM tasks WHERE project_id = ? GROUP BY status
    `).all(req.params.projectId);

    const tasksByUser = db.prepare(`
      SELECT u.name, u.id, COUNT(t.id) as task_count,
        SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END) as done_count
      FROM users u
      LEFT JOIN tasks t ON t.assigned_to = u.id AND t.project_id = ?
      JOIN project_members pm ON pm.user_id = u.id AND pm.project_id = ?
      GROUP BY u.id
    `).all(req.params.projectId, req.params.projectId);

    const tasksByPriority = db.prepare(`
      SELECT priority, COUNT(*) as count FROM tasks WHERE project_id = ? GROUP BY priority
    `).all(req.params.projectId);

    const overdue = db.prepare(`
      SELECT COUNT(*) as count FROM tasks 
      WHERE project_id = ? AND due_date < DATE('now') AND status != 'done'
    `).get(req.params.projectId);

    res.json({ tasksByStatus, tasksByUser, tasksByPriority, overdueTasks: overdue.count });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
