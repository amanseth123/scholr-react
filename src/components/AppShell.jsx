import { formatEnum, getInitials } from '../lib/format';

export default function AppShell({ session, onLogout, children }) {
  return (
    <div className="app-shell">
      <aside className="app-shell__sidebar">
        <div className="brand-mark">
          <div className="brand-mark__icon">S</div>
          <div>
            <p className="eyebrow">School Management</p>
            <h1>Scholr Portal</h1>
          </div>
        </div>

        <div className="profile-tile">
          <div className="profile-tile__avatar">{getInitials(session.username)}</div>
          <div>
            <p className="profile-tile__name">{session.username}</p>
            <p className="profile-tile__meta">{formatEnum(session.role)} access</p>
          </div>
        </div>

        <div className="sidebar-note">
          <p className="sidebar-note__title">Powered for students and teachers</p>
          <p>
            A unified portal to manage your school activities, access resources, and stay connected with your educational community.
          </p>
        </div>

        <button type="button" className="button button--ghost button--full" onClick={onLogout}>
          Log out
        </button>
      </aside>

      <main className="app-shell__content">{children}</main>
    </div>
  );
}
