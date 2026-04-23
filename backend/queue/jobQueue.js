const Bull = require('bull');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');
const { getDB } = require('../db/database');
const GoogleScraper = require('../scrapers/googleScraper');
const InstagramScraper = require('../scrapers/instagramScraper');
const LinkedInScraper = require('../scrapers/linkedinScraper');
const TwitterScraper = require('../scrapers/twitterScraper');
const { scoreLeads } = require('../scrapers/leadScorer');

// In-memory queue fallback if Redis not available
class SimpleQueue {
  constructor() {
    this.jobs = [];
    this.processing = false;
    this.io = null;
  }

  setIO(io) { this.io = io; }

  async add(data) {
    const job = { id: uuidv4(), data, status: 'waiting' };
    this.jobs.push(job);
    if (!this.processing) this.processNext();
    return job;
  }

  async processNext() {
    if (this.jobs.length === 0) { this.processing = false; return; }
    this.processing = true;
    const job = this.jobs.shift();
    job.status = 'active';

    try {
      await processJob(job, this.io);
    } catch (err) {
      logger.error('Job failed:', err);
    }

    this.processNext();
  }
}

let queue;

async function initQueue(io) {
  try {
    // Try Bull with Redis
    queue = new Bull('leadbot', {
      redis: { host: process.env.REDIS_HOST || '127.0.0.1', port: 6379 }
    });

    queue.process(3, async (job) => {
      await processJob(job, io);
    });

    queue.on('completed', (job) => logger.info(`Job ${job.id} completed`));
    queue.on('failed', (job, err) => logger.error(`Job ${job.id} failed:`, err));

    logger.info('Queue initialized with Redis');
  } catch (err) {
    // Fallback to simple in-memory queue
    logger.warn('Redis not available, using in-memory queue');
    queue = new SimpleQueue();
    queue.setIO(io);
  }
  return queue;
}

async function processJob(job, io) {
  const { jobId, keyword, sources, dateFilter } = job.data;
  const db = getDB();
  const emit = (event, data) => io && io.emit(event, { jobId, ...data });

  try {
    db.prepare('UPDATE search_jobs SET status = ? WHERE id = ?').run('running', jobId);
    emit('job:start', { keyword, sources });

    const allLeads = [];
    let totalSteps = sources.length;
    let completedSteps = 0;

    const scrapers = {
      google: GoogleScraper,
      instagram: InstagramScraper,
      linkedin: LinkedInScraper,
      twitter: TwitterScraper
    };

    for (const source of sources) {
      emit('job:progress', {
        message: `Scraping ${source}...`,
        progress: Math.round((completedSteps / totalSteps) * 80)
      });

      try {
        const Scraper = scrapers[source];
        if (!Scraper) continue;

        const scraper = new Scraper({ keyword, dateFilter, jobId });
        const leads = await scraper.scrape();
        allLeads.push(...leads);

        emit('job:source_done', { source, count: leads.length });
        logger.info(`[${source}] Found ${leads.length} leads for "${keyword}"`);
      } catch (err) {
        logger.error(`[${source}] Error:`, err.message);
        emit('job:source_error', { source, error: err.message });
      }

      completedSteps++;
    }

    // Score and deduplicate
    emit('job:progress', { message: 'Scoring leads...', progress: 85 });
    const scoredLeads = scoreLeads(allLeads, keyword);
    const uniqueLeads = deduplicateLeads(scoredLeads);

    // Save to DB
    emit('job:progress', { message: 'Saving to database...', progress: 95 });
    const insert = db.prepare(`
      INSERT OR REPLACE INTO leads (
        id, job_id, source, type, keyword,
        username, display_name, profile_url, profile_image, bio,
        followers, following, post_count, is_verified, email, phone, website, location,
        post_url, post_caption, post_image, post_date, post_likes, post_comments, hashtags,
        quality_score, quality_reasons
      ) VALUES (
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?
      )
    `);

    const insertMany = db.transaction((leads) => {
      for (const lead of leads) insert.run(
        lead.id, jobId, lead.source, lead.type, keyword,
        lead.username, lead.displayName, lead.profileUrl, lead.profileImage, lead.bio,
        lead.followers, lead.following, lead.postCount, lead.isVerified ? 1 : 0,
        lead.email, lead.phone, lead.website, lead.location,
        lead.postUrl, lead.postCaption, lead.postImage, lead.postDate,
        lead.postLikes, lead.postComments, JSON.stringify(lead.hashtags || []),
        lead.qualityScore, JSON.stringify(lead.qualityReasons || [])
      );
    });

    insertMany(uniqueLeads);

    db.prepare(`
      UPDATE search_jobs SET status = 'done', progress = 100, total_found = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(uniqueLeads.length, jobId);

    emit('job:done', { totalFound: uniqueLeads.length, leads: uniqueLeads.slice(0, 5) });
    logger.info(`Job ${jobId} done. ${uniqueLeads.length} leads saved.`);

  } catch (err) {
    logger.error(`Job ${jobId} failed:`, err);
    db.prepare("UPDATE search_jobs SET status = 'failed' WHERE id = ?").run(jobId);
    emit('job:failed', { error: err.message });
    throw err;
  }
}

function deduplicateLeads(leads) {
  const seen = new Set();
  return leads.filter(lead => {
    const key = lead.profileUrl || lead.postUrl || lead.username;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function addJob(data) {
  return queue.add(data);
}

module.exports = { initQueue, addJob };
