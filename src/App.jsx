import { AuthProvider, useAuth } from './context/AuthContext';
import AppShell from './components/AppShell';
import AuthScreen from './components/AuthScreen';
import AdminPortal from './pages/AdminPortal';
import TeacherPortal from './pages/TeacherPortal';
import StudentPortal from './pages/StudentPortal';
import ParentPortal from './pages/ParentPortal';

function PortalRouter() {
  const { session, login, logout } = useAuth();

  if (!session) {
    return <AuthScreen onLogin={login} />;
  }

  const portalByRole = {
    ADMIN: <AdminPortal session={session} onLogout={logout} />,
    TEACHER: <TeacherPortal session={session} onLogout={logout} />,
    STUDENT: <StudentPortal session={session} onLogout={logout} />,
    PARENT: <ParentPortal session={session} onLogout={logout} />,
  };

  return (
    <AppShell session={session} onLogout={logout}>
      {portalByRole[session.role] || <AuthScreen onLogin={login} />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <PortalRouter />
    </AuthProvider>
  );
}
