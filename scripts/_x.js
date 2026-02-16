const DEFAULT_TIMEOUT = 30000;

function toNumber(value) {
  if (!value) return 0;
  const cleaned = String(value).trim().toLowerCase().replace(/,/g, '');
  const match = cleaned.match(/([\d.]+)\s*([kmb])?/i);
  if (!match) return 0;
  let n = parseFloat(match[1]);
  const suffix = (match[2] || '').toLowerCase();
  if (suffix === 'k') n *= 1_000;
  if (suffix === 'm') n *= 1_000_000;
  if (suffix === 'b') n *= 1_000_000_000;
  return Number.isFinite(n) ? Math.round(n) : 0;
}

async function connect(puppeteer) {
  return puppeteer.connect({
    browserURL: 'http://127.0.0.1:9222',
    defaultViewport: { width: 1440, height: 1200 },
  });
}

async function preparePage(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(DEFAULT_TIMEOUT);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const rt = req.resourceType();
    if (rt === 'image' || rt === 'media' || rt === 'font') return req.abort();
    req.continue();
  });
  return page;
}

async function collectTweets(page, limit = 20) {
  await page.waitForSelector('article[data-testid="tweet"]', { timeout: DEFAULT_TIMEOUT });

  const maxScrolls = 12;
  let previousCount = 0;

  for (let i = 0; i < maxScrolls; i++) {
    const count = await page.$$eval('article[data-testid="tweet"]', (els) => els.length);
    if (count >= limit) break;
    if (count === previousCount) {
      await page.waitForTimeout(800);
    }
    previousCount = count;
    await page.evaluate(() => window.scrollBy(0, Math.floor(window.innerHeight * 0.85)));
    await page.waitForTimeout(1000);
  }

  const tweets = await page.$$eval('article[data-testid="tweet"]', (articles) => {
    const parseCount = (str) => {
      if (!str) return 0;
      const cleaned = String(str).trim().toLowerCase().replace(/,/g, '');
      const match = cleaned.match(/([\d.]+)\s*([kmb])?/i);
      if (!match) return 0;
      let n = parseFloat(match[1]);
      const suffix = (match[2] || '').toLowerCase();
      if (suffix === 'k') n *= 1000;
      if (suffix === 'm') n *= 1000000;
      if (suffix === 'b') n *= 1000000000;
      return Number.isFinite(n) ? Math.round(n) : 0;
    };

    return articles.map((article) => {
      const textParts = article.querySelectorAll('[data-testid="tweetText"] span');
      const text = Array.from(textParts).map((el) => el.textContent || '').join('').trim();

      const timeEl = article.querySelector('time');
      const timestamp = timeEl ? timeEl.getAttribute('datetime') : null;

      const statusAnchor = Array.from(article.querySelectorAll('a[href*="/status/"]')).find((a) =>
        /\/status\/\d+/.test(a.getAttribute('href') || '')
      );
      const href = statusAnchor ? statusAnchor.getAttribute('href') : null;
      const canonicalPathMatch = href ? href.match(/^(\/[A-Za-z0-9_]+\/status\/\d+)/) : null;
      const canonicalPath = canonicalPathMatch ? canonicalPathMatch[1] : href;
      const url = canonicalPath ? `https://x.com${canonicalPath}` : null;
      const idMatch = canonicalPath ? canonicalPath.match(/status\/(\d+)/) : null;
      const id = idMatch ? idMatch[1] : null;

      const authorAnchor = Array.from(article.querySelectorAll('a')).find((a) => {
        const h = a.getAttribute('href') || '';
        return /^\/[A-Za-z0-9_]+$/.test(h);
      });

      const authorHandle = authorAnchor ? (authorAnchor.getAttribute('href') || '').replace('/', '') : null;

      const userNameNode = article.querySelector('[data-testid="User-Name"]');
      let authorName = null;
      if (userNameNode) {
        const spans = userNameNode.querySelectorAll('span');
        if (spans.length) authorName = (spans[0].textContent || '').trim();
      }

      const stats = { replies: 0, retweets: 0, likes: 0, views: 0, bookmarks: 0 };
      const groups = article.querySelectorAll('[role="group"]');
      groups.forEach((g) => {
        const label = (g.getAttribute('aria-label') || '').toLowerCase();
        const segments = label.split(',').map((s) => s.trim());
        segments.forEach((segment) => {
          const parts = segment.match(/^([\d.,]+\s*[kmb]?)\s+(.*)$/i);
          if (!parts) return;
          const count = parseCount(parts[1]);
          const key = parts[2];
          if (key.includes('repl')) stats.replies = count;
          else if (key.includes('repost') || key.includes('retweet')) stats.retweets = count;
          else if (key.includes('like')) stats.likes = count;
          else if (key.includes('view')) stats.views = count;
          else if (key.includes('bookmark')) stats.bookmarks = count;
        });
      });

      return {
        id,
        url,
        authorName,
        authorHandle,
        text,
        timestamp,
        stats,
      };
    });
  });

  const unique = [];
  const seen = new Set();
  for (const t of tweets) {
    const key = t.id || `${t.authorHandle || ''}:${t.timestamp || ''}:${t.text || ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // normalize missing numerics
    t.stats.replies = toNumber(t.stats.replies);
    t.stats.retweets = toNumber(t.stats.retweets);
    t.stats.likes = toNumber(t.stats.likes);
    t.stats.views = toNumber(t.stats.views);
    t.stats.bookmarks = toNumber(t.stats.bookmarks);
    unique.push(t);
    if (unique.length >= limit) break;
  }

  return unique;
}

function printJson(obj) {
  process.stdout.write(`${JSON.stringify(obj, null, 2)}\n`);
}

module.exports = {
  connect,
  preparePage,
  collectTweets,
  printJson,
  DEFAULT_TIMEOUT,
};
