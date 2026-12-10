export const PATH_LOCALES = ['en', 'pl', 'ru', 'ko'];

const PATH_LOCALE_RE = /\/(en|pl|ru|ko)(?:\/(?:index\.html)?)?$/;

/**
 * Extracts the locale segment from a URL pathname if present.
 * @param {string} pathname
 * @returns {string | null}
 */
export function getPathLocale(pathname) {
  const match = String(pathname || '').match(PATH_LOCALE_RE);
  return match ? match[1] : null;
}

/**
 * Computes the app root path (always ending with `/`) from a pathname.
 * @param {string} pathname
 * @returns {string}
 */
export function getAppBasePath(pathname) {
  let base = String(pathname || '/');
  if (PATH_LOCALE_RE.test(base)) {
    base = base.replace(PATH_LOCALE_RE, '/');
  } else {
    base = base.replace(/\/index\.html$/, '/');
  }
  if (!base.endsWith('/')) base += '/';
  return base.startsWith('/') ? base : `/${base}`;
}

/**
 * Resolves a loop-proof absolute path redirect when `?lang=` is present.
 * Returns null if no redirect is needed.
 * @param {{ pathname: string, search: string, hash?: string, supportedLangs: string[] }} opts
 * @returns {string | null}
 */
export function resolveLocaleRedirect({ pathname, search, hash = '', supportedLangs }) {
  const params = new URLSearchParams(search || '');
  const urlLang = params.get('lang');
  if (!urlLang || !supportedLangs.includes(urlLang)) return null;

  const basePath = getAppBasePath(pathname);
  const targetPath = urlLang === 'uk' ? basePath : `${basePath}${urlLang}/`;
  params.delete('lang');
  const nextSearch = params.toString();
  return `${targetPath}${nextSearch ? `?${nextSearch}` : ''}${hash || ''}`;
}

/**
 * Resolves the initial UI locale for the app.
 * - Already on a locale path (`/en/`, `/pl/`, `/ru/`, `/ko/`) -> returns that locale (loop-proof).
 * - Returning visitor (`hasSavedState`) -> returns `null` so saved `settings.lang` is used.
 * - Bot/crawler on root -> returns `'uk'` so canonical root stays Ukrainian.
 * - First-time real visitor on root -> first matching browser language in `supportedLangs`, or `'en'`.
 * @param {{ pathname: string, hasSavedState?: boolean, isBot?: boolean, languages?: readonly string[], supportedLangs: readonly string[] }} opts
 * @returns {string | null}
 */
export function resolveInitialLocale({
  pathname,
  hasSavedState = false,
  isBot = false,
  languages = [],
  supportedLangs = [],
} = {}) {
  const pathLang = getPathLocale(pathname);
  if (pathLang) return pathLang;
  if (hasSavedState) return null;
  if (isBot) return 'uk';

  for (const lang of languages || []) {
    const base = String(lang || '').toLowerCase().split('-')[0];
    if (supportedLangs.includes(base)) return base;
  }
  return 'en';
}
