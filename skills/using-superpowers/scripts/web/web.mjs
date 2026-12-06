#!/usr/bin/env node
// Web search and page reading through headless Microsoft Edge (Playwright).
//
//   node web.mjs search "<query>" [--max N]
//   node web.mjs fetch <url> [--max-chars N]
//
// Prints JSON on stdout. Exits non-zero with a message on stderr on failure.
// Uses the Edge already installed on the machine (channel "msedge"); no
// Playwright browser download is needed.

const USAGE = `Usage:
  node web.mjs search "<query>" [--max N]        (default 8 results)
  node web.mjs fetch <url> [--max-chars N]       (default 20000 characters)`;

const NAV_TIMEOUT_MS = 30000;

function fail(message, code = 1) {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const value = argv[i + 1];
      if (value === undefined) fail(`Missing value for ${arg}\n${USAGE}`, 2);
      flags[arg.slice(2)] = value;
      i++;
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function positiveInt(value, fallback, name) {
  if (value === undefined) return fallback;
  const n = Number.parseInt(value, 10);
  if (!Number.isInteger(n) || n <= 0) fail(`--${name} must be a positive integer`, 2);
  return n;
}

// Bing wraps result links as bing.com/ck/a?...&u=a1<base64url of the target>.
function unwrapBing(href) {
  try {
    const url = new URL(href);
    if (!url.hostname.endsWith('bing.com') || !url.pathname.startsWith('/ck/')) return href;
    const u = url.searchParams.get('u');
    if (!u || !u.startsWith('a1')) return href;
    const decoded = Buffer.from(u.slice(2), 'base64url').toString('utf8');
    return /^https?:\/\//.test(decoded) ? decoded : href;
  } catch {
    return href;
  }
}

// DuckDuckGo wraps result links as duckduckgo.com/l/?uddg=<encoded target>.
function unwrapDuckDuckGo(href) {
  try {
    const url = new URL(href, 'https://duckduckgo.com');
    const target = url.searchParams.get('uddg');
    return target || url.href;
  } catch {
    return href;
  }
}

async function searchBing(page, query, max) {
  await page.goto(`https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=en`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForSelector('li.b_algo', { timeout: 10000 }).catch(() => {});
  const raw = await page.$$eval('li.b_algo', (items) =>
    items.map((item) => {
      const link = item.querySelector('h2 a');
      const snippet = item.querySelector('.b_caption p, p.b_lineclamp2, p');
      return {
        title: link ? link.innerText.trim() : '',
        url: link ? link.href : '',
        snippet: snippet ? snippet.innerText.trim() : '',
      };
    }),
  );
  return raw
    .filter((r) => r.title && r.url)
    .map((r) => ({ ...r, url: unwrapBing(r.url) }))
    .slice(0, max);
}

async function searchDuckDuckGo(page, query, max) {
  await page.goto(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
    waitUntil: 'domcontentloaded',
  });
  const raw = await page.$$eval('.result', (items) =>
    items.map((item) => {
      const link = item.querySelector('a.result__a');
      const snippet = item.querySelector('.result__snippet');
      return {
        title: link ? link.innerText.trim() : '',
        url: link ? link.getAttribute('href') : '',
        snippet: snippet ? snippet.innerText.trim() : '',
      };
    }),
  );
  return raw
    .filter((r) => r.title && r.url)
    .map((r) => ({ ...r, url: unwrapDuckDuckGo(r.url) }))
    .slice(0, max);
}

async function search(page, query, max) {
  const errors = [];
  for (const [engine, run] of [
    ['bing', searchBing],
    ['duckduckgo', searchDuckDuckGo],
  ]) {
    try {
      const results = await run(page, query, max);
      if (results.length > 0) return { query, engine, results };
      errors.push(`${engine}: no results parsed`);
    } catch (error) {
      errors.push(`${engine}: ${error.message.split('\n')[0]}`);
    }
  }
  throw new Error(`Search returned nothing (${errors.join('; ')})`);
}

async function fetchPage(page, target, maxChars) {
  let url;
  try {
    url = new URL(target);
  } catch {
    fail(`Not a valid URL: ${target}`, 2);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    fail(`Only http and https URLs are supported: ${target}`, 2);
  }
  const response = await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  // Give client-rendered pages a moment; a page that never goes idle is fine.
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  const text = await page.evaluate(() => {
    const root = document.querySelector('main, article, [role="main"]') || document.body;
    return root ? root.innerText : '';
  });
  const clean = text.replace(/\n{3,}/g, '\n\n').trim();
  return {
    url: page.url(),
    status: response ? response.status() : null,
    title: await page.title(),
    truncated: clean.length > maxChars,
    text: clean.slice(0, maxChars),
  };
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { positional, flags } = parseArgs(rest);
  if ((command !== 'search' && command !== 'fetch') || positional.length !== 1) {
    fail(USAGE, 2);
  }

  let chromium;
  try {
    ({ chromium } = await import('playwright-core'));
  } catch {
    try {
      ({ chromium } = await import('playwright'));
    } catch {
      fail(
        "Cannot find package 'playwright-core'. Run `npm install` once in this script's directory, then retry.",
      );
    }
  }

  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
  } catch (error) {
    fail(`Could not launch headless Microsoft Edge: ${error.message.split('\n')[0]}`);
  }

  try {
    const context = await browser.newContext({ locale: 'en-US' });
    context.setDefaultTimeout(NAV_TIMEOUT_MS);
    const page = await context.newPage();
    const result =
      command === 'search'
        ? await search(page, positional[0], positiveInt(flags.max, 8, 'max'))
        : await fetchPage(page, positional[0], positiveInt(flags['max-chars'], 20000, 'max-chars'));
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    await browser.close().catch(() => {});
    fail(`${command} failed: ${error.message.split('\n')[0]}`);
  }
  await browser.close();
}

main();
