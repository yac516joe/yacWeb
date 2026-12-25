import { isSafeMediaUrl } from './sanitize';
import type { T } from './i18n';

// 後台資源設定：表單欄位、列表欄位與驗證規則。
// 通用 CRUD（/api/admin/[resource]）與後台頁面皆由此設定驅動；產品另有專用邏輯（admin-products.ts）。

export type FieldType = 'text' | 'textarea' | 'number' | 'bool' | 'select' | 'image' | 'datetime' | 'json' | 'slug';
export type OptionSource = 'categories' | 'brands' | 'hand';

export interface Opt {
  value: string | number;
  label: string;
}

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  nullable?: boolean;
  help?: string;
  options?: OptionSource;
  rows?: number;
  /** 僅新增時可填（主鍵代碼） */
  createOnly?: boolean;
  /** json 欄位的額外驗證 */
  jsonKind?: 'columns';
}

export interface ListCol {
  name: string;
  label: string;
  kind?: 'bool' | 'mono' | 'img';
}

export interface ResourceDef {
  key: string;
  label: string;
  /** 單筆名稱（標題與確認訊息用） */
  one: string;
  table: string;
  pk: string;
  titleField: string;
  titleEnField?: string;
  fields: FieldDef[];
  select: string;
  from: string;
  search: string[];
  order: string;
  listCols: ListCol[];
  canCreate: boolean;
  canDelete: boolean;
  updatedAt?: boolean;
  deleteWarn?: string;
  slugHelp?: string;
}

export function getResources(t: T): Record<string, ResourceDef> {
  const slugHelp = t('URL slug: letters, numbers and - . _. Changing it breaks old links.', '網址代碼：英數字與 - . _；變更後舊連結會失效。');
  const slug: FieldDef = { name: 'slug', label: t('URL slug', '網址代碼'), type: 'slug', required: true, help: slugHelp };
  const sortOrder: FieldDef = { name: 'sort_order', label: t('Sort order', '排序'), type: 'number' };
  const published: FieldDef = { name: 'is_published', label: t('Published', '公開顯示'), type: 'bool' };
  const codeCol: ListCol = { name: 'slug', label: t('Slug', '代碼'), kind: 'mono' };
  const publishedCol: ListCol = { name: 'is_published', label: t('Public', '公開'), kind: 'bool' };

  return {
    categories: {
      key: 'categories',
      label: t('Product lines', '產品線'),
      one: t('product line', '產品線'),
      table: 'categories',
      pk: 'id',
      titleField: 'name_zh',
      titleEnField: 'name_en',
      fields: [
        { name: 'name_zh', label: t('Name (Chinese)', '中文名稱'), type: 'text', required: true },
        { name: 'name_en', label: t('Name (English)', '英文名稱'), type: 'text', required: true },
        slug,
        { name: 'summary', label: t('Summary (Chinese)', '簡介'), type: 'textarea', rows: 3 },
        { name: 'summary_en', label: t('Summary (English)', '英文簡介'), type: 'textarea', rows: 3, nullable: true },
        { name: 'cover_image', label: t('Cover image', '封面圖'), type: 'image', nullable: true, help: t('If empty, the first product photo is used.', '留空時前台自動使用第一個產品圖。') },
        sortOrder,
        published,
      ],
      select: 'c.id, c.name_zh, c.name_en, c.slug, c.sort_order, c.is_published, (SELECT COUNT(*) FROM catalog_pages p WHERE p.category_id = c.id) AS pages',
      from: 'categories c',
      search: ['c.name_zh', 'c.name_en', 'c.slug'],
      order: 'c.sort_order, c.id',
      listCols: [
        { name: 'sort_order', label: t('Order', '排序'), kind: 'mono' },
        { name: t('name_en', 'name_zh'), label: t('Name', '名稱') },
        codeCol,
        { name: 'pages', label: t('Catalog pages', '型錄頁'), kind: 'mono' },
        publishedCol,
      ],
      canCreate: true,
      canDelete: true,
      deleteWarn: t('Deleting a product line also deletes all of its catalog pages and products. This cannot be undone.', '刪除產品線會同時刪除底下所有型錄頁與產品，且無法復原。'),
    },
    brands: {
      key: 'brands',
      label: t('Car makes', '車廠'),
      one: t('car make', '車廠'),
      table: 'brands',
      pk: 'id',
      titleField: 'name',
      fields: [
        { name: 'name', label: t('Name (English)', '名稱（英文）'), type: 'text', required: true },
        { name: 'name_zh', label: t('Name (Chinese)', '中文名稱'), type: 'text', nullable: true },
        slug,
        sortOrder,
      ],
      select: 'b.id, b.name, b.name_zh, b.slug, b.sort_order, (SELECT COUNT(*) FROM catalog_pages p WHERE p.brand_id = b.id) AS pages',
      from: 'brands b',
      search: ['b.name', 'b.name_zh', 'b.slug'],
      order: 'b.sort_order, b.name',
      listCols: [
        { name: 'name', label: t('Name', '名稱') },
        { name: 'name_zh', label: t('Chinese name', '中文') },
        codeCol,
        { name: 'pages', label: t('Catalog pages', '型錄頁'), kind: 'mono' },
      ],
      canCreate: true,
      canDelete: true,
      deleteWarn: t('After deletion, related catalog pages and products will have no car make.', '刪除車廠後，相關型錄頁與產品會變成「未指定車廠」。'),
    },
    'catalog-pages': {
      key: 'catalog-pages',
      label: t('Catalog pages', '型錄頁'),
      one: t('catalog page', '型錄頁'),
      table: 'catalog_pages',
      pk: 'id',
      titleField: 'title',
      fields: [
        { name: 'category_id', label: t('Product line', '產品線'), type: 'select', options: 'categories', required: true },
        { name: 'brand_id', label: t('Car make', '車廠'), type: 'select', options: 'brands', nullable: true },
        { name: 'title', label: t('Page title', '頁面標題'), type: 'text', required: true },
        slug,
        { name: 'hand', label: t('Driving side', '駕駛座'), type: 'select', options: 'hand', nullable: true, help: t('For parts such as steering racks that differ between LHD and RHD.', '轉向機等有左 / 右駕之分時使用。') },
        {
          name: 'columns_json',
          label: t('Column definitions (JSON)', '欄位定義 (JSON)'),
          type: 'json',
          jsonKind: 'columns',
          rows: 14,
          help: t(
            'Array of {"key","label","short"?,"source"}. source: yac, yac_left, photo, remark, app.<field>, ref.<type>, spec.<code>.',
            '陣列，每項 {"key","label","short"?,"source"}。source：yac、yac_left、photo、remark、app.<欄位>、ref.<類型>、spec.<代碼>。',
          ),
        },
        sortOrder,
        published,
      ],
      select: `p.id, p.title, p.slug, p.sort_order, p.is_published, ${t('c.name_en', 'c.name_zh')} AS category, b.name AS brand, (SELECT COUNT(*) FROM products x WHERE x.page_id = p.id) AS products`,
      from: 'catalog_pages p JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id',
      search: ['p.title', 'p.slug', 'b.name', 'c.name_zh', 'c.name_en'],
      order: 'c.sort_order, p.sort_order, p.id',
      listCols: [
        { name: 'category', label: t('Product line', '產品線') },
        { name: 'title', label: t('Title', '標題') },
        codeCol,
        { name: 'products', label: t('Products', '產品數'), kind: 'mono' },
        publishedCol,
      ],
      canCreate: true,
      canDelete: true,
      deleteWarn: t('Deleting a catalog page also deletes all products on it. This cannot be undone.', '刪除型錄頁會同時刪除頁面內所有產品，且無法復原。'),
    },
    news: {
      key: 'news',
      label: t('News', '最新產品／消息'),
      one: t('news post', '最新產品／消息'),
      table: 'news_posts',
      pk: 'id',
      titleField: 'title_zh',
      titleEnField: 'title_en',
      fields: [
        { name: 'title_zh', label: t('Title (Chinese)', '標題'), type: 'text', required: true },
        { name: 'title_en', label: t('Title (English)', '英文標題'), type: 'text', nullable: true },
        slug,
        { name: 'summary', label: t('Summary (Chinese)', '摘要'), type: 'textarea', rows: 3 },
        { name: 'summary_en', label: t('Summary (English)', '英文摘要'), type: 'textarea', rows: 3, nullable: true },
        { name: 'cover_image_url', label: t('Cover image', '封面圖'), type: 'image', nullable: true },
        { name: 'content_html', label: t('Content, Chinese (HTML)', '內文 (HTML)'), type: 'textarea', rows: 14, help: t('Basic HTML tags are allowed (p, h2, ul, a, img…).', '可使用基本 HTML 標籤（p、h2、ul、a、img…）。') },
        { name: 'content_html_en', label: t('Content, English (HTML)', '英文內文 (HTML)'), type: 'textarea', rows: 14, nullable: true, help: t('If empty, the Chinese content is shown.', '留空時英文版顯示中文內文。') },
        { name: 'published_at', label: t('Publish time', '發布時間'), type: 'datetime' },
        { name: 'is_pinned', label: t('Pinned', '置頂'), type: 'bool' },
        published,
      ],
      select: `n.id, ${t("COALESCE(NULLIF(n.title_en, ''), n.title_zh)", 'n.title_zh')} AS title, n.slug, n.published_at, n.is_pinned, n.is_published`,
      from: 'news_posts n',
      search: ['n.title_zh', 'n.title_en', 'n.slug'],
      order: 'n.is_pinned DESC, n.published_at DESC, n.id DESC',
      listCols: [
        { name: 'published_at', label: t('Published', '發布'), kind: 'mono' },
        { name: 'title', label: t('Title', '標題') },
        { name: 'is_pinned', label: t('Pinned', '置頂'), kind: 'bool' },
        publishedCol,
      ],
      canCreate: true,
      canDelete: true,
      updatedAt: true,
    },
    'site-pages': {
      key: 'site-pages',
      label: t('Site pages', '站內頁面'),
      one: t('site page', '站內頁面'),
      table: 'site_pages',
      pk: 'page_key',
      titleField: 'title',
      titleEnField: 'title_en',
      fields: [
        { name: 'page_key', label: t('Page key', '頁面代碼'), type: 'slug', required: true, createOnly: true, help: t('e.g. home, about, contact. Cannot be changed later.', '首頁 home、關於 about、聯絡 contact 等；建立後不可更改。') },
        { name: 'title', label: t('Title (Chinese)', '標題'), type: 'text', required: true },
        { name: 'title_en', label: t('Title (English)', '英文標題'), type: 'text', nullable: true },
        { name: 'content_json', label: t('Content, Chinese (JSON)', '內容 (JSON)'), type: 'json', rows: 22, help: t('Page section content. Keep the field names and edit only the text.', '頁面區塊內容；請保留原有欄位名稱，只修改文字。') },
        { name: 'content_json_en', label: t('Content, English (JSON)', '英文內容 (JSON)'), type: 'json', rows: 22, nullable: true, help: t('Same structure as the Chinese content. If empty, the Chinese content is shown.', '結構與中文內容相同；留空時英文版顯示中文內容。') },
      ],
      select: `s.page_key, ${t("COALESCE(NULLIF(s.title_en, ''), s.title)", 's.title')} AS title, s.updated_at`,
      from: 'site_pages s',
      search: ['s.page_key', 's.title', 's.title_en'],
      order: 's.page_key',
      listCols: [
        { name: 'page_key', label: t('Key', '代碼'), kind: 'mono' },
        { name: 'title', label: t('Title', '標題') },
        { name: 'updated_at', label: t('Updated', '更新'), kind: 'mono' },
      ],
      canCreate: true,
      canDelete: false,
      updatedAt: true,
    },
  };
}

export const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export function handOptions(t: T): Opt[] {
  return [
    { value: 'LHD', label: t('LHD (left-hand drive)', 'LHD（左駕）') },
    { value: 'RHD', label: t('RHD (right-hand drive)', 'RHD（右駕）') },
  ];
}

const SOURCE_RE = /^(yac|yac_left|photo|remark|app\.[a-z_]+|ref\.[A-Za-z0-9-]+|spec\.[A-Za-z0-9_]+)$/;

export function validateColumns(v: unknown, t: T): string | null {
  if (!Array.isArray(v) || !v.length) return t('Column definitions must be a non-empty array', '欄位定義必須是非空陣列');
  const keys = new Set<string>();
  for (const [i, c] of v.entries()) {
    const n = i + 1;
    if (!c || typeof c !== 'object') return t(`Item ${n} is invalid`, `第 ${n} 項格式錯誤`);
    const { key, label, source, short } = c as Record<string, unknown>;
    if (typeof key !== 'string' || !key) return t(`Item ${n} is missing "key"`, `第 ${n} 項缺少 key`);
    if (keys.has(key)) return t(`Duplicate key "${key}"`, `key「${key}」重複`);
    keys.add(key);
    if (typeof label !== 'string' || !label) return t(`Item ${n} is missing "label"`, `第 ${n} 項缺少 label`);
    if (typeof source !== 'string' || !SOURCE_RE.test(source)) return t(`Item ${n} has an invalid source: ${String(source)}`, `第 ${n} 項 source 不合法：${String(source)}`);
    if (short !== undefined && typeof short !== 'string') return t(`Item ${n}: "short" must be text`, `第 ${n} 項 short 必須是文字`);
  }
  return null;
}

export type Values = Record<string, string | number | null>;

/** 依欄位定義驗證並正規化表單內容。 */
export function parseValues(def: ResourceDef, body: Record<string, unknown>, mode: 'create' | 'update', t: T): { values: Values } | { error: string } {
  const values: Values = {};
  for (const f of def.fields) {
    if (f.createOnly && mode === 'update') continue;
    const raw = body[f.name];
    const str = raw == null ? '' : String(raw).trim();
    switch (f.type) {
      case 'bool':
        values[f.name] = raw === true || raw === 1 || raw === '1' || raw === 'on' || raw === 'true' ? 1 : 0;
        break;
      case 'number': {
        if (str === '') {
          values[f.name] = 0;
          break;
        }
        const n = Number(str);
        if (!Number.isInteger(n)) return { error: t(`"${f.label}" must be a whole number`, `「${f.label}」必須是整數`) };
        values[f.name] = n;
        break;
      }
      case 'select': {
        if (str === '') {
          if (f.required) return { error: t(`Please select "${f.label}"`, `請選擇「${f.label}」`) };
          values[f.name] = null;
        } else if (f.options === 'hand') {
          if (str !== 'LHD' && str !== 'RHD') return { error: t(`"${f.label}" must be LHD or RHD`, `「${f.label}」只能是 LHD 或 RHD`) };
          values[f.name] = str;
        } else {
          const n = Number(str);
          if (!Number.isInteger(n) || n <= 0) return { error: t(`Invalid option for "${f.label}"`, `「${f.label}」選項不合法`) };
          values[f.name] = n;
        }
        break;
      }
      case 'json': {
        if (!str) {
          if (f.required) return { error: t(`"${f.label}" is required`, `請填寫「${f.label}」`) };
          values[f.name] = f.nullable ? null : '{}';
          break;
        }
        let parsed: unknown;
        try {
          parsed = JSON.parse(str);
        } catch (e) {
          return { error: t(`"${f.label}" is not valid JSON: ${(e as Error).message}`, `「${f.label}」不是合法的 JSON：${(e as Error).message}`) };
        }
        if (f.jsonKind === 'columns') {
          const msg = validateColumns(parsed, t);
          if (msg) return { error: t(`"${f.label}": ${msg}`, `「${f.label}」${msg}`) };
        }
        values[f.name] = JSON.stringify(parsed);
        break;
      }
      case 'datetime':
        values[f.name] = str || new Date().toISOString().slice(0, 19).replace('T', ' ');
        break;
      case 'slug':
        if (!str) return { error: t(`"${f.label}" is required`, `請填寫「${f.label}」`) };
        if (!SLUG_RE.test(str)) return { error: t(`"${f.label}" may only contain letters, numbers and - . _, and must start with a letter or number`, `「${f.label}」只能包含英數字與 - . _，且以英數字開頭`) };
        values[f.name] = str;
        break;
      case 'image':
        if (!str) {
          if (f.required) return { error: t(`"${f.label}" is required`, `請填寫「${f.label}」`) };
          values[f.name] = f.nullable ? null : '';
          break;
        }
        if (!isSafeMediaUrl(str)) return { error: t(`"${f.label}" is not a valid URL`, `「${f.label}」網址格式不合法`) };
        values[f.name] = str;
        break;
      default: {
        if (!str && f.required) return { error: t(`"${f.label}" is required`, `請填寫「${f.label}」`) };
        if (str.length > 100_000) return { error: t(`"${f.label}" is too long`, `「${f.label}」內容過長`) };
        values[f.name] = !str && f.nullable ? null : str;
      }
    }
  }
  return { values };
}
