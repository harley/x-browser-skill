#!/usr/bin/env node
const puppeteer = require('puppeteer-core');
const { connect, preparePage, collectTweets, printJson } = require('./_x');

(async () => {
  const query = (process.argv[2] || '').trim();
  const limit = Math.max(1, Math.min(100, Number(process.argv[3] || 20)));

  if (!query) {
    printJson({ ok: false, source: 'search', error: 'Usage: node scripts/search.js <query> [limit]' });
    process.exit(1);
  }

  let browser;
  let page;

  try {
    browser = await connect(puppeteer);
    page = await preparePage(browser);

    const url = `https://x.com/search?q=${encodeURIComponent(query)}&src=typed_query&f=live`;
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="primaryColumn"]');
    await page.waitForSelector('article[data-testid="tweet"]');

    const tweets = await collectTweets(page, limit);

    printJson({
      ok: true,
      source: 'search',
      query,
      count: tweets.length,
      tweets,
    });
  } catch (error) {
    printJson({
      ok: false,
      source: 'search',
      query,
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
