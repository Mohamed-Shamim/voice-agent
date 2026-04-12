import axios from 'axios';
import puppeteer from 'puppeteer';
import { cleanHtml } from './cleaner.js';

/**
 * Hybrid crawler that tries lightning-fast Axios request first.
 * If the page is empty, it means it's a SPA (Single Page App) that needs JS rendering.
 * In that case, it falls back to Puppeteer.
 */

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export async function crawlPage(url) {
  console.log(`[Crawler] 🌐 Crawling: ${url}`);
  try {
    // ── FAST MODE ─────────────────────────────────────────────────────────────
    const response = await axios.get(url, {
      headers: { 'User-Agent': USER_AGENT },
      timeout: 8000
    });

    const html = response.data;
    
    // Quick check if page relies on JS (very little text, lots of script tags)
    // Or if the body is practically empty
    const isSPASuspected = html.length < 5000 && html.includes('<script');
    
    if (isSPASuspected) {
      console.log(`[Crawler] ⚠️ SPA suspected for ${url}. Falling back to Smart Mode.`);
      return await crawlWithPuppeteer(url);
    }

    console.log(`[Crawler] ⚡ Fast Mode successful for ${url}`);
    return cleanHtml(html, url);

  } catch (error) {
    console.error(`[Crawler] ❌ Fast Mode failed for ${url}:`, error.message);
    // If it's a 4xx issue or timeout, try Smart Mode as fallback
    return await crawlWithPuppeteer(url);
  }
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
