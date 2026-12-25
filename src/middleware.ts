import { defineMiddleware } from 'astro:middleware';
import { normalizePath, resolveAdmin, sameOrigin } from './lib/auth';
import { lookupLegacyRedirect, isLegacyHtmlPath, legacyImageRedirect } from './lib/redirects';
import { DEFAULT_LANG, LANG_COOKIE, LANG_PARAM, htmlLang, langCookie, makeT, parseLang } from './lib/i18n';

export { normalizePath, sameOrigin };

const PUBLIC_ADMIN = new Set(['/admin/login', '/api/admin/login']);

const CSP =
  "default-src 'self'; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, locals } = context;
  const url = new URL(request.url);
  const normPath = normalizePath(url.pathname);
  if (!normPath) return new Response('Bad Request', { status: 400 });

  const lowerPath = normPath.toLowerCase().replace(/\/$/, '') || '/';
  const env = locals.runtime?.env;

  const newImage = legacyImageRedirect(normPath);
  if (newImage) return Response.redirect(new URL(newImage + url.search, url).toString(), 301);

  if (env?.DB && isLegacyHtmlPath(normPath)) {
    const hit = await lookupLegacyRedirect(env.DB, normPath);
    if (hit && hit.newPath.startsWith('/') && !hit.newPath.startsWith('//')) {
      return Response.redirect(new URL(hit.newPath + url.search, url).toString(), hit.status);
    }
  }

  const isAdminPage = lowerPath === '/admin' || lowerPath.startsWith('/admin/');
  const isAdminApi = lowerPath === '/api/admin' || lowerPath.startsWith('/api/admin/');
  const isApi = lowerPath === '/api' || lowerPath.startsWith('/api/');
  const isMutation = request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'OPTIONS';

  const requestedLang = parseLang(url.searchParams.get(LANG_PARAM));
  if (requestedLang && !isApi && request.method === 'GET') {
    const target = new URL(url);
    target.searchParams.delete(LANG_PARAM);
    return new Response(null, {
      status: 302,
      headers: {
        Location: target.pathname.replace(/^\/{2,}/, '/') + target.search,
        'Set-Cookie': langCookie(requestedLang, url.protocol === 'https:'),
        'Cache-Control': 'no-store',
      },
    });
  }
  const lang = parseLang(context.cookies.get(LANG_COOKIE)?.value) ?? DEFAULT_LANG;
  locals.lang = lang;
  const t = makeT(lang);

  if (isApi && isMutation && !sameOrigin(request)) {
    return Response.json({ error: t('Cross-origin request rejected', '來源不符') }, { status: 403 });
  }

  if ((isAdminPage || isAdminApi) && !PUBLIC_ADMIN.has(lowerPath)) {
    const admin = env ? await resolveAdmin(request, env) : null;
    if (!admin) {
      if (isAdminApi) return Response.json({ error: t('Not signed in or session expired', '尚未登入或登入已逾時') }, { status: 401 });
      return Response.redirect(new URL(`/admin/login?next=${encodeURIComponent(normPath + url.search)}`, url).toString(), 302);
    }
    locals.admin = admin;
  }

  const response = await next();
  const res = new Response(response.body, response);
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (!res.headers.has('Content-Security-Policy')) {
    res.headers.set('Content-Security-Policy', CSP);
  }
  if (/^text\/(html|csv)/.test(res.headers.get('Content-Type') ?? '')) {
    res.headers.set('Content-Language', htmlLang(lang));
    res.headers.append('Vary', 'Cookie');
  }
  if (isAdminPage || isAdminApi) {
    res.headers.set('Cache-Control', 'no-store');
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return res;
});
