import { NavLink, useNavigate } from 'react-router-dom';

import { useAuth } from '../auth/AuthContext';

const navItems = [
  { to: '/resume', label: 'Upload Resume' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/find', label: 'Find Jobs' },
  { to: '/models', label: 'Model Selection' },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { email, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand" onClick={() => navigate('/find')}>
          <span className="logo">◆</span> AI Job Search Copilot
        </div>
        <nav className="nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              {item.label}
            </NavLink>
          ))}
          <div className="user-chip" title={email || ''}>
            {email}
          </div>
          <button className="btn-ghost" onClick={handleSignOut}>
            Sign out
          </button>
        </nav>
      </header>
      <main className="content">{children}</main>
    </div>
  );
}
