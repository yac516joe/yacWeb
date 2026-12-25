import { describe, expect, it } from 'vitest';
import {
  clearLoginFailures,
  createSessionToken,
  hashPassword,
  isLoginBlocked,
  normalizePath,
  readCookie,
  recordLoginFailure,
  sameOrigin,
  sessionSecret,
  verifyPassword,
  verifySessionToken,
} from '../src/lib/auth';
import { legacyKey, isLegacyHtmlPath, legacyImageRedirect } from '../src/lib/redirects';
import { cleanQuery, isSafeMediaUrl, safeJson, sanitizeHtml } from '../src/lib/sanitize';
import { parseInquiry } from '../src/lib/inquiry';
import { normalizeRef } from '../src/lib/columns';
import { searchTokens, type ProductDetail } from '../src/lib/queries';
import { parseValues, getResources, validateColumns } from '../src/lib/admin-resources';
import { csvToProducts, parseCsv, parseProductInput } from '../src/lib/admin-products';
import { clientIp, normalizeIp } from '../src/lib/admin-crud';
import { expandProduct, productsToCsv, sanitizeCsvCell } from '../src/lib/table';
import type { ColumnDef } from '../src/lib/columns';
import { langHref, localizeText, makeT, parseLang, pick, useI18n } from '../src/lib/i18n';

const zh = makeT('zh');

describe('auth', () => {
  it('hashes and verifies passwords', async () => {
    const h = await hashPassword('s3cret!', 1000);
    expect(h.startsWith('pbkdf2_sha256$1000$')).toBe(true);
    expect(await verifyPassword('s3cret!', h)).toBe(true);
    expect(await verifyPassword('wrong', h)).toBe(false);
    expect(await verifyPassword('x', undefined)).toBe(false);
    expect(await verifyPassword('x', 'garbage')).toBe(false);
  });

  it('signs and verifies session tokens', async () => {
    const secret = 'x'.repeat(40);
    const t = await createSessionToken('admin', secret, 60, 1_000_000);
    expect(await verifySessionToken(t, secret, 1_000_000)).toBe('admin');
    expect(await verifySessionToken(t, secret, 1_000_000 + 61_000)).toBeNull();
    expect(await verifySessionToken(t, 'y'.repeat(40), 1_000_000)).toBeNull();
    expect(await verifySessionToken(t + 'a', secret, 1_000_000)).toBeNull();
    expect(await verifySessionToken(t, 'short', 1_000_000)).toBeNull();
  });

  it('reads cookies', () => {
    expect(readCookie('a=1; yac_admin=tok; b=2', 'yac_admin')).toBe('tok');
    expect(readCookie(null, 'a')).toBeUndefined();
  });

  it('invalidates session tokens when ADMIN_PASSWORD_HASH changes', async () => {
    const baseSecret = 's'.repeat(40);
    const s1 = sessionSecret({ SESSION_SECRET: baseSecret, ADMIN_PASSWORD_HASH: 'hash_v1' })!;
    const s2 = sessionSecret({ SESSION_SECRET: baseSecret, ADMIN_PASSWORD_HASH: 'hash_v2' })!;
    const tok = await createSessionToken('admin', s1, 60, 1_000_000);
    expect(await verifySessionToken(tok, s1, 1_000_000)).toBe('admin');
    expect(await verifySessionToken(tok, s2, 1_000_000)).toBeNull();
  });

  it('enforces login rate limit in memory even if D1 fails', async () => {
    const brokenDb = {
      prepare: () => ({
        bind: () => ({
          first: async () => {
            throw new Error('D1 quota exceeded');
          },
          run: async () => {
            throw new Error('D1 quota exceeded');
          },
        }),
      }),
      batch: async () => {
        throw new Error('D1 quota exceeded');
      },
    } as unknown as D1Database;
    const ip = '203.0.113.99';
    for (let i = 0; i < 5; i++) {
      await recordLoginFailure(brokenDb, ip, 10_000_000).catch(() => {});
    }
    expect(await isLoginBlocked(brokenDb, ip, 10_000_000)).toBe(true);
    await clearLoginFailures(brokenDb, ip).catch(() => {});
    expect(await isLoginBlocked(brokenDb, ip, 10_000_000)).toBe(false);
  });
});

describe('legacy redirects', () => {
  it('normalizes legacy paths', () => {
    expect(legacyKey('/CVJ/Toyota.html')).toBe('/cvj/toyota.html');
    expect(legacyKey('/a/b.htm')).toBe('/a/b.html');
    expect(legacyKey('/%E4%B8%AD.html')).toBe('/中.html');
    expect(isLegacyHtmlPath('/x/y.HTML')).toBe(true);
    expect(isLegacyHtmlPath('/x/y.jpg')).toBe(false);
  });
  it('redirects old image URLs to /images', () => {
    expect(legacyImageRedirect('/cvj/new/AA-02.jpg')).toBe('/images/cvj/new/AA-02.jpg');
    expect(legacyImageRedirect('/pics/company-1s.JPG')).toBe('/images/pics/company-1s.JPG');
    expect(legacyImageRedirect('/images/cvj/a.jpg')).toBeNull();
    expect(legacyImageRedirect('/media/a.jpg')).toBeNull();
    expect(legacyImageRedirect('/cvj/toyota.html')).toBeNull();
  });
});

describe('sanitizeHtml & security helpers', () => {
  it('keeps basic markup and strips dangerous content', () => {
    expect(sanitizeHtml('<p>Hi <strong>there</strong></p>')).toBe('<p>Hi <strong>there</strong></p>');
    expect(sanitizeHtml('<script>alert(1)</script><p>x</p>')).toBe('<p>x</p>');
    expect(sanitizeHtml('<a href="javascript:alert(1)" onclick="x()">a</a>')).toBe('<a>a</a>');
    expect(sanitizeHtml('<a href="&#106;avascript:alert(1)">a</a>')).toBe('<a>a</a>');
    expect(sanitizeHtml('<a href="&#x6a;avascript:alert(1)">a</a>')).toBe('<a>a</a>');
    expect(sanitizeHtml('<a href="https://e.com/?a=1&b=2">a</a>')).toContain('href="https://e.com/?a=1&amp;b=2"');
    expect(sanitizeHtml('<img src="/x.jpg" onerror="x()">')).toBe('<img src="/x.jpg">');
    expect(sanitizeHtml('<img src="data:text/html,x">')).toBe('<img>');
    expect(sanitizeHtml('1 < 2 & 3')).toBe('1 &lt; 2 &amp; 3');
    expect(sanitizeHtml('<p>open')).toBe('<p>open</p>');
  });

  it('escapes script breakout sequences in safeJson and cleans search queries', () => {
    const json = safeJson({ x: '</SCRIPT><script>alert(1)</script>' });
    expect(json).not.toContain('</');
    expect(JSON.parse(json)).toEqual({ x: '</SCRIPT><script>alert(1)</script>' });
    expect(cleanQuery('https://a.b/?x=&" autofocus onfocus="alert(1)')).not.toContain('"');
    expect(cleanQuery('<b>AA-02</b>')).toBe('bAA-02/b');
  });

  it('validates media URLs', () => {
    expect(isSafeMediaUrl('/images/cvj/new/AA-02.jpg')).toBe(true);
    expect(isSafeMediaUrl('https://cdn.example.com/a.jpg')).toBe(true);
    expect(isSafeMediaUrl('//evil.com/a.jpg')).toBe(false);
    expect(isSafeMediaUrl('https://evil.com/a.jpg" onerror="alert(1)')).toBe(false);
    expect(isSafeMediaUrl('javascript:alert(1)')).toBe(false);
  });

  it('normalizes middleware paths and checks sameOrigin strictly', () => {
    expect(normalizePath('/%61dmin/inquiries')).toBe('/admin/inquiries');
    expect(normalizePath('//admin///products')).toBe('/admin/products');
    expect(normalizePath('/%2561dmin')).toBeNull();
    expect(normalizePath('/admin\\x')).toBeNull();

    expect(sameOrigin(new Request('https://www.yac.com.tw/api/inquiry', { method: 'POST' }))).toBe(false);
    expect(
      sameOrigin(
        new Request('https://www.yac.com.tw/api/inquiry', {
          method: 'POST',
          headers: { origin: 'https://www.yac.com.tw' },
        }),
      ),
    ).toBe(true);
    expect(
      sameOrigin(
        new Request('https://www.yac.com.tw/api/inquiry', {
          method: 'POST',
          headers: { origin: 'https://evil.example' },
        }),
      ),
    ).toBe(false);
    expect(
      sameOrigin(
        new Request('https://www.yac.com.tw/api/inquiry', {
          method: 'POST',
          headers: { origin: 'https://www.yac.com.tw', 'sec-fetch-site': 'cross-site' },
        }),
      ),
    ).toBe(false);
  });

  it('normalizes IPv6 to /64 and prevents X-Forwarded-For spoofing on production hosts', () => {
    expect(normalizeIp('2001:db8:1234:5678:aaaa:bbbb:cccc:dddd')).toBe('2001:0db8:1234:5678::/64');
    expect(normalizeIp('2001:db8:1234:5678::1')).toBe('2001:0db8:1234:5678::/64');
    expect(
      clientIp(
        new Request('https://www.yac.com.tw/api/inquiry', {
          headers: { 'x-forwarded-for': '1.2.3.4' },
        }),
      ),
    ).toBeNull();
    expect(
      clientIp(
        new Request('https://www.yac.com.tw/api/inquiry', {
          headers: { 'cf-connecting-ip': '198.51.100.7', 'x-forwarded-for': '1.2.3.4' },
        }),
      ),
    ).toBe('198.51.100.7');
  });
});

describe('search helpers', () => {
  it('normalizes reference numbers', () => {
    expect(normalizeRef('43-210/A')).toBe(normalizeRef('43210a'));
    expect(normalizeRef(' ab - 12 ')).toBe(normalizeRef('AB12'));
  });
  it('splits tokens and caps at 5', () => {
    expect(searchTokens('  a  b ')).toEqual(['a', 'b']);
    expect(searchTokens('1 2 3 4 5 6 7')).toHaveLength(5);
    expect(searchTokens('   ')).toEqual([]);
  });
});

describe('admin resource validation', () => {
  it('validates column definitions', () => {
    expect(validateColumns([{ key: 'yac', label: 'YAC', source: 'yac' }], zh)).toBeNull();
    expect(validateColumns([], zh)).not.toBeNull();
    expect(validateColumns([{ key: 'a', label: 'A', source: 'bogus' }], zh)).not.toBeNull();
    expect(
      validateColumns(
        [
          { key: 'a', label: 'A', source: 'yac' },
          { key: 'a', label: 'B', source: 'photo' },
        ],
        zh,
      ),
    ).toMatch(/重複/);
  });

  it('parses news input and rejects bad slugs', () => {
    const def = getResources(zh).news;
    const ok = parseValues(def, { slug: 'new-1', title_zh: '標題', is_published: true, published_at: '' }, 'create', zh);
    expect('values' in ok && ok.values.slug).toBe('new-1');
    expect('values' in ok && ok.values.is_published).toBe(1);
    expect(parseValues(def, { slug: 'bad slug', title_zh: 'x' }, 'create', zh)).toHaveProperty('error');
    expect(parseValues(def, { slug: 'ok', title_zh: '' }, 'create', zh)).toHaveProperty('error');
  });

  it('skips createOnly fields on update', () => {
    const def = getResources(zh)['site-pages'];
    const r = parseValues(def, { title: 'T', content_json: '{"a":1}' }, 'update', zh);
    expect('values' in r && 'page_key' in r.values).toBe(false);
  });
});

const columns: ColumnDef[] = [
  { key: 'yac', label: 'YAC No.', source: 'yac' },
  { key: 'model', label: 'Car Model', source: 'app.car_model' },
  { key: 'year', label: 'Year', source: 'app.year_range' },
  { key: 'a', label: 'A', short: 'A', source: 'spec.a' },
  { key: 'oem', label: 'OEM', source: 'ref.OEM' },
  { key: 'photo', label: 'Photo', source: 'photo' },
];

function product(): ProductDetail {
  return {
    id: 1,
    page_id: 1,
    category_id: 1,
    brand_id: null,
    yac_no: 'AA-01',
    yac_no_normalized: 'aa01',
    yac_no_left: null,
    car_series: null,
    specs_json: '{"a":"25"}',
    notes: null,
    primary_image_url: '/x.jpg',
    is_published: 1,
    sort_order: 0,
    legacy_source_file: null,
    specs: { a: '25' },
    apps: [
      { id: 1, product_id: 1, car_brand_text: null, car_model: 'Corolla', engine: null, transmission: null, position: null, year_range: '90-95', sort_order: 0 },
      { id: 2, product_id: 1, car_brand_text: null, car_model: 'Camry', engine: null, transmission: null, position: null, year_range: '96-', sort_order: 1 },
    ],
    refs: [
      { id: 1, product_id: 1, ref_type: 'OEM', ref_no: '111', sort_order: 0 },
      { id: 2, product_id: 1, ref_type: 'OEM', ref_no: '222', sort_order: 1 },
    ],
  };
}

describe('catalog table + CSV', () => {
  it('expands one row per application', () => {
    const rows = expandProduct(product(), columns);
    expect(rows).toHaveLength(2);
  });

  it('round-trips export → import', () => {
    const csv = productsToCsv([product()], columns, columns.map((c) => c.label));
    const parsed = csvToProducts(parseCsv(csv), columns, 1, zh);
    expect(parsed.error).toBeUndefined();
    expect(parsed.products).toHaveLength(1);
    const p = parsed.products[0];
    expect(p.yac_no).toBe('AA-01');
    expect(p.specs).toEqual({ a: '25' });
    expect(p.apps.map((a) => a.car_model)).toEqual(['Corolla', 'Camry']);
    expect(p.refs.map((r) => r.ref_no)).toEqual(['111', '222']);
    expect(p.primary_image_url).toBe('/x.jpg');
  });

  it('parses quoted CSV values and BOM', () => {
    expect(parseCsv('\uFEFFa,"b,1","c ""q"""\r\n1,2,3\n')).toEqual([
      ['a', 'b,1', 'c "q"'],
      ['1', '2', '3'],
    ]);
  });

  it('rejects mismatched column counts', () => {
    expect(csvToProducts([['a', 'b'], ['1', '2']], columns, 1, zh).error).toMatch(/欄位數不符/);
  });

  it('neutralizes CSV formula injection and preserves round-trip import', () => {
    expect(sanitizeCsvCell('=CMD|"/C calc"!A0')).toBe('\'=CMD|"/C calc"!A0');
    expect(sanitizeCsvCell('+SUM(1,2)')).toBe("'+SUM(1,2)");
    expect(sanitizeCsvCell('90-95')).toBe('90-95');
    const p = product();
    p.apps[0].car_model = '=HYPERLINK("https://evil.example")';
    const csv = productsToCsv([p], columns, columns.map((c) => c.label));
    expect(csv).toContain("'=HYPERLINK");
    const parsed = csvToProducts(parseCsv(csv), columns, 1, zh);
    expect(parsed.products[0].apps[0].car_model).toBe('=HYPERLINK("https://evil.example")');
  });

  it('validates product input', () => {
    const parse = (body: Record<string, unknown>) => parseProductInput(body, zh);
    expect(parse({ page_id: 1, yac_no: '' })).toHaveProperty('error');
    expect(parse({ page_id: 0, yac_no: 'A' })).toHaveProperty('error');
    expect(parse({ page_id: 1, yac_no: 'A', specs: { 'bad key': '1' } })).toHaveProperty('error');
    expect(parse({ page_id: 1, yac_no: 'A', primary_image_url: 'https://a.b/?x=1&y=" onerror="alert(1)' })).toHaveProperty('error');
    const ok = parse({ page_id: 1, yac_no: 'A', apps: [{ car_model: 'X' }, {}], refs: [{ ref_type: 'oem', ref_no: '1' }, { ref_type: 'oem', ref_no: '' }] });
    expect('value' in ok && ok.value.apps).toHaveLength(1);
    expect('value' in ok && ok.value.refs).toEqual([{ ref_type: 'OEM', ref_no: '1' }]);
  });
});

describe('inquiry', () => {
  const base = { name: ' 王小明 ', email: 'a@b.com', items: [{ yac: 'AA-02', series: 'Audi' }, { yac: '' }] };
  it('驗證並整理欄位', () => {
    const r = parseInquiry(base, zh);
    expect('value' in r && r.value.name).toBe('王小明');
    expect('value' in r && r.value.items).toEqual([{ yac: 'AA-02', series: 'Audi' }]);
  });
  it('拒絕缺少姓名、錯誤 Email 或空清單', () => {
    expect('error' in parseInquiry({ ...base, name: '' }, zh)).toBe(true);
    expect('error' in parseInquiry({ ...base, email: 'nope' }, zh)).toBe(true);
    expect('error' in parseInquiry({ ...base, items: [] }, zh)).toBe(true);
    expect('error' in parseInquiry(null, zh)).toBe(true);
  });
});

describe('i18n', () => {
  it('defaults to English and switches only on known values', () => {
    expect(useI18n({}).t('Home', '首頁')).toBe('Home');
    expect(useI18n({ lang: 'zh' }).t('Home', '首頁')).toBe('首頁');
    expect(parseLang('zh')).toBe('zh');
    expect(parseLang('fr')).toBeNull();
  });

  it('prefers English content and cleans full-width text in the fallback', () => {
    expect(pick('en', '中文', 'English')).toBe('English');
    expect(pick('en', 'ATV-AD（二）', ' ')).toBe('ATV-AD (2)');
    expect(pick('zh', '中文', 'English')).toBe('中文');
    expect(localizeText('A、B（新開發）', 'en')).toBe('A, B (New)');
    expect(localizeText('A、B', 'zh')).toBe('A、B');
  });

  it('keeps the query string when switching language', () => {
    expect(langHref(new URL('https://x.test//search?q=AA&lang=en'), 'zh')).toBe('/search?q=AA&lang=zh');
  });
});
