const OG_LOCALES = {
  uk: 'uk_UA',
  en: 'en_US',
  pl: 'pl_PL',
  ru: 'ru_RU',
  ko: 'ko_KR',
};

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeAttr(str) {
  return escapeHtml(str).replaceAll('"', '&quot;');
}

/**
 * Generates localized static HTML for a non-default locale subpath (`/bouncy/<lang>/`).
 * @param {string} baseHtml - Built `dist/index.html` content.
 * @param {string} lang - Target locale (`en`, `pl`, `ru`, `ko`).
 * @param {Record<string, string>} dict - Translation dictionary for `lang`.
 * @param {string} [baseUrl='https://sivochka.com/bouncy']
 * @returns {string}
 */
export function buildLocaleHtml(baseHtml, lang, dict, baseUrl = 'https://sivochka.com/bouncy') {
  const pageUrl = `${baseUrl}/${lang}/`;
  const title = dict.docTitle || '';
  const description = dict.docDescription || '';
  const ogLocale = OG_LOCALES[lang] || 'uk_UA';

  let html = baseHtml
    .replace(/<html lang="[^"]*">/, `<html lang="${lang}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta name="description" content="[^"]*"\s*\/>/,
      `<meta name="description" content="${escapeAttr(description)}" />`
    )
    .replace(
      /<link rel="canonical" href="[^"]*"\s*\/>/,
      `<link rel="canonical" href="${pageUrl}" />`
    )
    .replace(
      /<meta property="og:title" content="[^"]*"\s*\/>/,
      `<meta property="og:title" content="${escapeAttr(title)}" />`
    )
    .replace(
      /<meta property="og:description" content="[^"]*"\s*\/>/,
      `<meta property="og:description" content="${escapeAttr(description)}" />`
    )
    .replace(
      /<meta property="og:url" content="[^"]*"\s*\/>/,
      `<meta property="og:url" content="${pageUrl}" />`
    )
    .replace(
      /<meta property="og:locale" content="[^"]*"\s*\/>/,
      `<meta property="og:locale" content="${ogLocale}" />`
    )
    .replace(
      /<meta name="twitter:title" content="[^"]*"\s*\/>/,
      `<meta name="twitter:title" content="${escapeAttr(title)}" />`
    )
    .replace(
      /<meta name="twitter:description" content="[^"]*"\s*\/>/,
      `<meta name="twitter:description" content="${escapeAttr(description)}" />`
    )
    .replace(/(href|src)="\.\//g, '$1="../');

  html = html.replace(
    /data-i18n-aria="([^"]+)"\s+aria-label="[^"]*"/g,
    (match, key) => (dict[key] ? `data-i18n-aria="${key}" aria-label="${escapeAttr(dict[key])}"` : match)
  );

  html = html.replace(
    /(<([a-z0-9]+)[^>]*\bdata-i18n="([^"]+)"[^>]*>)([^<]*)(<\/\2>)/gi,
    (match, open, tag, key, _text, close) =>
      dict[key] ? `${open}${escapeHtml(dict[key])}${close}` : match
  );

  html = html.replace(
    /(<([a-z0-9]+)[^>]*\bdata-i18n-html="([^"]+)"[^>]*>)([\s\S]*?)(<\/\2>)/gi,
    (match, open, tag, key, _inner, close) =>
      dict[key] ? `${open}${dict[key]}${close}` : match
  );

  return html;
}
