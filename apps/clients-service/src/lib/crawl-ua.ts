/**
 * Browser-like User-Agent for crawling public websites.
 *
 * Many sites (especially Shopify, Cloudflare-protected e-commerce, etc.) block
 * non-browser User-Agent strings outright with 403/503. Using a real-browser-style
 * UA avoids those blocks while still being identifiable via the appended product
 * token for operators who check their access logs.
 */
export const CRAWL_UA =
  "Mozilla/5.0 (compatible; SabujiBot/2.0; +https://sabuji.com/bot) AppleWebKit/537.36 (KHTML, like Gecko)";
