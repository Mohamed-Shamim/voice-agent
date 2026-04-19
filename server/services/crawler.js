import axios from 'axios';
import puppeteer from 'puppeteer';
import crypto from 'crypto';
import { cleanHtml } from './cleaner.js';
import { query } from '../api/db.js';

/**
 * Hybrid crawler that tries lightning-fast Axios request first.
 * If the page is empty, it means it's a SPA (Single Page App) that needs JS rendering.
 * In that case, it falls back to Puppeteer.
 */

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export async function crawlPage(url) {
  // ── CACHE CHECK ─────────────────────────────────────────────────────────────
  try {
    const cacheRes = await query(
      `SELECT content, last_scraped_at FROM public.scraped_cache WHERE url = $1`,
      [url]
    );

    if (cacheRes.rows.length > 0) {
      const row = cacheRes.rows[0];
      const ageHours = (Date.now() - new Date(row.last_scraped_at).getTime()) / (1000 * 60 * 60);

      // Fast-path: return cached content if it's less than 24 hours old
      if (ageHours < 24 && row.content) {
        console.log(`[Crawler] 💎 Cache Hit: ${url} (Age: ${ageHours.toFixed(1)}h)`);
        return row.content;
      }
    }
  } catch (err) {
    console.warn(`[Crawler] ⚠️ Cache check failed for ${url}:`, err.message);
  }

  console.log(`[Crawler] 🌐 Crawling: ${url}`);
  let finalResult = null;

  try {
    // ── FAST MODE ─────────────────────────────────────────────────────────────
    const response = await axios.get(url, {
      headers: { 'User-Agent': USER_AGENT },
      timeout: 8000
    });

    const html = response.data;
    const isSPASuspected = html.length < 5000 && html.includes('<script');
    
    if (isSPASuspected) {
      console.log(`[Crawler] ⚠️ SPA suspected for ${url}. Falling back to Smart Mode.`);
      finalResult = await crawlWithPuppeteer(url);
    } else {
      console.log(`[Crawler] ⚡ Fast Mode successful for ${url}`);
      finalResult = cleanHtml(html, url);
    }

  } catch (error) {
    console.error(`[Crawler] ❌ Fast Mode failed for ${url}:`, error.message);
    finalResult = await crawlWithPuppeteer(url);
  }

  // ── CACHE SAVE ─────────────────────────────────────────────────────────────
  if (finalResult) {
    try {
      const hash = crypto.createHash('md5').update(finalResult).digest('hex');
      await query(`
        INSERT INTO public.scraped_cache (url, content, content_hash, last_scraped_at)
        VALUES ($1, $2, $3, NOW())
        ON CONFLICT (url) DO UPDATE SET 
          content = EXCLUDED.content, 
          content_hash = EXCLUDED.content_hash, 
          last_scraped_at = NOW()
      `, [url, finalResult, hash]);
      console.log(`[Crawler] ✅ Cached content for: ${url}`);
    } catch (err) {
      console.error(`[Crawler] ❌ Failed to save cache for ${url}:`, err.message);
    }
  }

  return finalResult;
}

/**
 * SMART MODE (Fallback)
 */
async function crawlWithPuppeteer(url) {
  console.log(`[Crawler] 🧠 Smart Mode (Puppeteer) triggered for: ${url}`);
  let browser = null;
  try {
    browser = await puppeteer.launch({
      headless: "new",
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    await page.setUserAgent(USER_AGENT);
    
    // Wait until network is idle (JS finished rendering)
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 15000 });
    
    const html = await page.content();
    console.log(`[Crawler] 🧠 Smart Mode successful for ${url}`);
    return cleanHtml(html, url);

  } catch (error) {
    console.error(`[Crawler] ❌ Smart Mode failed for ${url}:`, error.message);
    return null; // Return null if both fail
  } finally {
    if (browser) await browser.close();
  }
}
