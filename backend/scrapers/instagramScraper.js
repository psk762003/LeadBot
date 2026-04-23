const { chromium } = require('playwright');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

/**
 * Instagram Scraper
 * Scrapes public Instagram posts/profiles by hashtag or keyword
 * Uses stealth techniques to avoid bot detection
 */
class InstagramScraper {
  constructor({ keyword, dateFilter, jobId }) {
    this.keyword = keyword;
    this.dateFilter = dateFilter;
    this.jobId = jobId;
    // Normalize keyword to hashtag format
    this.hashtag = keyword.replace(/^#/, '').replace(/\s+/g, '').toLowerCase();
  }

  async scrape() {
    const leads = [];
    let browser;

    try {
      browser = await chromium.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-blink-features=AutomationControlled',
          '--disable-infobars',
          '--window-size=1280,800'
        ]
      });

      const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
        viewport: { width: 390, height: 844 },
        locale: 'en-US',
        timezoneId: 'America/New_York'
      });

      // Add stealth scripts
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
        Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
        window.chrome = { runtime: {} };
      });

      const page = await context.newPage();

      // ── 1. Scrape Hashtag Page ──
      const hashtagUrl = `https://www.instagram.com/explore/tags/${encodeURIComponent(this.hashtag)}/`;
      logger.info(`[Instagram] Scraping: ${hashtagUrl}`);

      await page.goto(hashtagUrl, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(3000);

      // Check if blocked / login required
      const loginWall = await page.$('input[name="username"]');
      if (loginWall) {
        logger.warn('[Instagram] Login wall encountered — using API fallback');
        await browser.close();
        return this.apiFallback();
      }

      // Extract post links from the hashtag grid
      const postLinks = await page.evaluate(() => {
        const anchors = Array.from(document.querySelectorAll('a[href*="/p/"]'));
        return [...new Set(anchors.map(a => a.href))].slice(0, 15);
      });

      logger.info(`[Instagram] Found ${postLinks.length} posts`);

      // ── 2. Scrape each post ──
      for (const postUrl of postLinks) {
        try {
          const postPage = await context.newPage();
          await postPage.goto(postUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
          await postPage.waitForTimeout(2000);

          const postData = await postPage.evaluate(() => {
            // Try JSON-LD first
            const ld = document.querySelector('script[type="application/ld+json"]');
            let structured = null;
            try { structured = ld ? JSON.parse(ld.textContent) : null; } catch {}

            // Try meta tags
            const ogImage = document.querySelector('meta[property="og:image"]')?.content;
            const ogDesc  = document.querySelector('meta[property="og:description"]')?.content;
            const ogTitle = document.querySelector('meta[property="og:title"]')?.content;

            // Caption extraction
            const captionEl = document.querySelector('h1._aacl, div._a9zs h1, span._aacl');
            const caption = captionEl?.textContent || ogDesc || '';

            // Username
            const userLink = document.querySelector('a.x1i10hfl[href*="/"]');
            const username = userLink?.href?.split('/').filter(Boolean).pop() || 
                             ogTitle?.split('@')[1]?.split(' ')[0] || '';

            // Likes / date
            const dateEl = document.querySelector('time[datetime]');
            const likeSection = document.querySelector('section._aacl');

            return {
              username,
              caption,
              image: ogImage || structured?.image?.[0] || '',
              date: dateEl?.getAttribute('datetime') || '',
              description: ogDesc || ''
            };
          });

          // Extract hashtags from caption
          const hashtags = (postData.caption.match(/#[\w]+/g) || []).map(h => h.toLowerCase());

          // Date filter check
          if (this.dateFilter && postData.date) {
            const postYear = new Date(postData.date).getFullYear();
            const filterYear = parseInt(this.dateFilter);
            if (!isNaN(filterYear) && postYear !== filterYear) {
              await postPage.close();
              continue;
            }
          }

          leads.push({
            id: uuidv4(),
            source: 'instagram',
            type: 'post',
            username: postData.username,
            displayName: postData.username,
            profileUrl: postData.username ? `https://www.instagram.com/${postData.username}/` : null,
            postUrl,
            postCaption: postData.caption,
            postImage: postData.image,
            postDate: postData.date,
            hashtags
          });

          await postPage.close();

          // Delay to avoid rate limiting
          await new Promise(r => setTimeout(r, 1500 + Math.random() * 1000));

        } catch (err) {
          logger.error(`[Instagram] Post scrape error ${postUrl}:`, err.message);
        }
      }

      // ── 3. Scrape profile info for unique usernames ──
      const usernames = [...new Set(leads.map(l => l.username).filter(Boolean))];
      for (const username of usernames.slice(0, 5)) {
        try {
          const profileData = await this.scrapeProfile(context, username);
          if (profileData) {
            leads.forEach(lead => {
              if (lead.username === username) Object.assign(lead, profileData);
            });
          }
        } catch (err) {
          logger.error(`[Instagram] Profile scrape error ${username}:`, err.message);
        }
      }

    } catch (err) {
      logger.error('[Instagram] Fatal error:', err.message);
    } finally {
      if (browser) await browser.close();
    }

    return leads;
  }

  async scrapeProfile(context, username) {
    try {
      const page = await context.newPage();
      await page.goto(`https://www.instagram.com/${username}/`, {
        waitUntil: 'domcontentloaded', timeout: 15000
      });
      await page.waitForTimeout(1500);

      const data = await page.evaluate(() => {
        const bio    = document.querySelector('div._aacl._aacs._aact._aacx._aada')?.textContent || 
                       document.querySelector('meta[name="description"]')?.content || '';
        const postsEl    = document.querySelector('span._ac2a')?.textContent;
        const followersEl = document.querySelectorAll('span._ac2a')[1]?.textContent;
        const followingEl = document.querySelectorAll('span._ac2a')[2]?.textContent;
        const avatar     = document.querySelector('img._aadp')?.src ||
                           document.querySelector('meta[property="og:image"]')?.content;
        const fullName   = document.querySelector('span._aacl._aacs._aact._aacx')?.textContent;
        const website    = document.querySelector('a[href*="l.instagram.com"]')?.href;

        const parseCount = (str) => {
          if (!str) return 0;
          const n = str.replace(/,/g, '').replace('K', '000').replace('M', '000000');
          return parseInt(n) || 0;
        };

        return {
          bio,
          profileImage: avatar,
          displayName: fullName || '',
          followers: parseCount(followersEl),
          following: parseCount(followingEl),
          postCount: parseCount(postsEl),
          website: website ? decodeURIComponent(website.split('/url?')[1] || website) : null
        };
      });

      // Check for email in bio
      const emailMatch = data.bio.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
      data.email = emailMatch ? emailMatch[0] : null;

      await page.close();
      return data;
    } catch {
      return null;
    }
  }

  // Fallback: Use Instagram's public API endpoints
  async apiFallback() {
    const leads = [];
    try {
      const axios = require('axios');
      const url = `https://www.instagram.com/api/v1/tags/web_info/?tag_name=${encodeURIComponent(this.hashtag)}`;
      const resp = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0',
          'X-IG-App-ID': '936619743392459'
        },
        timeout: 10000
      });

      const sections = resp.data?.data?.hashtag?.edge_hashtag_to_media?.edges || [];
      sections.slice(0, 10).forEach(({ node }) => {
        leads.push({
          id: uuidv4(),
          source: 'instagram',
          type: 'post',
          postImage: node.display_url || node.thumbnail_src,
          postCaption: node.edge_media_to_caption?.edges?.[0]?.node?.text || '',
          postLikes: node.edge_liked_by?.count || 0,
          postDate: new Date(node.taken_at_timestamp * 1000).toISOString(),
          postUrl: `https://www.instagram.com/p/${node.shortcode}/`,
          hashtags: (node.edge_media_to_caption?.edges?.[0]?.node?.text || '').match(/#\w+/g) || []
        });
      });
    } catch (err) {
      logger.error('[Instagram] API fallback failed:', err.message);
    }
    return leads;
  }
}

module.exports = InstagramScraper;
