import { Navigate, NavLink, Outlet, Route, Routes, Link, useLocation } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { LandingPage } from './pages/Landing';
import { AuthPage } from './pages/Auth';
import { AccessPage } from './pages/Access';
import { OnboardingPage } from './pages/Onboarding';
import { DashboardPage } from './pages/Dashboard';
import { ProfilePage } from './pages/Profile';
import { AgendaPage } from './pages/Agenda';
import { LunarPage } from './pages/Lunar';
import { JournalPage } from './pages/Journal';
import { IconBook, IconCalendar, IconHome, IconMoon, IconStar } from './components/Icons';

function AppShell() {
  const { me } = useAuth();
  const loc = useLocation();
  if (me === null) return <div className="loading">Cargando…</div>;
  if (!me.user) return <Navigate to="/ingresar" replace />;
  if (!me.hasAccess) return <Navigate to="/acceso" replace />;
  if (!me.hasProfile && loc.pathname !== '/app/bienvenida') return <Navigate to="/app/bienvenida" replace />;
  return (
    <div className="app">
      <header className="app-header">
        <Link to="/app" className="brand">MI UNIVERSO</Link>
      </header>
      <main><Outlet /></main>
      {me.hasProfile && (
        <nav className="bottom-nav" aria-label="Navegación principal">
          <NavLink to="/app" end><IconHome />Inicio</NavLink>
          <NavLink to="/app/agenda"><IconCalendar />Agenda</NavLink>
          <NavLink to="/app/luna"><IconMoon />Luna</NavLink>
          <NavLink to="/app/diario"><IconBook />Diario</NavLink>
          <NavLink to="/app/perfil"><IconStar />Perfil</NavLink>
        </nav>
      )}
    </div>
  );
}

function AccessGate() {
  const { me } = useAuth();
  if (me === null) return <div className="loading">Cargando…</div>;
  if (!me.user) return <Navigate to="/ingresar" replace />;
  if (me.hasAccess) return <Navigate to="/app" replace />;
  return <AccessPage />;
}

function GuestOnly({ children }: { children: JSX.Element }) {
  const { me } = useAuth();
  if (me?.user) return <Navigate to="/app" replace />;
  return children;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/ingresar" element={<GuestOnly><AuthPage mode="login" /></GuestOnly>} />
      <Route path="/registro" element={<GuestOnly><AuthPage mode="register" /></GuestOnly>} />
      <Route path="/acceso" element={<AccessGate />} />
      <Route path="/app" element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="bienvenida" element={<OnboardingPage />} />
        <Route path="perfil" element={<ProfilePage />} />
        <Route path="perfil/editar" element={<OnboardingPage editing />} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="luna" element={<LunarPage />} />
        <Route path="diario" element={<JournalPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
