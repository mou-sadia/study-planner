'use client';

import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, FormEvent, ReactNode } from 'react';

type User = { id: number; name: string; email: string };
type Subject = {
  id: number;
  name: string;
  courseCode: string;
  examDate: string | null;
  priority: string;
};
type Task = {
  id: number;
  title: string;
  description: string | null;
  deadline: string | null;
  priority: string;
  status: 'pending' | 'in_progress' | 'completed';
  subject: Subject;
};
type View = 'Overview' | 'Subjects' | 'Schedule' | 'Progress';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:7001';
const views: View[] = ['Overview', 'Subjects', 'Schedule', 'Progress'];

async function api<T>(path: string, token: string, options: RequestInit = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const message = Array.isArray(result?.message)
      ? result.message.join(', ')
      : result?.message;
    throw new Error(message || 'Something went wrong. Please try again.');
  }
  return result as T;
}

function dateLabel(value: string | null) {
  if (!value) return 'No date set';
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString(
    undefined,
    { month: 'short', day: 'numeric' },
  );
}

function todayKey() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

function decodeApplicationServerKey(value: string): ArrayBuffer {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const normalized = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const binary = window.atob(normalized);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return bytes.buffer;
}

export default function StudyPlanner() {
  const [token, setToken] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [view, setView] = useState<View>('Overview');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authError, setAuthError] = useState('');
  const [pageError, setPageError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dateText, setDateText] = useState('');
  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [reminderMessage, setReminderMessage] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [themeReady, setThemeReady] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setDateText(
        new Date().toLocaleDateString(undefined, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        }),
      );
      const savedToken = window.localStorage.getItem('study-planner-token');
      setTheme(
        window.localStorage.getItem('study-planner-theme') === 'dark'
          ? 'dark'
          : 'light',
      );
      setThemeReady(true);
      if (savedToken) setToken(savedToken);
      else setLoading(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!themeReady) return;
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('study-planner-theme', theme);
  }, [theme, themeReady]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const loadWorkspace = async () => {
      const registration =
        'serviceWorker' in navigator
          ? await navigator.serviceWorker.getRegistration('/')
          : undefined;
      const subscription = await registration?.pushManager.getSubscription();
      const statusPath = subscription
        ? `/notifications/status?endpoint=${encodeURIComponent(subscription.endpoint)}`
        : '/notifications/status';
      return Promise.all([
        api<User>('/users', token),
        api<Subject[]>('/subjects', token),
        api<Task[]>('/tasks', token),
        api<{ enabled: boolean }>(statusPath, token),
      ]);
    };
    loadWorkspace()
      .then(([currentUser, subjectRows, taskRows, pushStatus]) => {
        if (!active) return;
        setUser(currentUser);
        setSubjects(subjectRows);
        setTasks(taskRows);
        setPushEnabled(pushStatus.enabled);
        setPageError('');
      })
      .catch((error: Error) => {
        if (!active) return;
        setPageError(error.message);
        if (/token|unauthorized|expired/i.test(error.message)) signOut();
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [token]);

  const completedCount = tasks.filter((task) => task.status === 'completed').length;
  const progress = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;
  const dueToday = tasks.filter(
    (task) => task.deadline?.slice(0, 10) === todayKey() && task.status !== 'completed',
  );
  const upcomingExams = useMemo(
    () =>
      subjects
        .filter((subject) => subject.examDate)
        .sort((a, b) => (a.examDate ?? '').localeCompare(b.examDate ?? ''))
        .slice(0, 3),
    [subjects],
  );
  const focusSuggestion = useMemo(() => {
    const nextTask = tasks
      .filter((task) => task.status !== 'completed')
      .sort((a, b) => {
        const deadlineOrder = (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999');
        if (deadlineOrder) return deadlineOrder;
        return priorityWeight(b.priority) - priorityWeight(a.priority);
      })[0];
    if (!nextTask) return 'Add a task and we’ll help you choose what to focus on next.';
    return `Start with “${nextTask.title}” for ${nextTask.subject?.name ?? 'your studies'}. It has the nearest deadline among your unfinished tasks.`;
  }, [tasks]);

  function signOut() {
    window.localStorage.removeItem('study-planner-token');
    setToken('');
    setUser(null);
    setSubjects([]);
    setTasks([]);
    setLoading(false);
  }

  function toggleTheme() {
    setTheme((current) => (current === 'light' ? 'dark' : 'light'));
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setAuthError('');
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      if (authMode === 'register') {
        await fetch(`${API_URL}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).then(async (response) => {
          const result = await response.json().catch(() => null);
          if (!response.ok) throw new Error(result?.message || 'Could not create account.');
        });
        setAuthMode('login');
        setAuthError('Account created. Sign in with your email and password.');
      } else {
        const response = await fetch(`${API_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.message || 'Could not sign in.');
        setLoading(true);
        window.localStorage.setItem('study-planner-token', result.access_token);
        setUser(result.user);
        setToken(result.access_token);
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function createSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(
      [...form.entries()].filter(([, value]) => value !== ''),
    ) as Record<string, string | number>;
    setBusy(true);
    try {
      const subject = await api<Subject>('/subjects', token, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSubjects((current) => [...current, subject]);
      setShowSubjectForm(false);
      setPageError('');
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'Could not add subject.');
    } finally {
      setBusy(false);
    }
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(
      [...form.entries()].filter(([, value]) => value !== ''),
    ) as Record<string, string | number>;
    payload.subjectId = Number(payload.subjectId);
    setBusy(true);
    try {
      const task = await api<Task>('/tasks', token, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setTasks((current) => [task, ...current]);
      setShowTaskForm(false);
      setPageError('');
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'Could not add task.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleTask(task: Task) {
    const status = task.status === 'completed' ? 'pending' : 'completed';
    try {
      const updated = await api<Task>(`/tasks/${task.id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setTasks((current) => current.map((row) => (row.id === task.id ? { ...row, ...updated, subject: row.subject } : row)));
      setPageError('');
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'Could not update task.');
    }
  }

  async function deleteTask(task: Task) {
    if (!window.confirm(`Remove “${task.title}” from your tasks?`)) return;
    try {
      await api(`/tasks/${task.id}`, token, { method: 'DELETE' });
      setTasks((current) => current.filter((row) => row.id !== task.id));
      setPageError('');
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'Could not remove task.');
    }
  }

  async function toggleReminders() {
    setReminderMessage('');
    try {
      if (pushEnabled) {
        const registration = await navigator.serviceWorker.getRegistration('/');
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          await api('/notifications/subscribe', token, {
            method: 'DELETE',
            body: JSON.stringify({ endpoint: subscription.endpoint }),
          });
          await subscription.unsubscribe();
        }
        setPushEnabled(false);
        setReminderMessage('Push reminders are off.');
        return;
      }

      if (
        !window.isSecureContext ||
        !('serviceWorker' in navigator) ||
        !('PushManager' in window) ||
        !('Notification' in window)
      ) {
        setReminderMessage('Push reminders need HTTPS or localhost and a supported browser.');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setReminderMessage('Allow notifications in your browser to turn reminders on.');
        return;
      }

      const { publicKey } = await api<{ publicKey: string }>(
        '/notifications/vapid-public-key',
        token,
      );
      const registration = await navigator.serviceWorker.register('/sw.js');
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeApplicationServerKey(publicKey),
        }));

      await api('/notifications/subscribe', token, {
        method: 'POST',
        body: JSON.stringify(subscription.toJSON()),
      });
      setPushEnabled(true);
      setReminderMessage('Push reminders are on for this browser.');
    } catch (error) {
      setReminderMessage(
        error instanceof Error
          ? error.message
          : 'Could not change push reminder settings.',
      );
    }
  }

  async function deleteSubject(subject: Subject) {
    if (!window.confirm(`Remove ${subject.name} and its tasks from your planner?`)) return;
    try {
      await api(`/subjects/${subject.id}`, token, { method: 'DELETE' });
      setSubjects((current) => current.filter((row) => row.id !== subject.id));
      setTasks((current) => current.filter((task) => task.subject.id !== subject.id));
      setPageError('');
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'Could not remove subject.');
    }
  }

  if (loading) {
    return <main className="loading-screen"><span className="loading-mark">S</span><p>Getting your study space ready…</p></main>;
  }

  if (!token || !user) {
    return (
      <main className="auth-page">
        <div className="auth-decoration auth-decoration-one" />
        <div className="auth-decoration auth-decoration-two" />
        <section className="auth-card">
          <button className="theme-toggle theme-toggle-floating" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>{theme === 'light' ? '☾' : '☀'}</button>
          <Brand />
          <p className="eyebrow">YOUR CALMER STUDY ROUTINE</p>
          <h1>{authMode === 'login' ? 'Make room for focused learning.' : 'Your next chapter starts here.'}</h1>
          <p className="auth-copy">
            Keep your subjects, deadlines, and study tasks in one clear place.
          </p>
          <form className="form-stack" onSubmit={handleAuth}>
            {authMode === 'register' && (
              <label>
                Your name
                <input name="name" autoComplete="name" required maxLength={100} placeholder="Alex Morgan" />
              </label>
            )}
            <label>
              Email address
              <input name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
            </label>
            <label>
              Password
              <input name="password" type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength={6} maxLength={50} required placeholder="At least 6 characters" />
            </label>
            {authError && <p className="form-message" role="status">{authError}</p>}
            <button className="button button-primary button-wide" disabled={busy}>
              {busy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create account'}
              <span aria-hidden="true">↗</span>
            </button>
          </form>
          <p className="auth-switch">
            {authMode === 'login' ? 'New to Studyday?' : 'Already have an account?'}{' '}
            <button type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError(''); }}>
              {authMode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
          <p className="auth-footnote">A little progress, every day.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Brand />
        <p className="side-label">WORKSPACE</p>
        <nav className="side-nav" aria-label="Main navigation">
          {views.map((item, index) => (
            <button key={item} className={`nav-item ${view === item ? 'active' : ''}`} onClick={() => setView(item)}>
              <span className="nav-icon" aria-hidden="true">{['⌂', '▤', '▦', '◔'][index]}</span>
              {item}
              {item === 'Subjects' && <span className="nav-count">{subjects.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip"><span className="tip-sparkle">✳</span><strong>Small steps count.</strong><p>One focused session can change your whole day.</p></div>
          <div className="profile-row">
            <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
            <div className="profile-copy"><strong>{user.name}</strong><span>{user.email}</span></div>
            <button className="icon-button signout-button" onClick={signOut} aria-label="Sign out" title="Sign out">↪</button>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="mobile-brand"><Brand /></div>
          <div className="breadcrumb">My workspace <span>/</span> <strong>{view}</strong></div>
          <div className="topbar-right"><button className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>{theme === 'light' ? '☾' : '☀'}</button><span className="date-chip">{dateText}</span><button className="avatar avatar-small" aria-label={`${user.name}'s profile`}>{user.name.slice(0, 1).toUpperCase()}</button></div>
        </header>
        <div className="content-wrap">
          {pageError && <div className="page-alert" role="alert"><span>{pageError}</span><button onClick={() => setPageError('')} aria-label="Dismiss">×</button></div>}
          {view === 'Overview' && (
            <>
              <section className="welcome-row">
                <div><p className="eyebrow">{dateText || 'YOUR STUDY SPACE'}</p><h1>Good to see you, {user.name.split(' ')[0]} <span className="wave">✦</span></h1><p className="muted">A clear plan makes room for better learning.</p></div>
                <button className="button button-primary" onClick={() => setShowTaskForm(true)}>＋ Add a task</button>
              </section>
              <section className="metric-grid" aria-label="Study summary">
                <Metric icon="◷" label="Due today" value={String(dueToday.length).padStart(2, '0')} note={dueToday.length ? 'A good place to start' : 'You’re all clear today'} tone="mint" />
                <Metric icon="▤" label="Your subjects" value={String(subjects.length).padStart(2, '0')} note="In your learning space" tone="lavender" />
                <Metric icon="◔" label="Tasks completed" value={`${progress}%`} note={`${completedCount} of ${tasks.length} tasks`} tone="peach" />
              </section>
              <section className="overview-grid">
                <div className="panel task-panel">
                  <div className="panel-heading"><div><p className="eyebrow">KEEP YOUR MOMENTUM</p><h2>Today’s focus</h2></div><button className="text-button" onClick={() => setView('Schedule')}>View schedule <span>→</span></button></div>
                  {dueToday.length ? <TaskList tasks={dueToday} onToggle={toggleTask} onDelete={deleteTask} /> : <EmptyState icon="☼" title="A little breathing room" text="No tasks are due today. Add a task whenever you’re ready." />}
                  <div className="task-list-divider" />
                  <div className="subheading-row"><h3>Coming up</h3><span className="subtle-label">NEXT TASKS</span></div>
                  <TaskList tasks={tasks.filter((task) => task.status !== 'completed').slice(0, 3)} onToggle={toggleTask} onDelete={deleteTask} compact />
                </div>
                <div className="right-column">
                  <div className="insight-card"><div className="insight-icon">♧</div><p className="eyebrow">TASK REMINDERS</p><h2>{pushEnabled ? 'Reminders are on.' : 'Keep deadlines in view.'}</h2><p>{focusSuggestion}</p><button className="reminder-button" onClick={toggleReminders}>{pushEnabled ? 'Turn reminders off' : 'Enable push reminders'}</button>{reminderMessage && <span className="insight-caption" role="status">{reminderMessage}<br /></span>}<span className="insight-caption">The server checks at 9 AM Asia/Dhaka and can notify you while the website is closed.</span></div>
                  <div className="panel exam-panel"><div className="panel-heading"><div><p className="eyebrow">LOOKING AHEAD</p><h2>Upcoming exams</h2></div><span className="calendar-icon">▦</span></div>
                    {upcomingExams.length ? upcomingExams.map((subject) => <div className="exam-row" key={subject.id}><span className="exam-dot" /><div><strong>{subject.name}</strong><span>{subject.courseCode}</span></div><time>{dateLabel(subject.examDate)}</time></div>) : <p className="empty-inline">Add an exam date to a subject to see it here.</p>}
                    <button className="text-button add-subject-link" onClick={() => { setView('Subjects'); setShowSubjectForm(true); }}>＋ Add a subject</button>
                  </div>
                </div>
              </section>
              <SubjectsSection subjects={subjects.slice(0, 3)} onAdd={() => { setView('Subjects'); setShowSubjectForm(true); }} onViewAll={() => setView('Subjects')} onDelete={deleteSubject} />
            </>
          )}
          {view === 'Subjects' && <SubjectsSection subjects={subjects} onAdd={() => setShowSubjectForm(true)} onViewAll={() => setView('Subjects')} onDelete={deleteSubject} title="Your subjects" full />}
          {view === 'Schedule' && (
            <section className="page-section"><div className="welcome-row"><div><p className="eyebrow">YOUR WEEK, AT A GLANCE</p><h1>Study schedule</h1><p className="muted">Keep deadlines visible and your next steps manageable.</p></div><button className="button button-primary" onClick={() => setShowTaskForm(true)}>＋ Add a task</button></div>
              <div className="panel schedule-panel"><div className="panel-heading"><div><p className="eyebrow">ALL YOUR TASKS</p><h2>Upcoming work</h2></div><span className="subtle-label">{tasks.length} TASKS</span></div>{tasks.length ? <TaskList tasks={[...tasks].sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'))} onToggle={toggleTask} onDelete={deleteTask} /> : <EmptyState icon="▦" title="Your schedule is open" text="Add a study task to give your next session a clear direction." />}</div>
            </section>
          )}
          {view === 'Progress' && (
            <section className="page-section"><div className="welcome-row"><div><p className="eyebrow">NOTICE HOW FAR YOU’VE COME</p><h1>Your progress</h1><p className="muted">Every finished task is a step forward.</p></div></div>
              <div className="progress-layout"><div className="panel progress-panel"><p className="eyebrow">TASK COMPLETION</p><div className="progress-ring" style={{ '--progress': `${progress}%` } as CSSProperties}><div><strong>{progress}%</strong><span>complete</span></div></div><h2>{completedCount} of {tasks.length} tasks finished</h2><p className="muted">{tasks.length ? 'Keep showing up for your goals, one session at a time.' : 'Add a few tasks to start tracking your progress.'}</p></div><div className="panel progress-breakdown"><p className="eyebrow">YOUR STUDY SNAPSHOT</p><h2>A steady routine starts with clarity.</h2><ProgressLine label="Completed" value={completedCount} total={tasks.length} tone="green" /><ProgressLine label="In progress" value={tasks.filter((task) => task.status === 'in_progress').length} total={tasks.length} tone="blue" /><ProgressLine label="Still to do" value={tasks.filter((task) => task.status === 'pending').length} total={tasks.length} tone="orange" /><div className="snapshot-note">You’re organizing <strong>{subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'}</strong> in your planner.</div></div></div>
            </section>
          )}
        </div>
      </section>

      {showSubjectForm && <Modal title="Add a subject" onClose={() => setShowSubjectForm(false)}><form className="form-stack" onSubmit={createSubject}><label>Subject name<input name="name" required maxLength={100} placeholder="e.g. Introduction to Biology" /></label><label>Course code<input name="courseCode" required maxLength={30} placeholder="e.g. BIO 101" /></label><label>Exam date <span className="optional-label">OPTIONAL</span><input name="examDate" type="date" /></label><label>Priority<select name="priority" defaultValue="medium"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label><button className="button button-primary button-wide" disabled={busy}>{busy ? 'Saving…' : 'Save subject'}</button></form></Modal>}
      {showTaskForm && <Modal title="Add a study task" onClose={() => setShowTaskForm(false)}><form className="form-stack" onSubmit={createTask}><label>What do you need to do?<input name="title" required maxLength={150} placeholder="e.g. Review lecture notes" /></label><label>Subject<select name="subjectId" required defaultValue=""><option value="" disabled>Choose a subject</option>{subjects.map((subject) => <option value={subject.id} key={subject.id}>{subject.name} · {subject.courseCode}</option>)}</select></label><label>Due date <span className="optional-label">OPTIONAL</span><input name="deadline" type="date" /></label><label>Priority<select name="priority" defaultValue="medium"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label><label>Notes <span className="optional-label">OPTIONAL</span><textarea name="description" rows={3} placeholder="Add a little context for later" /></label><button className="button button-primary button-wide" disabled={busy || !subjects.length}>{busy ? 'Saving…' : 'Save task'}</button>{!subjects.length && <p className="form-help">Add a subject first so this task has a home.</p>}</form></Modal>}
    </main>
  );
}

function priorityWeight(priority: string) {
  return priority === 'high' ? 3 : priority === 'medium' ? 2 : 1;
}

function Brand() {
  return <div className="brand"><span className="brand-mark">S</span><span>studyday</span></div>;
}

function Metric({ icon, label, value, note, tone }: { icon: string; label: string; value: string; note: string; tone: string }) {
  return <article className="metric-card"><span className={`metric-icon ${tone}`}>{icon}</span><span className="metric-label">{label}</span><strong>{value}</strong><span className="metric-note">{note}</span></article>;
}

function TaskList({ tasks, onToggle, onDelete, compact = false }: { tasks: Task[]; onToggle: (task: Task) => void; onDelete: (task: Task) => void; compact?: boolean }) {
  if (!tasks.length) return <p className="empty-inline">Nothing here just yet.</p>;
  return (
    <div className={`task-list ${compact ? 'compact' : ''}`}>
      {tasks.map((task) => (
        <article className="task-row" key={task.id}>
          <button
            className={`task-check ${task.status === 'completed' ? 'checked' : ''}`}
            onClick={() => onToggle(task)}
            aria-label={task.status === 'completed' ? `Mark ${task.title} as not complete` : `Mark ${task.title} complete`}
          >
            {task.status === 'completed' && '✓'}
          </button>
          <div className="task-copy">
            <strong className={task.status === 'completed' ? 'task-done' : ''}>{task.title}</strong>
            <span>{task.subject?.name ?? 'Study task'}{task.description && !compact ? ` · ${task.description}` : ''}</span>
          </div>
          <span className={`priority-pill ${task.priority || 'medium'}`}>{task.priority || 'medium'}</span>
          <time>{dateLabel(task.deadline)}</time>
          <button className="task-remove" onClick={() => onDelete(task)} aria-label={`Delete task ${task.title}`} title="Delete task">×</button>
        </article>
      ))}
    </div>
  );
}

function SubjectsSection({ subjects, onAdd, onViewAll, onDelete, title = 'Your subjects', full = false }: { subjects: Subject[]; onAdd: () => void; onViewAll: () => void; onDelete: (subject: Subject) => void; title?: string; full?: boolean }) {
  return <section className="subjects-section"><div className="panel-heading"><div><p className="eyebrow">YOUR LEARNING, ORGANIZED</p><h2>{title}</h2></div><div className="heading-actions">{!full && subjects.length > 0 && <button className="text-button" onClick={onViewAll}>View all <span>→</span></button>}<button className="button button-outline button-small" onClick={onAdd}>＋ Add subject</button></div></div>{subjects.length ? <div className="subject-grid">{subjects.map((subject, index) => <article className="subject-card" key={subject.id}><div className={`subject-art art-${index % 4}`}><span>{subject.courseCode.slice(0, 3).toUpperCase()}</span><span className="art-sun">✳</span></div><div className="subject-card-body"><div className="subject-top"><span className="course-code">{subject.courseCode}</span><button className="icon-button delete-subject" onClick={() => onDelete(subject)} aria-label={`Delete ${subject.name}`} title="Delete subject">···</button></div><h3>{subject.name}</h3><div className="subject-meta"><span className={`priority-pill ${subject.priority || 'medium'}`}>{subject.priority || 'medium'} priority</span><span className="exam-date">Exam · {dateLabel(subject.examDate)}</span></div></div></article>)}</div> : <div className="panel"><EmptyState icon="▤" title="Start with a subject" text="Add a course or topic so your study tasks stay organized." /><div className="empty-action"><button className="button button-primary" onClick={onAdd}>＋ Add your first subject</button></div></div>}</section>;
}

function EmptyState({ icon, title, text }: { icon: string; title: string; text: string }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><h3>{title}</h3><p>{text}</p></div>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><p className="eyebrow">MAKE IT YOURS</p><h2 id="modal-title">{title}</h2></div><button className="icon-button modal-close" onClick={onClose} aria-label="Close">×</button></div>{children}</section></div>;
}

function ProgressLine({ label, value, total, tone }: { label: string; value: number; total: number; tone: string }) {
  const width = total ? `${Math.round((value / total) * 100)}%` : '0%';
  return <div className="progress-line"><div><span>{label}</span><strong>{value}</strong></div><div className="progress-track"><span className={tone} style={{ width }} /></div></div>;
}
