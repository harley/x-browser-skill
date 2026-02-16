#!/usr/bin/env node
const puppeteer = require('puppeteer-core');
const { connect, preparePage, collectTweets, printJson } = require('./_x');

(async () => {
  const limit = Math.max(1, Math.min(100, Number(process.argv[2] || 20)));
  let browser;
  let page;

  try {
    browser = await connect(puppeteer);
    page = await preparePage(browser);

    await page.goto('https://x.com/home', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('article[data-testid="tweet"]');

    const tweets = await collectTweets(page, limit);

    printJson({
      ok: true,
      source: 'timeline',
      count: tweets.length,
      tweets,
    });
  } catch (error) {
    printJson({
      ok: false,
      source: 'timeline',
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
