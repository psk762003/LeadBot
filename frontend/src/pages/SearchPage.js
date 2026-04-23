import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import io from 'socket.io-client';

const SOURCES = [
  { id: 'google',    label: 'Google',    icon: '🔍', color: '#4285f4' },
  { id: 'instagram', label: 'Instagram', icon: '📸', color: '#e8003e' },
  { id: 'linkedin',  label: 'LinkedIn',  icon: '💼', color: '#0a66c2' },
  { id: 'twitter',   label: 'Twitter/X', icon: '🐦', color: '#1d9bf0' },
];

const DATE_FILTERS = [
  { value: '',       label: 'Any time' },
  { value: '24h',   label: 'Last 24h' },
  { value: 'week',  label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: '2024',  label: '2024' },
  { value: '2023',  label: '2023' },
  { value: '2022',  label: '2022' },
];

export default function SearchPage({ onJobStart, onViewLeads }) {
  const [keyword, setKeyword] = useState('');
  const [sources, setSources] = useState(['google', 'instagram', 'linkedin', 'twitter']);
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState([]);
  const [done, setDone] = useState(false);
  const [totalFound, setTotalFound] = useState(0);
  const logsRef = useRef(null);
  const socketRef = useRef(null);

  useEffect(() => {
    socketRef.current = io('http://localhost:5000');
    return () => socketRef.current?.disconnect();
  }, []);

  useEffect(() => {
    if (!jobId) return;
    const socket = socketRef.current;
    const onEvent = (event, handler) => socket.on(event, (data) => { if (data.jobId === jobId) handler(data); });

    onEvent('job:start',       (d) => addLog(`⚡ Started scanning for "${d.keyword}" across ${d.sources?.join(', ')}`, 'info'));
    onEvent('job:progress',    (d) => { setProgress(d.progress || 0); addLog(`⏳ ${d.message}`, 'info'); });
    onEvent('job:source_done', (d) => addLog(`✅ ${d.source}: Found ${d.count} leads`, 'success'));
    onEvent('job:source_error',(d) => addLog(`⚠️ ${d.source}: ${d.error}`, 'warn'));
    onEvent('job:done',        (d) => {
      setProgress(100);
      setTotalFound(d.totalFound);
      setDone(true);
      setLoading(false);
      addLog(`🎉 Done! ${d.totalFound} quality leads found.`, 'success');
    });
    onEvent('job:failed',      (d) => {
      setLoading(false);
      addLog(`❌ Job failed: ${d.error}`, 'error');
    });

    return () => socket.removeAllListeners();
  }, [jobId]);

  useEffect(() => {
    if (logsRef.current) logsRef.current.scrollTop = logsRef.current.scrollHeight;
  }, [logs]);

  const addLog = (msg, type = 'info') => {
    setLogs(prev => [...prev, { msg, type, time: new Date().toLocaleTimeString() }]);
  };

  const toggleSource = (src) => {
    setSources(prev => prev.includes(src) ? prev.filter(s => s !== src) : [...prev, src]);
  };

  const handleSearch = async () => {
    if (!keyword.trim() || sources.length === 0) return;
    setLoading(true);
    setDone(false);
    setProgress(0);
    setLogs([]);
    setTotalFound(0);

    try {
      const { data } = await axios.post('/api/search', { keyword: keyword.trim(), sources, dateFilter });
      setJobId(data.jobId);
      onJobStart(data.jobId);
      addLog(`🚀 Job queued: ${data.jobId.slice(0, 8)}...`, 'info');
    } catch (err) {
      setLoading(false);
      addLog(`❌ Error: ${err.response?.data?.error || err.message}`, 'error');
    }
  };

  return (
    <div className="fade-in">
      <h1 className="page-title">⚡ Lead Scanner</h1>
      <p className="page-subtitle">Enter a keyword or hashtag. LeadBot scrapes across platforms to find quality leads.</p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 24 }}>
        {/* Left: Input Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Keyword Input */}
          <div className="card">
            <label>KEYWORD / HASHTAG</label>
            <div style={{ position: 'relative' }}>
              <input
                value={keyword}
                onChange={e => setKeyword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
                placeholder="e.g.  digital marketing  or  #photography2024"
                style={{ fontSize: 18, padding: '14px 16px', fontFamily: 'var(--mono)' }}
                disabled={loading}
              />
            </div>
            <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 8 }}>
              Include # for hashtag search. Mention a year (e.g. 2024) to collect dated posts & images.
            </p>
          </div>

          {/* Source Selection */}
          <div className="card">
            <label>PLATFORMS TO SCAN</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginTop: 4 }}>
              {SOURCES.map(src => (
                <button
                  key={src.id}
                  onClick={() => toggleSource(src.id)}
                  style={{
                    background: sources.includes(src.id) ? 'rgba(124,58,237,0.15)' : 'var(--bg3)',
                    border: `1px solid ${sources.includes(src.id) ? 'var(--accent)' : 'var(--border)'}`,
                    borderRadius: 10,
                    padding: '12px 16px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    color: sources.includes(src.id) ? 'var(--accent2)' : 'var(--text2)',
                    fontSize: 14,
                    fontWeight: 600,
                    fontFamily: 'var(--sans)',
                    transition: 'all 0.15s'
                  }}
                >
                  <span style={{ fontSize: 20 }}>{src.icon}</span>
                  {src.label}
                  {sources.includes(src.id) && <span style={{ marginLeft: 'auto', fontSize: 10 }}>✓</span>}
                </button>
              ))}
            </div>
          </div>

          {/* Date Filter */}
          <div className="card">
            <label>DATE / YEAR FILTER</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {DATE_FILTERS.map(df => (
                <button
                  key={df.value}
                  onClick={() => setDateFilter(df.value)}
                  style={{
                    background: dateFilter === df.value ? 'var(--accent)' : 'var(--bg3)',
                    border: `1px solid ${dateFilter === df.value ? 'var(--accent)' : 'var(--border)'}`,
                    borderRadius: 6,
                    padding: '6px 14px',
                    cursor: 'pointer',
                    color: dateFilter === df.value ? 'white' : 'var(--text2)',
                    fontSize: 13,
                    fontFamily: 'var(--sans)',
                    fontWeight: 500,
                    transition: 'all 0.15s'
                  }}
                >
                  {df.label}
                </button>
              ))}
            </div>
          </div>

          {/* Search Button */}
          <button
            className="btn btn-primary"
            onClick={handleSearch}
            disabled={loading || !keyword.trim() || sources.length === 0}
            style={{ fontSize: 16, padding: '14px', borderRadius: 10 }}
          >
            {loading ? '⏳ Scanning...' : '⚡ Start Lead Scan'}
          </button>
        </div>

        {/* Right: Live Feed */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <label style={{ margin: 0 }}>LIVE FEED</label>
              {loading && (
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--accent2)' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)', display: 'inline-block', animation: 'pulse-dot 1s infinite' }} />
                  SCANNING
                </span>
              )}
            </div>

            {loading && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text3)', marginBottom: 6 }}>
                  <span>Progress</span><span>{progress}%</span>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            <div ref={logsRef} style={{ height: 340, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {logs.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text3)' }}>
                  <div style={{ fontSize: 40, marginBottom: 10 }}>🎯</div>
                  <p style={{ fontSize: 13 }}>Enter a keyword and hit scan</p>
                </div>
              ) : logs.map((log, i) => (
                <div key={i} style={{
                  fontSize: 12,
                  padding: '6px 10px',
                  borderRadius: 6,
                  background: log.type === 'success' ? 'rgba(16,185,129,0.08)' :
                               log.type === 'error' ? 'rgba(239,68,68,0.08)' :
                               log.type === 'warn' ? 'rgba(249,115,22,0.08)' : 'var(--bg3)',
                  borderLeft: `3px solid ${log.type === 'success' ? 'var(--green)' :
                               log.type === 'error' ? 'var(--red)' :
                               log.type === 'warn' ? 'var(--orange)' : 'var(--border)'}`,
                  color: 'var(--text2)',
                  fontFamily: 'var(--mono)'
                }}>
                  <span style={{ color: 'var(--text3)', marginRight: 8 }}>{log.time}</span>
                  {log.msg}
                </div>
              ))}
            </div>
          </div>

          {done && (
            <div className="card fade-in" style={{ textAlign: 'center', border: '1px solid var(--green)', background: 'rgba(16,185,129,0.05)' }}>
              <div style={{ fontSize: 36, marginBottom: 8 }}>🎉</div>
              <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'var(--mono)', color: 'var(--green)', marginBottom: 4 }}>
                {totalFound}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 16 }}>Quality leads found</div>
              <button className="btn btn-primary" onClick={onViewLeads} style={{ width: '100%' }}>
                View All Leads →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
