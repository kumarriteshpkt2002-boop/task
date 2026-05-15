import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { projectsAPI, tasksAPI } from '../api';
import { useAuth } from '../context/AuthContext';
import { format, isPast, parseISO } from 'date-fns';
import './ProjectDetail.css';

// ── Task Modal ──────────────────────────────────────────────────────────────
function TaskModal({ task, members, projectId, onClose, onSave, isAdmin }) {
  const editing = !!task;
  const [form, setForm] = useState(task ? {
    title: task.title, description: task.description || '', assigned_to: task.assigned_to || '',
    priority: task.priority, status: task.status, due_date: task.due_date || '',
  } : { title: '', description: '', assigned_to: '', priority: 'medium', status: 'todo', due_date: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, project_id: projectId, assigned_to: form.assigned_to || null, due_date: form.due_date || null };
      let res;
      if (editing) res = await tasksAPI.update(task.id, payload);
      else res = await tasksAPI.create(payload);
      onSave(res.data.task || { ...task, ...form });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.errors?.[0]?.msg || 'Failed to save task');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2>{editing ? 'Edit Task' : 'New Task'}</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="label">Title *</label>
            <input className="input-field" value={form.title} onChange={e => set('title', e.target.value)} placeholder="Task title" required />
          </div>
          <div className="form-group">
            <label className="label">Description</label>
            <textarea className="input-field" rows={3} value={form.description} onChange={e => set('description', e.target.value)} placeholder="Optional details..." />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="form-group">
              <label className="label">Priority</label>
              <select className="input-field" value={form.priority} onChange={e => set('priority', e.target.value)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div className="form-group">
              <label className="label">Status</label>
              <select className="input-field" value={form.status} onChange={e => set('status', e.target.value)}>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="form-group">
              <label className="label">Assign to</label>
              <select className="input-field" value={form.assigned_to} onChange={e => set('assigned_to', e.target.value)}>
                <option value="">Unassigned</option>
                {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="label">Due Date</label>
              <input className="input-field" type="date" value={form.due_date} onChange={e => set('due_date', e.target.value)} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving...' : 'Save Task'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Member Modal ────────────────────────────────────────────────────────────
function AddMemberModal({ projectId, onClose, onAdd }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await projectsAPI.addMember(projectId, { email, role });
      onAdd(res.data.user, role);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add member');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2>Add Member</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="label">Email address</label>
            <input className="input-field" type="email" placeholder="member@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="label">Role</label>
            <select className="input-field" value={role} onChange={e => setRole(e.target.value)}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Adding...' : 'Add Member'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Status quick-update (member) ────────────────────────────────────────────
function StatusSelect({ task, onUpdate }) {
  const [loading, setLoading] = useState(false);
  const handleChange = async e => {
    setLoading(true);
    try { await tasksAPI.update(task.id, { status: e.target.value }); onUpdate(task.id, e.target.value); }
    finally { setLoading(false); }
  };
  return (
    <select className={`status-select status-${task.status}`} value={task.status} onChange={handleChange} disabled={loading}>
      <option value="todo">To Do</option>
      <option value="in_progress">In Progress</option>
      <option value="done">Done</option>
    </select>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────
const COLS = ['todo', 'in_progress', 'done'];
const COL_LABELS = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' };

export default function ProjectDetail() {
  const { projectId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('board');
  const [taskModal, setTaskModal] = useState(null); // null | 'new' | task object
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [filterPriority, setFilterPriority] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('');

  const isAdmin = project?.userRole === 'admin';

  const fetchData = useCallback(async () => {
    try {
      const [projRes, taskRes] = await Promise.all([
        projectsAPI.get(projectId),
        tasksAPI.getByProject(projectId),
      ]);
      setProject(projRes.data.project);
      setTasks(taskRes.data.tasks);
    } catch { navigate('/projects'); }
    finally { setLoading(false); }
  }, [projectId, navigate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleTaskSave = useCallback((saved) => {
    setTasks(prev => {
      const idx = prev.findIndex(t => t.id === saved?.id);
      if (idx >= 0) { const n = [...prev]; n[idx] = { ...n[idx], ...saved }; return n; }
      return [saved, ...prev];
    });
    fetchData();
  }, [fetchData]);

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm('Delete this task?')) return;
    await tasksAPI.delete(taskId);
    setTasks(prev => prev.filter(t => t.id !== taskId));
  };

  const handleRemoveMember = async (memberId) => {
    if (!window.confirm('Remove this member?')) return;
    await projectsAPI.removeMember(projectId, memberId);
    setProject(p => ({ ...p, members: p.members.filter(m => m.id !== memberId) }));
  };

  const handleStatusUpdate = (taskId, newStatus) => {
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));
  };

  const handleDeleteProject = async () => {
    if (!window.confirm('Delete this project and all its tasks?')) return;
    await projectsAPI.delete(projectId);
    navigate('/projects');
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;
  if (!project) return null;

  const filteredTasks = tasks.filter(t => {
    if (filterPriority && t.priority !== filterPriority) return false;
    if (filterAssignee && String(t.assigned_to) !== filterAssignee) return false;
    return true;
  });

  const tasksByCol = COLS.reduce((acc, col) => {
    acc[col] = filteredTasks.filter(t => t.status === col);
    return acc;
  }, {});

  return (
    <div>
      {/* Header */}
      <div className="project-detail-header">
        <div className="project-detail-left">
          <Link to="/projects" className="back-link">← Projects</Link>
          <div className="project-detail-icon">{project.name[0]}</div>
          <div>
            <h1 className="project-detail-name">{project.name}</h1>
            {project.description && <p className="project-detail-desc">{project.description}</p>}
          </div>
        </div>
        <div className="project-detail-actions">
          {isAdmin && (
            <>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowMemberModal(true)}>+ Member</button>
              <button className="btn btn-primary btn-sm" onClick={() => setTaskModal('new')}>+ Task</button>
              <button className="btn btn-danger btn-sm" onClick={handleDeleteProject}>Delete</button>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        {['board', 'list', 'members'].map(tab => (
          <button key={tab} className={`tab ${activeTab === tab ? 'active' : ''}`} onClick={() => setActiveTab(tab)}>
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
            {tab !== 'members' && <span className="tab-count">{filteredTasks.length}</span>}
            {tab === 'members' && <span className="tab-count">{project.members?.length}</span>}
          </button>
        ))}
      </div>

      {/* Filters */}
      {activeTab !== 'members' && (
        <div className="filters">
          <select className="input-field filter-select" value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
            <option value="">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select className="input-field filter-select" value={filterAssignee} onChange={e => setFilterAssignee(e.target.value)}>
            <option value="">All assignees</option>
            {project.members?.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          {(filterPriority || filterAssignee) && (
            <button className="btn btn-ghost btn-sm" onClick={() => { setFilterPriority(''); setFilterAssignee(''); }}>Clear filters</button>
          )}
        </div>
      )}

      {/* Board View */}
      {activeTab === 'board' && (
        <div className="kanban-board">
          {COLS.map(col => (
            <div key={col} className="kanban-col">
              <div className="kanban-col-header">
                <span className="kanban-col-title">{COL_LABELS[col]}</span>
                <span className="kanban-col-count">{tasksByCol[col].length}</span>
              </div>
              <div className="kanban-tasks">
                {tasksByCol[col].map(task => (
                  <TaskCard key={task.id} task={task} isAdmin={isAdmin} userId={user.id}
                    onEdit={() => setTaskModal(task)}
                    onDelete={() => handleDeleteTask(task.id)}
                    onStatusUpdate={handleStatusUpdate} />
                ))}
                {tasksByCol[col].length === 0 && (
                  <div className="kanban-empty">No tasks</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* List View */}
      {activeTab === 'list' && (
        <div className="card">
          {filteredTasks.length === 0 ? (
            <div className="empty-state"><div className="icon">✓</div><h3>No tasks found</h3></div>
          ) : (
            <table className="task-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Status</th>
                  <th>Priority</th>
                  <th>Assignee</th>
                  <th>Due Date</th>
                  {isAdmin && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map(task => {
                  const overdue = task.due_date && isPast(parseISO(task.due_date)) && task.status !== 'done';
                  const canEdit = isAdmin || task.assigned_to === user.id;
                  return (
                    <tr key={task.id} className={overdue ? 'row-overdue' : ''}>
                      <td className="task-table-title">
                        <span>{task.title}</span>
                        {task.description && <span className="task-table-desc">{task.description}</span>}
                      </td>
                      <td>
                        {canEdit ? (
                          <StatusSelect task={task} onUpdate={handleStatusUpdate} />
                        ) : (
                          <span className={`badge badge-${task.status}`}>{COL_LABELS[task.status]}</span>
                        )}
                      </td>
                      <td><span className={`badge badge-${task.priority}`}>{task.priority}</span></td>
                      <td className="task-table-assignee">
                        {task.assigned_to_name ? (
                          <><div className="mini-avatar">{task.assigned_to_name[0]}</div>{task.assigned_to_name}</>
                        ) : <span style={{ color: 'var(--text3)' }}>—</span>}
                      </td>
                      <td className={`task-table-date ${overdue ? 'overdue' : ''}`}>
                        {task.due_date ? format(parseISO(task.due_date), 'MMM d, yyyy') : '—'}
                      </td>
                      {isAdmin && (
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button className="btn btn-ghost btn-sm" onClick={() => setTaskModal(task)}>Edit</button>
                            <button className="btn btn-danger btn-sm" onClick={() => handleDeleteTask(task.id)}>Delete</button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Members View */}
      {activeTab === 'members' && (
        <div className="card">
          <div className="members-list">
            {project.members?.map(m => (
              <div key={m.id} className="member-row">
                <div className="member-avatar">{m.name[0]}</div>
                <div className="member-info">
                  <span className="member-name">{m.name} {m.id === user.id && <span style={{ color: 'var(--text3)', fontSize: 12 }}>(you)</span>}</span>
                  <span className="member-email">{m.email}</span>
                </div>
                <span className={`badge badge-${m.role}`}>{m.role}</span>
                {isAdmin && m.id !== user.id && (
                  <button className="btn btn-danger btn-sm" onClick={() => handleRemoveMember(m.id)}>Remove</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      {(taskModal === 'new' || (taskModal && typeof taskModal === 'object')) && (
        <TaskModal
          task={taskModal === 'new' ? null : taskModal}
          members={project.members || []}
          projectId={Number(projectId)}
          isAdmin={isAdmin}
          onClose={() => setTaskModal(null)}
          onSave={handleTaskSave}
        />
      )}
      {showMemberModal && (
        <AddMemberModal
          projectId={projectId}
          onClose={() => setShowMemberModal(false)}
          onAdd={(u, role) => setProject(p => ({ ...p, members: [...(p.members || []), { ...u, role }] }))}
        />
      )}
    </div>
  );
}

function TaskCard({ task, isAdmin, userId, onEdit, onDelete, onStatusUpdate }) {
  const overdue = task.due_date && isPast(parseISO(task.due_date)) && task.status !== 'done';
  const canUpdate = isAdmin || task.assigned_to === userId;

  return (
    <div className={`task-card ${overdue ? 'task-card-overdue' : ''}`}>
      <div className="task-card-top">
        <span className={`badge badge-${task.priority}`}>{task.priority}</span>
        {isAdmin && (
          <div className="task-card-actions">
            <button className="icon-btn" onClick={onEdit} title="Edit">✎</button>
            <button className="icon-btn icon-btn-danger" onClick={onDelete} title="Delete">✕</button>
          </div>
        )}
      </div>
      <h4 className="task-card-title">{task.title}</h4>
      {task.description && <p className="task-card-desc">{task.description}</p>}
      <div className="task-card-bottom">
        {task.assigned_to_name ? (
          <div className="task-card-assignee">
            <div className="mini-avatar">{task.assigned_to_name[0]}</div>
            <span>{task.assigned_to_name}</span>
          </div>
        ) : <span style={{ fontSize: 12, color: 'var(--text3)' }}>Unassigned</span>}
        {task.due_date && (
          <span className={`task-card-date ${overdue ? 'overdue' : ''}`}>
            {format(parseISO(task.due_date), 'MMM d')}
          </span>
        )}
      </div>
      {canUpdate && (
        <StatusSelect task={task} onUpdate={onStatusUpdate} />
      )}
    </div>
  );
}
