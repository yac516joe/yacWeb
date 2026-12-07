const ALLOWED = new Set(['p', 'br', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'u', 'blockquote', 'hr', 'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span', 'div']);
const VOID = new Set(['br', 'hr', 'img']);
const ATTRS: Record<string, string[]> = { a: ['href', 'title'], img: ['src', 'alt', 'title', 'width', 'height'] };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16) || 0))
    .replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(parseInt(d, 10) || 0));
}

function safeUrl(v: string, kind: 'href' | 'src'): string | null {
  const decoded = decodeEntities(v).replace(/[\u0000-\u0020]+/g, '');
  if (/["'<>\\]/.test(decoded)) return null;
  if (/^(https?:|mailto:|tel:)/i.test(decoded) && !(kind === 'src' && /^(mailto|tel):/i.test(decoded))) return v.trim();
  if (/^(\/|#|\.\.?\/)/.test(decoded) && !decoded.startsWith('//')) return v.trim();
  return null;
}

/** 檢查後台圖片欄位網址是否安全（僅允許站內相對路徑或不含引號／空白的 http(s) 網址）。 */
export function isSafeMediaUrl(url: string): boolean {
  const u = url.trim();
  if (!u || u.length > 500 || /[\u0000-\u0020"'<>\\]/.test(u)) return false;
  if (u.startsWith('/')) return !u.startsWith('//') && !u.includes('..');
  return /^https?:\/\/[^\s"'<>\\]+$/i.test(u);
}

/** 清理搜尋關鍵字：移除控制字元、引號與尖括號，避免反射至 HTML 屬性。 */
export function cleanQuery(raw: string | null | undefined, max = 80): string {
  if (!raw) return '';
  return raw.replace(/[\u0000-\u001f<>"'`\\]/g, '').trim().slice(0, max);
}

/** 安全序列化為嵌入 <script> 的 JSON（轉義 <、>、& 與行分隔符，防止 </script> 跳脫）。 */
export function safeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** 以白名單過濾 HTML：只保留基本排版標籤與安全屬性，其餘標籤剝除、script/style 連同內容移除。 */
export function sanitizeHtml(input: string): string {
  const src = input.replace(/<(script|style|iframe|object|embed)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  const open: string[] = [];
  let out = '';
  let last = 0;
  const tag = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  for (let m = tag.exec(src); m; m = tag.exec(src)) {
    out += esc(src.slice(last, m.index)).replace(/&amp;(amp|lt|gt|quot|nbsp|#\d+);/g, '&$1;');
    last = tag.lastIndex;
    const name = m[2].toLowerCase();
    if (!ALLOWED.has(name)) continue;
    if (m[1]) {
      const i = open.lastIndexOf(name);
      if (i >= 0) {
        out += open.splice(i).reverse().map((t) => `</${t}>`).join('');
      }
      continue;
    }
    let attrs = '';
    const allow = ATTRS[name] ?? [];
    const re = /([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
    for (let a = re.exec(m[3]); a; a = re.exec(m[3])) {
      const k = a[1].toLowerCase();
      if (!allow.includes(k)) continue;
      const raw = (a[2] ?? a[3] ?? a[4] ?? '').replace(/&amp;/g, '&');
      const v = k === 'href' || k === 'src' ? safeUrl(raw, k) : raw;
      if (v !== null) attrs += ` ${k}="${esc(v)}"`;
    }
    if (name === 'a' && attrs.includes('href=')) attrs += ' rel="noopener noreferrer"';
    out += `<${name}${attrs}>`;
    if (!VOID.has(name)) open.push(name);
  }
  out += esc(src.slice(last)).replace(/&amp;(amp|lt|gt|quot|nbsp|#\d+);/g, '&$1;');
  out += open.reverse().map((t) => `</${t}>`).join('');
  return out;
}
