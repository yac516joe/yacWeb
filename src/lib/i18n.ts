// 中英雙語：預設英文，使用者以 ?lang=en|zh 切換後記在 cookie。
// 介面字串一律寫成 t('English', '中文')，兩種語言放在一起。

export type Lang = 'en' | 'zh';
export type T = (en: string, zh: string) => string;

export const DEFAULT_LANG: Lang = 'en';
export const LANG_COOKIE = 'yac_lang';
export const LANG_PARAM = 'lang';

export function parseLang(v: unknown): Lang | null {
  return v === 'en' || v === 'zh' ? v : null;
}

export function makeT(lang: Lang): T {
  return lang === 'zh' ? (_en, zh) => zh : (en) => en;
}

export function useI18n(locals: { lang?: Lang }) {
  const lang = locals.lang ?? DEFAULT_LANG;
  return { lang, t: makeT(lang) };
}

export const htmlLang = (lang: Lang) => (lang === 'zh' ? 'zh-Hant' : 'en');

/** 保留目前路徑與查詢字串，只換語言。 */
export function langHref(url: URL, lang: Lang): string {
  const u = new URL(url);
  u.searchParams.set(LANG_PARAM, lang);
  return u.pathname.replace(/^\/{2,}/, '/') + u.search;
}

export function langCookie(lang: Lang, secure: boolean): string {
  return `${LANG_COOKIE}=${lang}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly${secure ? '; Secure' : ''}`;
}

/** 英文介面下，把舊資料中的全形標點與固定中文註記換成英文寫法。 */
export function localizeText(s: string, lang: Lang): string {
  if (lang === 'zh' || !s) return s;
  return s
    .replace(/（新開發）/g, ' (New)')
    .replace(/（二）/g, ' (2)')
    .replace(/[、，]/g, ', ')
    .replace(/；/g, '; ')
    .replace(/：/g, ': ')
    .replace(/。/g, '. ')
    .replace(/（/g, ' (')
    .replace(/）/g, ') ')
    .replace(/／/g, ' / ')
    .replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** 資料庫內容：英文介面優先用英文欄位，未填寫時退回中文原文。 */
export function pick(lang: Lang, zh: string, en: string | null | undefined): string {
  return lang === 'zh' ? zh : en?.trim() || localizeText(zh, lang);
}
