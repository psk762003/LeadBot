import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const SOURCE_ICONS = { google: '🔍', instagram: '📸', linkedin: '💼', twitter: '🐦' };

function qualityBadge(score) {
  if (score >= 70) return { label: 'Hot', cls: 'badge-hot' };
  if (score >= 50) return { label: 'Warm', cls: 'badge-warm' };
  if (score >= 30) return { label: 'Cool', cls: 'badge-cool' };
  return { label: 'Cold', cls: 'badge-cold' };
}

function LeadCard({ lead, onExpand }) {
  const q = qualityBadge(lead.quality_score);
  return (
    <div
      className="card fade-in"
      style={{ cursor: 'pointer', transition: 'border-color 0.15s', borderColor: 'var(--border)' }}
      onClick={() => onExpand(lead)}
      onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
      onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
    >
      {/* Post image (if available) */}
      {lead.post_image && (
        <img
          src={lead.post_image}
          alt="post"
          style={{ width: '100%', height: 160, objectFit: 'cover', borderRadius: 8, marginBottom: 12 }}
          onError={e => e.target.style.display = 'none'}
        />
      )}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
        <div style={{
          width: 40, height: 40, borderRadius: '50%',
          background: 'var(--bg3)',
          border: '2px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 18, overflow: 'hidden', flexShrink: 0
        }}>
          {lead.profile_image
            ? <img src={lead.profile_image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => e.target.style.display='none'} />
            : SOURCE_ICONS[lead.source] || '👤'}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {lead.display_name || lead.username || 'Unknown'}
          </div>
          {lead.username && (
            <div style={{ fontSize: 12, color: 'var(--text3)', fontFamily: 'var(--mono)' }}>@{lead.username}</div>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
          <span className={`badge ${q.cls}`}>{q.label}</span>
          <span className={`badge badge-src-${lead.source}`}>{SOURCE_ICONS[lead.source]} {lead.source}</span>
        </div>
      </div>

      {/* Bio / Caption */}
      {(lead.bio || lead.post_caption) && (
        <p style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.5, marginBottom: 10,
          overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
          {lead.bio || lead.post_caption}
        </p>
      )}

      {/* Stats row */}
      <div style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--text3)', flexWrap: 'wrap' }}>
        {lead.email    && <span style={{ color: 'var(--green)' }}>✉ {lead.email}</span>}
        {lead.phone    && <span style={{ color: 'var(--blue)' }}>📞 {lead.phone}</span>}
        {lead.followers > 0 && <span>👥 {fmtNum(lead.followers)}</span>}
        {lead.post_likes > 0 && <span>❤️ {fmtNum(lead.post_likes)}</span>}
        {lead.location && <span>📍 {lead.location}</span>}
      </div>

      {/* Score bar */}
      <div style={{ marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>
          <span>Quality Score</span><span style={{ fontFamily: 'var(--mono)' }}>{lead.quality_score}/100</span>
        </div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${lead.quality_score}%` }} />
        </div>
      </div>

      {/* Hashtags */}
      {lead.hashtags && lead.hashtags.length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 10 }}>
          {lead.hashtags.slice(0, 4).map((h, i) => (
            <span key={i} style={{ fontSize: 10, padding: '2px 7px', borderRadius: 20, background: 'rgba(124,58,237,0.1)', color: 'var(--accent2)', fontFamily: 'var(--mono)' }}>
              {h}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function LeadModal({ lead, onClose }) {
  if (!lead) return null;
  const q = qualityBadge(lead.quality_score);

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 24
    }} onClick={onClose}>
      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 16,
        padding: 28, maxWidth: 560, width: '100%', maxHeight: '90vh', overflowY: 'auto'
      }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <span className={`badge ${q.cls}`}>{q.label} Lead</span>
            <span className={`badge badge-src-${lead.source}`}>{SOURCE_ICONS[lead.source]} {lead.source}</span>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text3)', fontSize: 20, cursor: 'pointer' }}>✕</button>
        </div>

        {lead.post_image && (
          <img src={lead.post_image} alt="post" style={{ width: '100%', borderRadius: 10, marginBottom: 16, maxHeight: 280, objectFit: 'cover' }}
            onError={e => e.target.style.display = 'none'} />
        )}

        <div style={{ display: 'flex', gap: 14, marginBottom: 20 }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--bg3)', border: '2px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0, overflow: 'hidden' }}>
            {lead.profile_image
              ? <img src={lead.profile_image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => e.target.style.display='none'} />
              : SOURCE_ICONS[lead.source]}
          </div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>{lead.display_name || lead.username || 'Unknown'}</div>
            {lead.username && <div style={{ fontSize: 13, color: 'var(--text3)', fontFamily: 'var(--mono)' }}>@{lead.username}</div>}
            {lead.location && <div style={{ fontSize: 13, color: 'var(--text2)', marginTop: 2 }}>📍 {lead.location}</div>}
          </div>
        </div>

        <InfoRow label="Email"    value={lead.email}    icon="✉️" link={`mailto:${lead.email}`} />
        <InfoRow label="Phone"    value={lead.phone}    icon="📞" link={`tel:${lead.phone}`} />
        <InfoRow label="Website"  value={lead.website}  icon="🌐" link={lead.website} />
        <InfoRow label="Profile"  value={lead.profile_url} icon="👤" link={lead.profile_url} truncate />
        <InfoRow label="Post URL" value={lead.post_url}  icon="🔗" link={lead.post_url} truncate />

        {lead.bio && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4, fontWeight: 600 }}>BIO</div>
            <p style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.6, background: 'var(--bg3)', padding: '10px 12px', borderRadius: 8 }}>{lead.bio}</p>
          </div>
        )}

        {lead.post_caption && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4, fontWeight: 600 }}>POST CAPTION</div>
            <p style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.6, background: 'var(--bg3)', padding: '10px 12px', borderRadius: 8 }}>{lead.post_caption}</p>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, marginBottom: 14 }}>
          {[
            { label: 'Followers', value: fmtNum(lead.followers) },
            { label: 'Following', value: fmtNum(lead.following) },
            { label: 'Posts',     value: fmtNum(lead.post_count) },
            { label: 'Likes',     value: fmtNum(lead.post_likes) },
            { label: 'Comments',  value: fmtNum(lead.post_comments) },
            { label: 'Score',     value: `${lead.quality_score}/100` },
          ].map(({ label, value }) => value && value !== '0' ? (
            <div key={label} style={{ background: 'var(--bg3)', borderRadius: 8, padding: '10px 12px', textAlign: 'center' }}>
              <div style={{ fontSize: 18, fontWeight: 700, fontFamily: 'var(--mono)', color: 'var(--text)' }}>{value}</div>
              <div style={{ fontSize: 11, color: 'var(--text3)' }}>{label}</div>
            </div>
          ) : null)}
        </div>

        {lead.hashtags && lead.hashtags.length > 0 && (
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 14 }}>
            {lead.hashtags.map((h, i) => (
              <span key={i} style={{ fontSize: 11, padding: '3px 9px', borderRadius: 20, background: 'rgba(124,58,237,0.1)', color: 'var(--accent2)', fontFamily: 'var(--mono)' }}>{h}</span>
            ))}
          </div>
        )}

        {lead.qualityReasons && lead.qualityReasons.length > 0 && (
          <div>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 6, fontWeight: 600 }}>WHY THIS LEAD IS {q.label.toUpperCase()}</div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {lead.qualityReasons.map((r, i) => (
                <span key={i} style={{ fontSize: 11, padding: '3px 9px', borderRadius: 6, background: 'var(--bg3)', color: 'var(--text2)', border: '1px solid var(--border)' }}>✓ {r}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function InfoRow({ label, value, icon, link, truncate }) {
  if (!value) return null;
  const display = truncate && value.length > 40 ? value.slice(0, 40) + '…' : value;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, padding: '8px 12px', background: 'var(--bg3)', borderRadius: 8 }}>
      <span style={{ fontSize: 16 }}>{icon}</span>
      <span style={{ fontSize: 11, color: 'var(--text3)', width: 60, flexShrink: 0 }}>{label}</span>
      {link
        ? <a href={link} target="_blank" rel="noreferrer" style={{ color: 'var(--accent2)', fontSize: 13, textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{display}</a>
        : <span style={{ color: 'var(--text2)', fontSize: 13 }}>{display}</span>
      }
    </div>
  );
}

function fmtNum(n) {
  if (!n || n === 0) return null;
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
  return n.toString();
}

export default function LeadsPage({ activeJob }) {
  const [leads, setLeads] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState({
    source: '', minScore: 0, hasEmail: false, hasImage: false, sort: 'quality_score'
  });
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState('');

  useEffect(() => {
    axios.get('/api/search').then(r => setJobs(r.data));
  }, []);

  useEffect(() => {
    if (activeJob) setSelectedJob(activeJob);
  }, [activeJob]);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 12, sort: filters.sort, order: 'DESC' };
      if (selectedJob) params.jobId = selectedJob;
      if (filters.source) params.source = filters.source;
      if (filters.minScore > 0) params.minScore = filters.minScore;
      if (filters.hasEmail) params.hasEmail = true;
      if (filters.hasImage) params.hasImage = true;

      const { data } = await axios.get('/api/leads', { params });
      setLeads(data.leads);
      setTotal(data.total);
      setPages(data.pages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [page, filters, selectedJob]);

  useEffect(() => { fetchLeads(); }, [fetchLeads]);

  const handleExport = () => {
    const params = new URLSearchParams();
    if (selectedJob) params.set('jobId', selectedJob);
    window.open(`/api/leads/export/csv?${params.toString()}`);
  };

  return (
    <div className="fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 className="page-title">👥 Leads</h1>
          <p className="page-subtitle">{total} leads collected · sorted by quality score</p>
        </div>
        <button className="btn btn-outline" onClick={handleExport}>⬇ Export CSV</button>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12, alignItems: 'end' }}>
          <div>
            <label>JOB</label>
            <select value={selectedJob} onChange={e => { setSelectedJob(e.target.value); setPage(1); }}>
              <option value="">All Jobs</option>
              {jobs.map(j => <option key={j.id} value={j.id}>{j.keyword} ({j.status})</option>)}
            </select>
          </div>
          <div>
            <label>SOURCE</label>
            <select value={filters.source} onChange={e => setFilters(f => ({ ...f, source: e.target.value }))}>
              <option value="">All Sources</option>
              <option value="google">Google</option>
              <option value="instagram">Instagram</option>
              <option value="linkedin">LinkedIn</option>
              <option value="twitter">Twitter</option>
            </select>
          </div>
          <div>
            <label>MIN SCORE</label>
            <select value={filters.minScore} onChange={e => setFilters(f => ({ ...f, minScore: parseInt(e.target.value) }))}>
              <option value={0}>Any Score</option>
              <option value={30}>30+ (Cool)</option>
              <option value={50}>50+ (Warm)</option>
              <option value={70}>70+ (Hot)</option>
            </select>
          </div>
          <div>
            <label>SORT BY</label>
            <select value={filters.sort} onChange={e => setFilters(f => ({ ...f, sort: e.target.value }))}>
              <option value="quality_score">Quality Score</option>
              <option value="followers">Followers</option>
              <option value="post_likes">Post Likes</option>
              <option value="created_at">Date Added</option>
            </select>
          </div>
          <div style={{ display: 'flex', gap: 8, paddingTop: 20 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', margin: 0 }}>
              <input type="checkbox" checked={filters.hasEmail} onChange={e => setFilters(f => ({ ...f, hasEmail: e.target.checked }))} style={{ width: 'auto' }} />
              Has Email
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', margin: 0 }}>
              <input type="checkbox" checked={filters.hasImage} onChange={e => setFilters(f => ({ ...f, hasImage: e.target.checked }))} style={{ width: 'auto' }} />
              Has Image
            </label>
          </div>
        </div>
      </div>

      {/* Leads Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text3)' }}>
          <div style={{ fontSize: 32 }}>⏳</div>
          <p style={{ marginTop: 12 }}>Loading leads...</p>
        </div>
      ) : leads.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 80, color: 'var(--text3)' }}>
          <div style={{ fontSize: 48 }}>🔍</div>
          <p style={{ marginTop: 12, fontSize: 16 }}>No leads yet</p>
          <p style={{ fontSize: 13 }}>Run a search to collect leads</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {leads.map(lead => <LeadCard key={lead.id} lead={lead} onExpand={setSelected} />)}
        </div>
      )}

      {/* Pagination */}
      {pages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 24 }}>
          {Array.from({ length: Math.min(pages, 10) }, (_, i) => i + 1).map(p => (
            <button key={p} onClick={() => setPage(p)} className={p === page ? 'btn btn-primary' : 'btn btn-outline'}
              style={{ padding: '6px 14px', minWidth: 40 }}>{p}</button>
          ))}
        </div>
      )}

      <LeadModal lead={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
