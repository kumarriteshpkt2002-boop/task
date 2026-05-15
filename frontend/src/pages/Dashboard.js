import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI } from '../api';
import { useAuth } from '../context/AuthContext';
import { format, isPast, parseISO } from 'date-fns';
import './Dashboard.css';

function StatCard({ label, value, sub, color }) {
  return (
    <div className="stat-card" style={{ '--accent-color': color }}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

function StatusBar({ tasksByStatus }) {
  const statuses = [
    { key: 'todo', label: 'To Do', color: '#64748b' },
    { key: 'in_progress', label: 'In Progress', color: '#f59e0b' },
    { key: 'done', label: 'Done', color: '#10b981' },
  ];
  const map = Object.fromEntries((tasksByStatus || []).map(t => [t.status, t.count]));
  const total = statuses.reduce((s, st) => s + (map[st.key] || 0), 0);

  return (
    <div className="status-bar-wrap">
      <div className="status-bar">
        {statuses.map(st => {
          const count = map[st.key] || 0;
          const pct = total ? (count / total) * 100 : 0;
          return pct > 0 ? (
            <div key={st.key} className="status-bar-seg" style={{ width: `${pct}%`, background: st.color }} title={`${st.label}: ${count}`} />
          ) : null;
        })}
      </div>
      <div className="status-legend">
        {statuses.map(st => (
          <div key={st.key} className="legend-item">
            <span className="legend-dot" style={{ background: st.color }} />
            <span>{st.label}</span>
            <strong>{map[st.key] || 0}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardAPI.get().then(r => setData(r.data)).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  const { stats, myTasks, recentProjects, overdueTasksList } = data || {};
  const todoCount = stats?.tasksByStatus?.find(s => s.status === 'todo')?.count || 0;
  const inProgressCount = stats?.tasksByStatus?.find(s => s.status === 'in_progress')?.count || 0;
  const doneCount = stats?.tasksByStatus?.find(s => s.status === 'done')?.count || 0;

  return (
    <div>
      <div className="page-header">
        <h1>Good {getGreeting()}, {user?.name?.split(' ')[0]} 👋</h1>
        <p>Here's what's happening across your projects</p>
      </div>

      <div className="grid-4" style={{ marginBottom: 28 }}>
        <StatCard label="Total Tasks" value={stats?.totalTasks || 0} color="var(--accent)" />
        <StatCard label="To Do" value={todoCount} color="#64748b" />
        <StatCard label="In Progress" value={inProgressCount} color="var(--warn)" />
        <StatCard label="Overdue" value={stats?.overdueTasks || 0} color="var(--danger)" />
      </div>

      <div className="dashboard-grid">
        <div className="dash-left">
          {/* Task status breakdown */}
          <div className="card" style={{ marginBottom: 24 }}>
            <h3 className="section-title">Task Progress</h3>
            <StatusBar tasksByStatus={stats?.tasksByStatus} />
          </div>

          {/* My tasks */}
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="section-header">
              <h3 className="section-title">My Tasks</h3>
            </div>
            {myTasks?.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px' }}>
                <div className="icon">✓</div>
                <p>No tasks assigned to you</p>
              </div>
            ) : (
              <div className="task-list">
                {myTasks?.map(task => (
                  <TaskRow key={task.id} task={task} />
                ))}
              </div>
            )}
          </div>

          {/* Overdue tasks */}
          {overdueTasksList?.length > 0 && (
            <div className="card overdue-card">
              <h3 className="section-title" style={{ color: 'var(--danger)' }}>⚠ Overdue Tasks</h3>
              <div className="task-list">
                {overdueTasksList.map(task => (
                  <TaskRow key={task.id} task={task} overdue />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="dash-right">
          {/* Recent projects */}
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="section-header">
              <h3 className="section-title">Recent Projects</h3>
              <Link to="/projects" className="btn btn-ghost btn-sm">View all</Link>
            </div>
            {recentProjects?.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px' }}>
                <p>No projects yet</p>
                <Link to="/projects" className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>Create project</Link>
              </div>
            ) : (
              <div className="project-list">
                {recentProjects?.map(p => (
                  <Link key={p.id} to={`/projects/${p.id}`} className="project-row">
                    <div className="project-row-icon">{p.name[0]}</div>
                    <div className="project-row-info">
                      <span className="project-row-name">{p.name}</span>
                      <span className="project-row-meta">{p.task_count} tasks · {p.done_count} done</span>
                    </div>
                    <span className={`badge badge-${p.role}`}>{p.role}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Tasks per user */}
          {stats?.tasksByUser?.length > 0 && (
            <div className="card">
              <h3 className="section-title">Team Workload</h3>
              <div className="workload-list">
                {stats.tasksByUser.map(u => (
                  <div key={u.id} className="workload-row">
                    <div className="workload-user">
                      <div className="user-avatar" style={{ width: 28, height: 28, fontSize: 11 }}>{u.name[0]}</div>
                      <span>{u.name}</span>
                    </div>
                    <div className="workload-bar-wrap">
                      <div className="workload-bar">
                        <div className="workload-fill" style={{ width: `${u.task_count > 0 ? (u.done_count / u.task_count) * 100 : 0}%` }} />
                      </div>
                      <span className="workload-count">{u.task_count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TaskRow({ task, overdue }) {
  const isOverdue = overdue || (task.due_date && isPast(parseISO(task.due_date)) && task.status !== 'done');
  return (
    <div className={`task-row ${isOverdue ? 'task-overdue' : ''}`}>
      <span className={`badge badge-${task.status}`}>{statusLabel(task.status)}</span>
      <div className="task-row-info">
        <span className="task-row-title">{task.title}</span>
        {task.project_name && <span className="task-row-project">{task.project_name}</span>}
      </div>
      <div className="task-row-right">
        <span className={`badge badge-${task.priority}`}>{task.priority}</span>
        {task.due_date && (
          <span className={`task-due ${isOverdue ? 'overdue' : ''}`}>
            {format(parseISO(task.due_date), 'MMM d')}
          </span>
        )}
      </div>
    </div>
  );
}

function statusLabel(s) {
  return { todo: 'To Do', in_progress: 'In Progress', done: 'Done' }[s] || s;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}
