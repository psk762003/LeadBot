const express = require('express');
const router = express.Router();
const { getDB } = require('../db/database');

// GET /api/stats — Dashboard stats
router.get('/', (req, res) => {
  const db = getDB();

  const totalLeads   = db.prepare('SELECT COUNT(*) as c FROM leads').get().c;
  const totalJobs    = db.prepare('SELECT COUNT(*) as c FROM search_jobs').get().c;
  const hotLeads     = db.prepare('SELECT COUNT(*) as c FROM leads WHERE quality_score >= 70').get().c;
  const withEmail    = db.prepare("SELECT COUNT(*) as c FROM leads WHERE email IS NOT NULL AND email != ''").get().c;
  const withImage    = db.prepare("SELECT COUNT(*) as c FROM leads WHERE post_image IS NOT NULL AND post_image != ''").get().c;

  const bySource = db.prepare(`
    SELECT source, COUNT(*) as count, AVG(quality_score) as avg_score
    FROM leads GROUP BY source
  `).all();

  const recentJobs = db.prepare(`
    SELECT id, keyword, status, total_found, created_at
    FROM search_jobs ORDER BY created_at DESC LIMIT 5
  `).all();

  const topLeads = db.prepare(`
    SELECT * FROM leads ORDER BY quality_score DESC LIMIT 5
  `).all();

  const scoreDistribution = db.prepare(`
    SELECT
      CASE
        WHEN quality_score >= 70 THEN 'Hot (70+)'
        WHEN quality_score >= 50 THEN 'Warm (50-69)'
        WHEN quality_score >= 30 THEN 'Cool (30-49)'
        ELSE 'Cold (<30)'
      END as range,
      COUNT(*) as count
    FROM leads GROUP BY range
  `).all();

  const dailyLeads = db.prepare(`
    SELECT DATE(created_at) as date, COUNT(*) as count
    FROM leads
    WHERE created_at >= DATE('now', '-30 days')
    GROUP BY DATE(created_at)
    ORDER BY date DESC
  `).all();

  res.json({
    totals: { leads: totalLeads, jobs: totalJobs, hot: hotLeads, withEmail, withImages: withImage },
    bySource,
    recentJobs,
    topLeads: topLeads.map(l => ({
      ...l,
      hashtags: l.hashtags ? JSON.parse(l.hashtags) : [],
      qualityReasons: l.quality_reasons ? JSON.parse(l.quality_reasons) : []
    })),
    scoreDistribution,
    dailyLeads
  });
});

module.exports = router;
