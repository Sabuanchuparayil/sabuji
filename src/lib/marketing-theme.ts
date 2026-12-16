/**
 * The marketing site defaults to light. Only an explicit choice with the theme toggle is saved;
 * the dashboard keeps its own setting under `sabuji_theme`.
 *
 * The key is versioned because the old provider saved "dark" for every visitor on load, which
 * would otherwise keep returning visitors on dark without them ever choosing it.
 */
export const MARKETING_THEME_STORAGE_KEY = "sabuji_marketing_theme_v2";

export type MarketingTheme = "light" | "dark";

export const DEFAULT_MARKETING_THEME: MarketingTheme = "light";

/** Top-level routes rendered by app/(marketing). Keep in sync with that folder. */
export const MARKETING_PATH_PREFIXES = [
  "/business",
  "/compare",
  "/data-deletion",
  "/pricing",
  "/privacy",
  "/pulse",
  "/pulse-scan",
  "/signin",
  "/strategy",
  "/terms",
] as const;

export const isMarketingPath = (pathname: string): boolean =>
  pathname === "/" ||
  MARKETING_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

/**
 * Runs before paint so the first frame already has the right theme. Marketing pages use the
 * saved marketing choice (default light); every other page keeps the dashboard behaviour.
 */
export const themeBootScript = (): string => {
  const prefixes = JSON.stringify(MARKETING_PATH_PREFIXES);
  return `(function(){try{var p=location.pathname;var mk=p==='/'||${prefixes}.some(function(x){return p===x||p.indexOf(x+'/')===0});var dark;if(mk){dark=localStorage.getItem('${MARKETING_THEME_STORAGE_KEY}')==='dark'}else{var t=localStorage.getItem('sabuji_theme')||localStorage.getItem('sabuji-theme');dark=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme:dark)').matches)}var r=document.documentElement;r.classList.toggle('dark',dark);r.classList.toggle('light',!dark);r.style.colorScheme=dark?'dark':'light';var loc=localStorage.getItem('sabuji-locale');var langs=['en','ar','hi','ur','bn','ta','te','ml'];if(loc&&langs.indexOf(loc)>=0){r.lang=loc;r.dir=(loc==='ar'||loc==='ur')?'rtl':'ltr'}}catch(e){}})()`;
};
