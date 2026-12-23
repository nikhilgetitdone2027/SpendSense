// Owner: Member 1 — routes. Each member adds their own <Route> line + import.
import { Routes, Route, Navigate } from 'react-router-dom';
import NavBar from './components/NavBar.jsx';
import Upload from './pages/Upload.jsx';             // Member 1
import Dashboard from './pages/Dashboard.jsx';       // Member 2
import Explorer from './pages/Explorer.jsx';         // Member 3
import PolicyReview from './pages/PolicyReview.jsx'; // Member 4
import Ask from './pages/Ask.jsx';                   // Member 5

export default function App() {
  return (
    <div className="app">
      <NavBar />
      <main className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/upload" replace />} />
          <Route path="/upload" element={<Upload />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/explorer" element={<Explorer />} />
          <Route path="/review" element={<PolicyReview />} />
          <Route path="/ask" element={<Ask />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </div>
  );
}
