const { chromium } = require('playwright');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

class LinkedInScraper {
  constructor({ keyword, dateFilter, jobId }) {
    this.keyword = keyword;
    this.dateFilter = dateFilter;
    this.jobId = jobId;
  }

  async scrape() {
    const leads = [];
    let browser;

    try {
      browser = await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });

      const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      });

      const page = await context.newPage();

      // Search LinkedIn public pages (no login required for basic results)
      const searchUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(this.keyword)}&origin=GLOBAL_SEARCH_HEADER`;
      await page.goto(searchUrl, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(3000);

      // Check for login wall
      const hasLoginWall = await page.$('form.login__form');
      if (hasLoginWall) {
        logger.warn('[LinkedIn] Login required, using Google LinkedIn search fallback');
        await browser.close();
        return this.googleLinkedInFallback();
      }

      const results = await page.evaluate(() => {
        const items = [];
        const cards = document.querySelectorAll('.reusable-search__result-container');

        cards.forEach(card => {
          const nameEl = card.querySelector('.entity-result__title-text a');
          const titleEl = card.querySelector('.entity-result__primary-subtitle');
          const locationEl = card.querySelector('.entity-result__secondary-subtitle');
          const imgEl = card.querySelector('img.presence-entity__image, img.evi-image');

          if (nameEl) {
            items.push({
              displayName: nameEl.textContent.trim(),
              profileUrl: nameEl.href,
              bio: titleEl ? titleEl.textContent.trim() : '',
              location: locationEl ? locationEl.textContent.trim() : '',
              profileImage: imgEl ? imgEl.src : null
            });
          }
        });

        return items.slice(0, 15);
      });

      for (const result of results) {
        leads.push({
          id: uuidv4(),
          source: 'linkedin',
          type: 'profile',
          ...result,
          hashtags: []
        });
      }

    } catch (err) {
      logger.error('[LinkedIn] Error:', err.message);
    } finally {
      if (browser) await browser.close();
    }

    return leads;
  }

  async googleLinkedInFallback() {
    const leads = [];
    let browser;
    try {
      browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
      const page = await (await browser.newContext()).newPage();

      const query = `site:linkedin.com/in "${this.keyword}"`;
      await page.goto(`https://www.google.com/search?q=${encodeURIComponent(query)}&num=20`, {
        waitUntil: 'networkidle', timeout: 20000
      });
      await page.waitForTimeout(2000);

      const results = await page.evaluate(() => {
        const items = [];
        document.querySelectorAll('div.g').forEach(card => {
          const titleEl = card.querySelector('h3');
          const linkEl = card.querySelector('a');
          const snippetEl = card.querySelector('.VwiC3b');

          if (linkEl?.href?.includes('linkedin.com/in/')) {
            items.push({
              displayName: titleEl?.textContent?.replace(' | LinkedIn', '').trim() || '',
              profileUrl: linkEl.href,
              bio: snippetEl?.textContent?.trim() || ''
            });
          }
        });
        return items.slice(0, 10);
      });

      results.forEach(r => leads.push({ id: uuidv4(), source: 'linkedin', type: 'profile', ...r, hashtags: [] }));
    } catch (err) {
      logger.error('[LinkedIn] Google fallback error:', err.message);
    } finally {
      if (browser) await browser.close();
    }
    return leads;
  }
}

module.exports = LinkedInScraper;
