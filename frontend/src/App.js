import React, { useState } from 'react';
import SearchPage from './pages/SearchPage';
import LeadsPage from './pages/LeadsPage';
import DashboardPage from './pages/DashboardPage';
import './App.css';

export default function App() {
  const [page, setPage] = useState('search');
  const [activeJob, setActiveJob] = useState(null);

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="logo">
          <span className="logo-icon">⚡</span>
          <span className="logo-text">LeadBot</span>
        </div>
        <button className={`nav-item ${page === 'search' ? 'active' : ''}`} onClick={() => setPage('search')}>
          <span>🔍</span> Search
        </button>
        <button className={`nav-item ${page === 'leads' ? 'active' : ''}`} onClick={() => setPage('leads')}>
          <span>👥</span> Leads
        </button>
        <button className={`nav-item ${page === 'dashboard' ? 'active' : ''}`} onClick={() => setPage('dashboard')}>
          <span>📊</span> Dashboard
        </button>
      </nav>

      <main className="content">
        {page === 'search'    && <SearchPage onJobStart={setActiveJob} onViewLeads={() => setPage('leads')} />}
        {page === 'leads'     && <LeadsPage activeJob={activeJob} />}
        {page === 'dashboard' && <DashboardPage />}
      </main>
    </div>
  );
}
