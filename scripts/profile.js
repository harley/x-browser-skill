#!/usr/bin/env node
const puppeteer = require('puppeteer-core');
const { connect, preparePage, collectTweets, printJson } = require('./_x');

(async () => {
  const username = (process.argv[2] || '').replace(/^@/, '').trim();
  const limit = Math.max(1, Math.min(100, Number(process.argv[3] || 10)));

  if (!username) {
    printJson({ ok: false, source: 'profile', error: 'Usage: node scripts/profile.js <username> [limit]' });
    process.exit(1);
  }

  let browser;
  let page;

  try {
    browser = await connect(puppeteer);
    page = await preparePage(browser);

    await page.goto(`https://x.com/${encodeURIComponent(username)}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="primaryColumn"]');
    await page.waitForSelector('article[data-testid="tweet"]');

    const profile = await page.evaluate((u) => {
      const column = document.querySelector('[data-testid="primaryColumn"]') || document;

      const displayName = (column.querySelector('[data-testid="UserName"] span')?.textContent ||
        column.querySelector('h2[role="heading"] span')?.textContent ||
        '').trim();

      const bio = (column.querySelector('[data-testid="UserDescription"]')?.textContent || '').trim();

      const parseFollow = (label) => {
        const anchor = Array.from(column.querySelectorAll('a[href]')).find((a) => {
          const href = (a.getAttribute('href') || '').toLowerCase();
          return href.includes(`/${label}`);
        });
        if (!anchor) return null;

        const aria = (anchor.getAttribute('aria-label') || '').replace(/,/g, '').trim();
        const text = (anchor.textContent || '').replace(/,/g, '').trim();
        const source = aria || text;

        const m = source.match(/([\d.]+\s*[KMBkmb]?)/);
        return m ? m[1].trim() : null;
      };

      const fullText = (column.textContent || '').replace(/,/g, ' ');
      const fallbackFollowers = (fullText.match(/([\d.]+\s*[KMBkmb]?)\s+Followers/i) || [])[1] || null;
      const fallbackFollowing = (fullText.match(/([\d.]+\s*[KMBkmb]?)\s+Following/i) || [])[1] || null;

      return {
        username: u,
        displayName,
        bio,
        followers: parseFollow('followers') || fallbackFollowers,
        following: parseFollow('following') || fallbackFollowing,
      };
    }, username);

    const tweets = await collectTweets(page, limit);

    printJson({
      ok: true,
      source: 'profile',
      profile,
      count: tweets.length,
      tweets,
    });
  } catch (error) {
    printJson({
      ok: false,
      source: 'profile',
      error: error?.message || String(error),
    });
    process.exitCode = 1;
  } finally {
    try {
      if (page) await page.close();
    } catch {}
    try {
      if (browser) await browser.disconnect();
    } catch {}
  }
})();
