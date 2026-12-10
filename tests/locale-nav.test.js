import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  getPathLocale,
  getAppBasePath,
  resolveInitialLocale,
  resolveLocaleRedirect,
  PATH_LOCALES,
} from '../src/game/locale-nav.js';
import { SUPPORTED_LANGS, translations } from '../src/ui/i18n.js';
import { buildLocaleHtml } from '../scripts/locale-pages.mjs';

describe('locale-nav', () => {
  it('extracts locale segment from pathnames', () => {
    expect(getPathLocale('/bouncy/')).toBeNull();
    expect(getPathLocale('/bouncy/index.html')).toBeNull();
    expect(getPathLocale('/bouncy/en/')).toBe('en');
    expect(getPathLocale('/bouncy/en')).toBe('en');
    expect(getPathLocale('/bouncy/pl/index.html')).toBe('pl');
    expect(getPathLocale('/ru/')).toBe('ru');
    expect(getPathLocale('/ko/')).toBe('ko');
    expect(getPathLocale('/bouncy/fr/')).toBeNull();
  });

  it('computes app base path without duplicating locale segments', () => {
    expect(getAppBasePath('/bouncy/')).toBe('/bouncy/');
    expect(getAppBasePath('/bouncy/index.html')).toBe('/bouncy/');
    expect(getAppBasePath('/bouncy/en/')).toBe('/bouncy/');
    expect(getAppBasePath('/bouncy/ko/index.html')).toBe('/bouncy/');
    expect(getAppBasePath('/')).toBe('/');
    expect(getAppBasePath('/pl/')).toBe('/');
  });

  it('resolves loop-proof absolute redirects for ?lang=', () => {
    expect(resolveLocaleRedirect({
      pathname: '/bouncy/',
      search: '?lang=en',
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('/bouncy/en/');

    expect(resolveLocaleRedirect({
      pathname: '/bouncy/',
      search: '?lang=uk',
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('/bouncy/');

    expect(resolveLocaleRedirect({
      pathname: '/bouncy/en/',
      search: '?lang=pl',
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('/bouncy/pl/');

    expect(resolveLocaleRedirect({
      pathname: '/bouncy/en/',
      search: '?lang=uk',
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('/bouncy/');

    // Strips ?lang= even when already on /en/ so it never loops
    expect(resolveLocaleRedirect({
      pathname: '/bouncy/en/',
      search: '?lang=en',
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('/bouncy/en/');

    expect(resolveLocaleRedirect({
      pathname: '/bouncy/',
      search: '?lang=ko&debug=1',
      hash: '#faq',
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('/bouncy/ko/?debug=1#faq');

    expect(resolveLocaleRedirect({
      pathname: '/bouncy/en/',
      search: '',
      supportedLangs: SUPPORTED_LANGS,
    })).toBeNull();

    expect(resolveLocaleRedirect({
      pathname: '/bouncy/',
      search: '?lang=fr',
      supportedLangs: SUPPORTED_LANGS,
    })).toBeNull();
  });

  it('builds per-locale static HTML with self-canonical and relative ../ assets', () => {
    const baseHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    for (const lang of PATH_LOCALES) {
      const html = buildLocaleHtml(baseHtml, lang, translations[lang]);
      expect(html).toContain(`<html lang="${lang}">`);
      expect(html).toContain(`<link rel="canonical" href="https://sivochka.com/bouncy/${lang}/" />`);
      expect(html).toContain(`<meta property="og:url" content="https://sivochka.com/bouncy/${lang}/" />`);
      expect(html).toContain(`<title>${translations[lang].docTitle.replaceAll('&', '&amp;')}</title>`);
      expect(html).toContain('href="../manifest.webmanifest"');
      expect(html).toContain('href="../icon.svg"');
      expect(html).toContain('src="../src/main.js"');
      expect(html).toContain('hreflang="x-default" href="https://sivochka.com/bouncy/"');
      expect(html).toContain('hreflang="uk" href="https://sivochka.com/bouncy/"');
      expect(html).toContain(`hreflang="${lang}" href="https://sivochka.com/bouncy/${lang}/"`);
      expect(html).toContain(translations[lang].faqHeading.replaceAll('&', '&amp;'));
      expect(html).toContain(translations[lang].guideHeading.replaceAll('&', '&amp;'));
    }
  });

  it('resolves initial locale with en fallback for unsupported browser languages and bot-safe uk root', () => {
    expect(resolveInitialLocale({
      pathname: '/bouncy/',
      hasSavedState: false,
      isBot: false,
      languages: ['it-IT', 'fr-FR'],
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('en');

    expect(resolveInitialLocale({
      pathname: '/bouncy/',
      hasSavedState: false,
      isBot: false,
      languages: [],
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('en');

    expect(resolveInitialLocale({
      pathname: '/bouncy/',
      hasSavedState: false,
      isBot: false,
      languages: ['uk-UA', 'en-US'],
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('uk');

    expect(resolveInitialLocale({
      pathname: '/bouncy/',
      hasSavedState: false,
      isBot: false,
      languages: ['pl-PL'],
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('pl');

    expect(resolveInitialLocale({
      pathname: '/bouncy/',
      hasSavedState: false,
      isBot: true,
      languages: ['it-IT'],
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('uk');

    expect(resolveInitialLocale({
      pathname: '/bouncy/ko/',
      hasSavedState: false,
      isBot: false,
      languages: ['it-IT'],
      supportedLangs: SUPPORTED_LANGS,
    })).toBe('ko');

    expect(resolveInitialLocale({
      pathname: '/bouncy/',
      hasSavedState: true,
      isBot: false,
      languages: ['it-IT'],
      supportedLangs: SUPPORTED_LANGS,
    })).toBeNull();
  });
});
