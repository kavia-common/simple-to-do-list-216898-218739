import React, { useEffect, useMemo, useState } from 'react';
import './App.css';

const API_BASE = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8000';

async function apiRequest(path, options) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options && options.headers ? options.headers : {}),
    },
    ...options,
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = data && data.detail ? data.detail : 'Request failed';
    throw new Error(detail);
  }
  return data;
}

// PUBLIC_INTERFACE
function App() {
  const [tasks, setTasks] = useState([]);
  const [newTitle, setNewTitle] = useState('');
  const [filter, setFilter] = useState('all'); // all | active | completed
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');

  const filteredTasks = useMemo(() => {
    if (filter === 'active') return tasks.filter(t => !t.completed);
    if (filter === 'completed') return tasks.filter(t => t.completed);
    return tasks;
  }, [tasks, filter]);

  async function loadTasks() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/tasks', { method: 'GET' });
      setTasks(data.items || []);
    } catch (e) {
      setError(e.message || 'Could not load tasks.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addTask(e) {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;

    setLoading(true);
    setError('');
    try {
      const created = await apiRequest('/tasks', {
        method: 'POST',
        body: JSON.stringify({ title }),
      });
      setTasks(prev => [created, ...prev]);
      setNewTitle('');
    } catch (e2) {
      setError(e2.message || 'Could not add task.');
    } finally {
      setLoading(false);
    }
  }

  async function toggleCompleted(task) {
    setError('');
    // optimistic update
    setTasks(prev =>
      prev.map(t => (t.id === task.id ? { ...t, completed: !t.completed } : t))
    );
    try {
      const updated = await apiRequest(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !task.completed }),
      });
      setTasks(prev => prev.map(t => (t.id === task.id ? updated : t)));
    } catch (e) {
      // revert on failure
      setTasks(prev => prev.map(t => (t.id === task.id ? task : t)));
      setError(e.message || 'Could not update task.');
    }
  }

  function startEdit(task) {
    setEditingId(task.id);
    setEditingTitle(task.title);
    setError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingTitle('');
  }

  async function saveEdit(taskId) {
    const title = editingTitle.trim();
    if (!title) {
      setError('Title cannot be empty.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const updated = await apiRequest(`/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      });
      setTasks(prev => prev.map(t => (t.id === taskId ? updated : t)));
      cancelEdit();
    } catch (e) {
      setError(e.message || 'Could not save changes.');
    } finally {
      setLoading(false);
    }
  }

  async function deleteTask(task) {
    setLoading(true);
    setError('');
    // optimistic remove
    setTasks(prev => prev.filter(t => t.id !== task.id));
    try {
      await apiRequest(`/tasks/${task.id}`, { method: 'DELETE' });
    } catch (e) {
      setTasks(prev => [task, ...prev].sort((a, b) => b.id - a.id));
      setError(e.message || 'Could not delete task.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="App">
      <main className="Shell">
        <header className="Header">
          <div className="Header-badge" aria-hidden="true">
            8-BIT
          </div>
          <div>
            <h1 className="Header-title">RETRO TODO</h1>
            <p className="Header-subtitle">
              Add, edit, delete, and complete tasks (saved to SQLite).
            </p>
          </div>
          <div className="Header-status" role="status" aria-live="polite">
            <span className="Dot" data-on={loading ? 'on' : 'off'} />
            {loading ? 'SYNCING…' : 'READY'}
          </div>
        </header>

        <section className="Panel" aria-label="Add task">
          <form className="AddForm" onSubmit={addTask}>
            <label className="Label" htmlFor="new-task">
              NEW TASK
            </label>
            <div className="AddRow">
              <input
                id="new-task"
                className="Input"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                placeholder="Type something rad…"
                maxLength={200}
                autoComplete="off"
              />
              <button className="Button Button--primary" type="submit" disabled={loading}>
                ADD
              </button>
            </div>
          </form>

          <div className="Filters" role="tablist" aria-label="Filters">
            <button
              className={`Chip ${filter === 'all' ? 'is-active' : ''}`}
              onClick={() => setFilter('all')}
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
            >
              ALL
            </button>
            <button
              className={`Chip ${filter === 'active' ? 'is-active' : ''}`}
              onClick={() => setFilter('active')}
              type="button"
              role="tab"
              aria-selected={filter === 'active'}
            >
              ACTIVE
            </button>
            <button
              className={`Chip ${filter === 'completed' ? 'is-active' : ''}`}
              onClick={() => setFilter('completed')}
              type="button"
              role="tab"
              aria-selected={filter === 'completed'}
            >
              DONE
            </button>
            <button className="Chip Chip--ghost" onClick={loadTasks} type="button" disabled={loading}>
              REFRESH
            </button>
          </div>

          {error ? <div className="Alert">ERROR: {error}</div> : null}
        </section>

        <section className="Panel" aria-label="Tasks list">
          <div className="ListHeader">
            <div className="ListHeader-left">
              <span className="Kicker">TASKS</span>
              <span className="Count">{filteredTasks.length}</span>
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="Empty">
              <p className="Empty-title">NO QUESTS YET.</p>
              <p className="Empty-subtitle">Add your first task above.</p>
            </div>
          ) : (
            <ul className="List">
              {filteredTasks.map(task => (
                <li key={task.id} className={`Item ${task.completed ? 'is-complete' : ''}`}>
                  <button
                    className="Check"
                    type="button"
                    onClick={() => toggleCompleted(task)}
                    aria-label={task.completed ? 'Mark as not completed' : 'Mark as completed'}
                    title={task.completed ? 'Uncomplete' : 'Complete'}
                  >
                    {task.completed ? '✓' : ''}
                  </button>

                  <div className="Item-main">
                    {editingId === task.id ? (
                      <div className="EditRow">
                        <input
                          className="Input Input--small"
                          value={editingTitle}
                          onChange={e => setEditingTitle(e.target.value)}
                          maxLength={200}
                          autoComplete="off"
                        />
                        <button
                          className="Button Button--ok"
                          type="button"
                          onClick={() => saveEdit(task.id)}
                          disabled={loading}
                        >
                          SAVE
                        </button>
                        <button className="Button" type="button" onClick={cancelEdit} disabled={loading}>
                          CANCEL
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="Title" title={task.title}>
                          {task.title}
                        </div>
                        <div className="Meta">
                          <span className="Tag">{task.completed ? 'DONE' : 'ACTIVE'}</span>
                        </div>
                      </>
                    )}
                  </div>

                  {editingId !== task.id ? (
                    <div className="Item-actions">
                      <button className="Button" type="button" onClick={() => startEdit(task)} disabled={loading}>
                        EDIT
                      </button>
                      <button
                        className="Button Button--danger"
                        type="button"
                        onClick={() => deleteTask(task)}
                        disabled={loading}
                      >
                        DEL
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer className="Footer">
          <div className="Footer-left">
            API: <code className="Code">{API_BASE}</code>
          </div>
          <div className="Footer-right">
            Tip: set <code className="Code">REACT_APP_API_BASE_URL</code> to point to your backend.
          </div>
        </footer>
      </main>
    </div>
  );
}

export default App;
