import { useEffect, useMemo, useState } from 'react';
import { formatEnum, getInitials } from '../lib/format';

const menuByRole = {
  ADMIN: [
    {
      group: 'Dashboard',
      items: ['Executive overview', 'School pulse', 'Recent activity'],
    },
    {
      group: 'Management',
      items: ['Teachers', 'Students', 'Parents', 'Exams', 'Assignments'],
    },
    {
      group: 'Operations',
      items: ['Leaves', 'Substitutions', 'Reports', 'Downloads'],
    },
  ],
  TEACHER: [
    {
      group: 'Workspace',
      items: ['Overview', 'Attendance', 'Marks', 'Students'],
    },
    {
      group: 'Planning',
      items: ['Schedule', 'Leaves', 'Resources'],
    },
    {
      group: 'Communication',
      items: ['Notifications', 'Homework updates'],
    },
  ],
  STUDENT: [
    {
      group: 'Dashboard',
      items: ['Overview', 'Profile', 'Attendance'],
    },
    {
      group: 'Academics',
      items: ['Timetable', 'Exams', 'Marks', 'Progress'],
    },
    {
      group: 'Resources',
      items: ['Notifications', 'Downloads'],
    },
  ],
  PARENT: [
    {
      group: 'Family',
      items: ['Overview', 'Children', 'Growth'],
    },
    {
      group: 'Communication',
      items: ['Notifications', 'Resources'],
    },
    {
      group: 'Finance',
      items: ['Fees', 'Payments', 'Progress'],
    },
  ],
};

const utilityButtons = [
  { id: 'search', label: 'Search', symbol: '⌕' },
  { id: 'focus', label: 'Focus mode', symbol: '◫' },
  { id: 'messages', label: 'Messages', symbol: '✉' },
  { id: 'alerts', label: 'Alerts', symbol: '◔' },
];

function UtilityButton({ label, symbol, onClick, active = false }) {
  return (
    <button
      type="button"
      className={active ? 'utility-button is-active' : 'utility-button'}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <span aria-hidden="true">{symbol}</span>
    </button>
  );
}

export default function AppShell({ session, onLogout, children }) {
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') {
      return 'dark';
    }

    return window.localStorage.getItem('scholr-theme') || 'dark';
  });

  useEffect(() => {
    document.body.dataset.theme = theme;
    window.localStorage.setItem('scholr-theme', theme);
  }, [theme]);

  const navGroups = useMemo(() => menuByRole[session.role] || [], [session.role]);

  return (
    <div className="app-shell">
      <aside className="app-shell__sidebar">
        <div className="brand-mark">
          <div className="brand-mark__icon">A</div>
          <div>
            <p className="eyebrow">School ERP</p>
            <h1>Akademi Style</h1>
          </div>
        </div>

        <div className="sidebar-role-card">
          <div className="profile-tile__avatar">{getInitials(session.username)}</div>
          <div>
            <p className="profile-tile__name">{session.username}</p>
            <p className="profile-tile__meta">{formatEnum(session.role)} workspace</p>
          </div>
        </div>

        <div className="sidebar-nav">
          {navGroups.map((group) => (
            <section className="sidebar-nav__group" key={group.group}>
              <p className="sidebar-nav__label">{group.group}</p>
              <div className="sidebar-nav__items">
                {group.items.map((item, index) => (
                  <div
                    key={item}
                    className={index === 0 ? 'sidebar-nav__item is-active' : 'sidebar-nav__item'}
                  >
                    <span className="sidebar-nav__bullet" aria-hidden="true" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="sidebar-note">
          <p className="sidebar-note__title">Backend-aware UI</p>
          <p>
            Visual flow matches the demo style, while every interactive panel stays aligned to the
            APIs your backend actually supports.
          </p>
        </div>

        <div className="sidebar-actions">
          <button
            type="button"
            className="button button--soft button--full"
            onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          </button>
          <button type="button" className="button button--ghost button--full" onClick={onLogout}>
            Log out
          </button>
        </div>

        <div className="sidebar-dock" aria-hidden="true">
          <span className="sidebar-dock__chip">⌁</span>
          <span className="sidebar-dock__chip">◌</span>
        </div>
      </aside>

      <div className="app-shell__main">
        <header className="app-shell__topbar">
          <div className="topbar-title">
            <span className="topbar-title__grid" aria-hidden="true">
              ⋮⋮
            </span>
            <div>
              <p className="eyebrow">Live Workspace</p>
              <h2>{formatEnum(session.role)} Portal</h2>
            </div>
          </div>

          <div className="topbar-actions">
            {utilityButtons.map((button) => (
              <UtilityButton key={button.id} label={button.label} symbol={button.symbol} />
            ))}
            <UtilityButton
              label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              symbol={theme === 'dark' ? '☀' : '☾'}
              active
              onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
            />
            <div className="topbar-user">
              <div className="topbar-user__avatar">{getInitials(session.username)}</div>
              <div>
                <p className="topbar-user__name">{session.username}</p>
                <p className="topbar-user__meta">{formatEnum(session.role)}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="app-shell__content">{children}</main>
      </div>

      <div className="floating-tools">
        <button
          type="button"
          className="floating-tools__button"
          onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
          title="Theme"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? '☀' : '☾'}
        </button>
        <button
          type="button"
          className="floating-tools__button floating-tools__button--accent"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          title="Back to top"
          aria-label="Back to top"
        >
          ↑
        </button>
      </div>
    </div>
  );
}
