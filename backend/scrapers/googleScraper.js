const { chromium } = require('playwright');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

class GoogleScraper {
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
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
      });

      const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        viewport: { width: 1280, height: 800 }
      });

      const page = await context.newPage();

      // Google search with date filter
      let url = `https://www.google.com/search?q=${encodeURIComponent(this.keyword)}&num=30`;
      if (this.dateFilter) {
        const dateParam = this.buildDateParam(this.dateFilter);
        if (dateParam) url += `&tbs=${dateParam}`;
      }

      await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);

      // Extract search results
      const results = await page.evaluate(() => {
        const items = [];
        const cards = document.querySelectorAll('div.g, div[data-hveid]');

        cards.forEach(card => {
          const titleEl = card.querySelector('h3');
          const linkEl = card.querySelector('a[href]');
          const snippetEl = card.querySelector('div.VwiC3b, div[data-sncf]');
          const dateEl = card.querySelector('span.MUxGbd, .LEwnzc');

          if (titleEl && linkEl) {
            const href = linkEl.getAttribute('href');
            if (href && href.startsWith('http')) {
              items.push({
                title: titleEl.textContent.trim(),
                url: href,
                snippet: snippetEl ? snippetEl.textContent.trim() : '',
                date: dateEl ? dateEl.textContent.trim() : null
              });
            }
          }
        });

        return items.slice(0, 20);
      });

      // Now scrape each result page for contact info
      for (const result of results.slice(0, 10)) {
        try {
          const detailPage = await context.newPage();
          await detailPage.goto(result.url, { waitUntil: 'domcontentloaded', timeout: 15000 });

          const contactInfo = await detailPage.evaluate(() => {
            const text = document.body.innerText;
            const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
            const phoneRegex = /(\+?[\d\s\-().]{10,15})/g;

            const emails = [...new Set(text.match(emailRegex) || [])].filter(e =>
              !e.includes('example') && !e.includes('domain')
            );
            const phones = [...new Set(text.match(phoneRegex) || [])].slice(0, 2);

            const metaDesc = document.querySelector('meta[name="description"]');

            return {
              emails,
              phones,
              description: metaDesc ? metaDesc.getAttribute('content') : ''
            };
          });

          await detailPage.close();

          leads.push({
            id: uuidv4(),
            source: 'google',
            type: 'website',
            displayName: result.title,
            profileUrl: result.url,
            bio: result.snippet || contactInfo.description,
            email: contactInfo.emails[0] || null,
            phone: contactInfo.phones[0] || null,
            postDate: result.date,
            postCaption: result.snippet,
            website: result.url,
            hashtags: []
          });

        } catch (err) {
          // Skip failed pages
          leads.push({
            id: uuidv4(),
            source: 'google',
            type: 'website',
            displayName: result.title,
            profileUrl: result.url,
            bio: result.snippet,
            postDate: result.date,
            hashtags: []
          });
        }
      }

      logger.info(`[Google] Scraped ${leads.length} results for "${this.keyword}"`);
    } catch (err) {
      logger.error('[Google] Scrape error:', err.message);
    } finally {
      if (browser) await browser.close();
    }

    return leads;
  }

  buildDateParam(dateFilter) {
    const now = new Date();
    const year = parseInt(dateFilter);

    if (!isNaN(year)) {
      const start = `${year}0101`;
      const end = `${year}1231`;
      return `cdr:1,cd_min:${year}/01/01,cd_max:${year}/12/31`;
    }

    const map = { '24h': 'qdr:d', 'week': 'qdr:w', 'month': 'qdr:m', 'year': 'qdr:y' };
    return map[dateFilter] || null;
  }
}

module.exports = GoogleScraper;
