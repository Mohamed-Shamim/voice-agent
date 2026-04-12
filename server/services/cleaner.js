import * as cheerio from 'cheerio';

export function cleanHtml(html, url) {
  const $ = cheerio.load(html);

  // 1. Extract JSON-LD structured data (Product, FAQPage, etc.)
  let structuredData = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const content = $(el).html();
      if (content) {
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed)) {
          structuredData.push(...parsed);
        } else {
          structuredData.push(parsed);
        }
      }
    } catch (e) {
      // Ignore invalid JSON
    }
  });

  // Extract meta tags for fallback info
  const title = $('title').text().trim() || $('meta[property="og:title"]').attr('content') || '';
  const description = $('meta[name="description"]').attr('content') || $('meta[property="og:description"]').attr('content') || '';

  // 2. Remove noise and non-content elements
  const noiseSelectors = [
    'nav', 'footer', 'aside', 'header', 'script', 'style', 'noscript', 'iframe', 
    'svg', '[role="navigation"]', '[role="banner"]', '[role="contentinfo"]', 
    'form', '.menu', '.nav', '.footer', '.sidebar', '#disqus_thread', '.comments'
  ];
  $(noiseSelectors.join(', ')).remove();

  // 3. Extract Block Level Text carefully
  // We want to add newlines for block elements so they chunk well
  const blockElements = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'section', 'article', 'li']);
  
  let contentParts = [];
  $('*').each((i, el) => {
    // Only capture direct text nodes of these elements to avoid duplicating text of children
    // Actually, Cheerio allows us to just replace block tags with newlines and use raw parsing
  });

  // Alternative approach: just replace block tags with trailing newline, then get text
  $('br').replaceWith('\n');
  $('p, h1, h2, h3, h4, h5, h6, div, li, article, section').append('\n\n');

  let textContent = $('body').text() || $.text();

  // Clean up whitespace
  textContent = textContent
    .split('\n')
    .map(line => line.trim().replace(/\s+/g, ' '))
    .filter(line => line.length > 0)
    .join('\n');

  return {
    url,
    title,
    description,
    textContent,
    structuredData
  };
}
