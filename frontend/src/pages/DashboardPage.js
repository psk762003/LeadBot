import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

const COLORS = ['#7c3aed', '#10b981', '#3b82f6', '#f97316', '#ef4444', '#a855f7'];
const SOURCE_COLORS = { google: '#4285f4', instagram: '#e8003e', linkedin: '#0a66c2', twitter: '#1d9bf0' };

function StatCard({ icon, label, value, sub, color }) {
  return (
    <div className="card" style={{ borderLeft: `3px solid ${color || 'var(--accent)'}` }}>
      <div style={{ fontSize: 28, marginBottom: 8 }}>{icon}</div>
      <div style={{ fontSize: 30, fontWeight: 700, fontFamily: 'var(--mono)', color: color || 'var(--text)' }}>{value ?? '—'}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginTop: 2 }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
      <p style={{ color: 'var(--text3)', marginBottom: 4 }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color || 'var(--text)', fontFamily: 'var(--mono)' }}>
          {p.name}: <strong>{p.value}</strong>
        </p>
      ))}
    </div>
  );
};

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get('/api/stats')
      .then(r => setStats(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div style={{ textAlign: 'center', padding: 80, color: 'var(--text3)' }}>
      <div style={{ fontSize: 36 }}>📊</div>
      <p style={{ marginTop: 12 }}>Loading dashboard...</p>
    </div>
  );

  if (!stats) return <div style={{ color: 'var(--red)', padding: 24 }}>Failed to load stats</div>;

  const { totals, bySource, recentJobs, topLeads, scoreDistribution, dailyLeads } = stats;

  const sourceChartData = bySource.map(s => ({
    name: s.source.charAt(0).toUpperCase() + s.source.slice(1),
    leads: s.count,
    avgScore: Math.round(s.avg_score || 0)
  }));

  const scorePieData = scoreDistribution.map(s => ({ name: s.range, value: s.count }));

  const dailyChartData = [...(dailyLeads || [])].reverse().map(d => ({
    date: d.date.slice(5),
    leads: d.count
  }));

  return (
    <div className="fade-in">
      <h1 className="page-title">📊 Dashboard</h1>
      <p className="page-subtitle">Overview of your lead generation performance</p>

      {/* Stats Row */}
      <div className="grid-4" style={{ marginBottom: 24 }}>
        <StatCard icon="👥" label="Total Leads"    value={totals.leads}      color="var(--accent2)" />
        <StatCard icon="🔥" label="Hot Leads"      value={totals.hot}        color="var(--red)"     sub="Score 70+" />
        <StatCard icon="✉️"  label="With Email"     value={totals.withEmail}  color="var(--green)"   sub="Contact-ready" />
        <StatCard icon="🖼️"  label="With Images"    value={totals.withImages} color="var(--orange)"  sub="Post images" />
      </div>

      {/* Charts Row 1 */}
      <div className="grid-2" style={{ marginBottom: 24 }}>
        {/* Leads by Source */}
        <div className="card">
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginBottom: 16 }}>LEADS BY SOURCE</div>
          {sourceChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={sourceChartData} barSize={32}>
                <XAxis dataKey="name" tick={{ fill: 'var(--text3)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="leads" name="Leads" radius={[4, 4, 0, 0]}>
                  {sourceChartData.map((entry, i) => (
                    <Cell key={i} fill={SOURCE_COLORS[entry.name.toLowerCase()] || COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyChart />}
        </div>

        {/* Score Distribution */}
        <div className="card">
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginBottom: 16 }}>LEAD QUALITY DISTRIBUTION</div>
          {scorePieData.length > 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
              <ResponsiveContainer width={180} height={200}>
                <PieChart>
                  <Pie data={scorePieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                    {scorePieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {scorePieData.map((d, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                    <div style={{ width: 10, height: 10, borderRadius: 2, background: COLORS[i % COLORS.length], flexShrink: 0 }} />
                    <span style={{ color: 'var(--text2)', flex: 1 }}>{d.name}</span>
                    <span style={{ fontFamily: 'var(--mono)', color: 'var(--text)', fontWeight: 600 }}>{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : <EmptyChart />}
        </div>
      </div>

      {/* Daily Leads Chart */}
      {dailyChartData.length > 0 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginBottom: 16 }}>LEADS COLLECTED (LAST 30 DAYS)</div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={dailyChartData}>
              <XAxis dataKey="date" tick={{ fill: 'var(--text3)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text3)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="leads" stroke="var(--accent2)" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: 'var(--accent2)' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Bottom Row */}
      <div className="grid-2">
        {/* Recent Jobs */}
        <div className="card">
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginBottom: 14 }}>RECENT JOBS</div>
          {recentJobs.length === 0 ? (
            <p style={{ color: 'var(--text3)', fontSize: 13 }}>No jobs yet</p>
          ) : recentJobs.map(job => (
            <div key={job.id} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '10px 0', borderBottom: '1px solid var(--border)'
            }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14, fontFamily: 'var(--mono)', color: 'var(--text)' }}>"{job.keyword}"</div>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{new Date(job.created_at).toLocaleDateString()}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontFamily: 'var(--mono)', fontSize: 14, color: 'var(--accent2)', fontWeight: 700 }}>
                  {job.total_found ?? 0}
                </span>
                <span style={{
                  fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 600,
                  background: job.status === 'done' ? 'rgba(16,185,129,0.1)' : job.status === 'running' ? 'rgba(124,58,237,0.1)' : 'var(--bg3)',
                  color: job.status === 'done' ? 'var(--green)' : job.status === 'running' ? 'var(--accent2)' : 'var(--text3)'
                }}>
                  {job.status}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Top Leads */}
        <div className="card">
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginBottom: 14 }}>TOP LEADS</div>
          {topLeads.length === 0 ? (
            <p style={{ color: 'var(--text3)', fontSize: 13 }}>No leads yet</p>
          ) : topLeads.map(lead => (
            <div key={lead.id} style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '10px 0', borderBottom: '1px solid var(--border)'
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: '50%', background: 'var(--bg3)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0
              }}>
                {lead.source === 'google' ? '🔍' : lead.source === 'instagram' ? '📸' : lead.source === 'linkedin' ? '💼' : '🐦'}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {lead.display_name || lead.username || 'Unknown'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text3)' }}>{lead.source} · {lead.keyword}</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 15, fontWeight: 700, color: lead.quality_score >= 70 ? 'var(--red)' : lead.quality_score >= 50 ? 'var(--orange)' : 'var(--blue)' }}>
                  {lead.quality_score}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text3)' }}>score</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function EmptyChart() {
  return (
    <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text3)', flexDirection: 'column', gap: 8 }}>
      <span style={{ fontSize: 28 }}>📭</span>
      <span style={{ fontSize: 13 }}>No data yet — run a search</span>
    </div>
  );
}
