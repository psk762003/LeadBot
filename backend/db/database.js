const Database = require('better-sqlite3');
const path = require('path');
const logger = require('../utils/logger');

const DB_PATH = path.join(__dirname, '../../data/leadbot.db');

let db;

function getDB() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function initDB() {
  const fs = require('fs');
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const db = getDB();

  db.exec(`
    CREATE TABLE IF NOT EXISTS search_jobs (
      id TEXT PRIMARY KEY,
      keyword TEXT NOT NULL,
      sources TEXT NOT NULL,
      date_filter TEXT,
      status TEXT DEFAULT 'pending',
      progress INTEGER DEFAULT 0,
      total_found INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL,
      source TEXT NOT NULL,
      type TEXT NOT NULL,
      keyword TEXT NOT NULL,

      -- Profile info
      username TEXT,
      display_name TEXT,
      profile_url TEXT,
      profile_image TEXT,
      bio TEXT,
      followers INTEGER,
      following INTEGER,
      post_count INTEGER,
      is_verified INTEGER DEFAULT 0,
      email TEXT,
      phone TEXT,
      website TEXT,
      location TEXT,

      -- Post info
      post_url TEXT,
      post_caption TEXT,
      post_image TEXT,
      post_date TEXT,
      post_likes INTEGER,
      post_comments INTEGER,
      hashtags TEXT,

      -- Quality score
      quality_score INTEGER DEFAULT 0,
      quality_reasons TEXT,

      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (job_id) REFERENCES search_jobs(id)
    );

    CREATE INDEX IF NOT EXISTS idx_leads_job ON leads(job_id);
    CREATE INDEX IF NOT EXISTS idx_leads_source ON leads(source);
    CREATE INDEX IF NOT EXISTS idx_leads_keyword ON leads(keyword);
    CREATE INDEX IF NOT EXISTS idx_leads_quality ON leads(quality_score DESC);
  `);

  logger.info('Database initialized');
  return db;
}

module.exports = { getDB, initDB };
