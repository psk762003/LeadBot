const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDB } = require('../db/database');
const { addJob } = require('../queue/jobQueue');
const logger = require('../utils/logger');

// POST /api/search — Start a new search job
router.post('/', async (req, res) => {
  const { keyword, sources = ['google', 'instagram', 'linkedin', 'twitter'], dateFilter } = req.body;

  if (!keyword || !keyword.trim()) {
    return res.status(400).json({ error: 'Keyword is required' });
  }

  const jobId = uuidv4();
  const db = getDB();

  db.prepare(`
    INSERT INTO search_jobs (id, keyword, sources, date_filter, status)
    VALUES (?, ?, ?, ?, 'queued')
  `).run(jobId, keyword.trim(), JSON.stringify(sources), dateFilter || null);

  try {
    await addJob({ jobId, keyword: keyword.trim(), sources, dateFilter });
    logger.info(`Job created: ${jobId} for keyword "${keyword}"`);
    res.json({ jobId, status: 'queued', message: 'Search job started' });
  } catch (err) {
    logger.error('Failed to add job to queue:', err);
    res.status(500).json({ error: 'Failed to start search' });
  }
});

// GET /api/search/:jobId — Get job status
router.get('/:jobId', (req, res) => {
  const { jobId } = req.params;
  const db = getDB();

  const job = db.prepare('SELECT * FROM search_jobs WHERE id = ?').get(jobId);
  if (!job) return res.status(404).json({ error: 'Job not found' });

  const leadCount = db.prepare('SELECT COUNT(*) as count FROM leads WHERE job_id = ?').get(jobId);
  res.json({ ...job, sources: JSON.parse(job.sources), leadCount: leadCount.count });
});

// GET /api/search — List all jobs
router.get('/', (req, res) => {
  const db = getDB();
  const jobs = db.prepare('SELECT * FROM search_jobs ORDER BY created_at DESC LIMIT 50').all();
  res.json(jobs.map(j => ({ ...j, sources: JSON.parse(j.sources) })));
});

module.exports = router;
