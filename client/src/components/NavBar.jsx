// Owner: Member 1
import { NavLink } from 'react-router-dom';

const LINKS = [
  { to: '/upload', label: 'Upload & Overview' },
  { to: '/dashboard', label: 'Spend Dashboard' },
  { to: '/explorer', label: 'Claims Explorer' },
  { to: '/review', label: 'Policy Review' },
  { to: '/ask', label: 'Ask SpendSense' },
];

export default function NavBar() {
  return (
    <header className="navbar">
      <div className="brand">
        <span className="brand-mark">₹</span> SpendSense
      </div>
      <nav>
        {LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? 'active' : '')}>
            {l.label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
