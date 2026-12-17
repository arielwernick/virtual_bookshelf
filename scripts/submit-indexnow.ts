/**
 * Submit Virtual Bookshelf URLs to IndexNow (Bing / ChatGPT Search / Yandex / Seznam).
 *
 * Usage:
 *   npm run seo:indexnow                              # Fetches live sitemap.xml and submits all URLs
 *   npm run seo:indexnow -- /guides/my-new-guide ...  # Submits specific paths or full URLs
 */
import {
  INDEXNOW_PRODUCTION_ORIGIN,
  extractSitemapUrls,
  submitToIndexNow,
} from '../lib/utils/indexNow';

async function main() {
  const baseUrl = (process.env.INDEXNOW_BASE_URL || INDEXNOW_PRODUCTION_ORIGIN).replace(/\/+$/, '');
  const cliArgs = process.argv.slice(2).filter((arg) => arg.trim().length > 0);

  let urls: string[];
  if (cliArgs.length > 0) {
    urls = cliArgs;
  } else {
    const sitemapUrl = `${baseUrl}/sitemap.xml`;
    console.log(`Fetching ${sitemapUrl}...`);
    const res = await fetch(sitemapUrl);
    if (!res.ok) {
      console.error(`Failed to fetch sitemap (${res.status})`);
      process.exit(1);
    }
    const xml = await res.text();
    urls = extractSitemapUrls(xml);
  }

  if (urls.length === 0) {
    console.error('No URLs found to submit.');
    process.exit(1);
  }

  console.log(`Submitting ${urls.length} URL(s) to IndexNow for ${baseUrl}...`);
  const result = await submitToIndexNow(urls, { baseUrl, force: true });

  if (!result.submitted) {
    console.error('IndexNow submission failed:', result);
    process.exit(1);
  }

  console.log(`Success: IndexNow accepted ${result.count} URL(s) (HTTP ${result.status}).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
