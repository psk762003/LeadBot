const { chromium } = require('playwright');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

class TwitterScraper {
  constructor({ keyword, dateFilter, jobId }) {
    this.keyword = keyword;
    this.dateFilter = dateFilter;
    this.jobId = jobId;
  }

  async scrape() {
    const leads = [];
    let browser;

    try {
      browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
      const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      });

      const page = await context.newPage();

      // Use Nitter (open-source Twitter frontend) as fallback to avoid login
      const nitterInstances = [
        'https://nitter.net',
        'https://nitter.privacydev.net',
        'https://nitter.1d4.us'
      ];

      let scraped = false;
      for (const instance of nitterInstances) {
        try {
          const query = this.dateFilter
            ? `${this.keyword} since:${this.dateFilter}-01-01 until:${this.dateFilter}-12-31`
            : this.keyword;

          await page.goto(
            `${instance}/search?q=${encodeURIComponent(query)}&f=tweets`,
            { waitUntil: 'domcontentloaded', timeout: 15000 }
          );
          await page.waitForTimeout(2000);

          const tweets = await page.evaluate(() => {
            const items = [];
            document.querySelectorAll('.timeline-item').forEach(item => {
              const authorEl = item.querySelector('.fullname');
              const usernameEl = item.querySelector('.username');
              const contentEl = item.querySelector('.tweet-content');
              const dateEl = item.querySelector('.tweet-date a');
              const statsEl = item.querySelectorAll('.tweet-stat');
              const imgEl = item.querySelector('.still-image, .tweet-image img');

              if (contentEl) {
                const caption = contentEl.textContent.trim();
                const hashtags = [...caption.matchAll(/#(\w+)/g)].map(m => '#' + m[1]);

                items.push({
                  displayName: authorEl?.textContent?.trim() || '',
                  username: usernameEl?.textContent?.trim()?.replace('@', '') || '',
                  postCaption: caption,
                  postDate: dateEl?.getAttribute('title') || '',
                  postImage: imgEl?.src || null,
                  postLikes: parseInt(statsEl[2]?.textContent) || 0,
                  hashtags
                });
              }
            });
            return items.slice(0, 15);
          });

          tweets.forEach(tweet => {
            leads.push({
              id: uuidv4(),
              source: 'twitter',
              type: 'tweet',
              ...tweet,
              profileUrl: tweet.username ? `https://twitter.com/${tweet.username}` : null,
            });
          });

          scraped = true;
          logger.info(`[Twitter] Got ${leads.length} tweets from ${instance}`);
          break;
        } catch (err) {
          logger.warn(`[Twitter] ${instance} failed:`, err.message);
        }
      }

      if (!scraped) {
        // Last resort: Google search for tweets
        logger.warn('[Twitter] All Nitter instances failed, using Google fallback');
        await page.goto(
          `https://www.google.com/search?q=site:twitter.com+${encodeURIComponent(this.keyword)}&num=10`,
          { waitUntil: 'networkidle', timeout: 20000 }
        );
        const results = await page.evaluate(() => {
          const items = [];
          document.querySelectorAll('div.g').forEach(card => {
            const linkEl = card.querySelector('a');
            const titleEl = card.querySelector('h3');
            const snippetEl = card.querySelector('.VwiC3b');
            if (linkEl?.href?.includes('twitter.com') || linkEl?.href?.includes('x.com')) {
              items.push({
                postCaption: snippetEl?.textContent || titleEl?.textContent || '',
                postUrl: linkEl.href,
                username: linkEl.href.split('/')[3] || ''
              });
            }
          });
          return items;
        });

        results.forEach(r => leads.push({ id: uuidv4(), source: 'twitter', type: 'tweet', ...r, hashtags: [] }));
      }

    } catch (err) {
      logger.error('[Twitter] Error:', err.message);
    } finally {
      if (browser) await browser.close();
    }

    return leads;
  }
}

module.exports = TwitterScraper;
