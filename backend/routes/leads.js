const express = require('express');
const router = express.Router();
const { getDB } = require('../db/database');

// GET /api/leads — Query leads with filters
router.get('/', (req, res) => {
  const {
    jobId, source, keyword, minScore = 0,
    page = 1, limit = 20, sort = 'quality_score', order = 'DESC',
    hasEmail, hasImage, dateFilter
  } = req.query;

  const db = getDB();
  const conditions = [];
  const params = [];

  if (jobId) { conditions.push('job_id = ?'); params.push(jobId); }
  if (source) { conditions.push('source = ?'); params.push(source); }
  if (keyword) { conditions.push('keyword = ?'); params.push(keyword); }
  if (minScore) { conditions.push('quality_score >= ?'); params.push(parseInt(minScore)); }
  if (hasEmail === 'true') conditions.push("email IS NOT NULL AND email != ''");
  if (hasImage === 'true') conditions.push("post_image IS NOT NULL AND post_image != ''");
  if (dateFilter) { conditions.push('post_date LIKE ?'); params.push(`${dateFilter}%`); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const validSorts = ['quality_score', 'followers', 'post_likes', 'created_at'];
  const sortCol = validSorts.includes(sort) ? sort : 'quality_score';
  const sortOrder = order === 'ASC' ? 'ASC' : 'DESC';

  const offset = (parseInt(page) - 1) * parseInt(limit);

  const total = db.prepare(`SELECT COUNT(*) as count FROM leads ${where}`).get(...params);
  const leads = db.prepare(`
    SELECT * FROM leads ${where}
    ORDER BY ${sortCol} ${sortOrder}
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(limit), offset);

  res.json({
    total: total.count,
    page: parseInt(page),
    limit: parseInt(limit),
    pages: Math.ceil(total.count / parseInt(limit)),
    leads: leads.map(parseLead)
  });
});

// GET /api/leads/:id — Single lead
router.get('/:id', (req, res) => {
  const db = getDB();
  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found' });
  res.json(parseLead(lead));
});

// DELETE /api/leads/:id
router.delete('/:id', (req, res) => {
  const db = getDB();
  db.prepare('DELETE FROM leads WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// GET /api/leads/export/csv?jobId=xxx
router.get('/export/csv', (req, res) => {
  const { jobId } = req.query;
  const db = getDB();
  const leads = db.prepare(
    jobId ? 'SELECT * FROM leads WHERE job_id = ? ORDER BY quality_score DESC' : 'SELECT * FROM leads ORDER BY quality_score DESC'
  ).all(...(jobId ? [jobId] : []));

  const header = 'Name,Username,Source,Email,Phone,Website,Location,Bio,ProfileURL,PostURL,PostDate,Followers,QualityScore\n';
  const rows = leads.map(l => [
    l.display_name, l.username, l.source, l.email, l.phone, l.website, l.location,
    `"${(l.bio || '').replace(/"/g, "'")}"`,
    l.profile_url, l.post_url, l.post_date, l.followers, l.quality_score
  ].join(',')).join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="leads-${Date.now()}.csv"`);
  res.send(header + rows);
});

function parseLead(lead) {
  return {
    ...lead,
    hashtags: lead.hashtags ? JSON.parse(lead.hashtags) : [],
    qualityReasons: lead.quality_reasons ? JSON.parse(lead.quality_reasons) : []
  };
}

module.exports = router;
