import { localizeText, type Lang } from './i18n';

export const APP_FIELDS = [
  'car_brand_text',
  'car_model',
  'engine',
  'transmission',
  'position',
  'year_range',
] as const;
export type AppField = (typeof APP_FIELDS)[number];

/**
 * 欄位來源（catalog_pages.columns_json 的 source）：
 *  yac / yac_left / photo / remark / app.<AppField> / ref.<TYPE> / spec.<key>
 */
export interface ColumnDef {
  key: string;
  label: string;
  /** 規格欄位的簡短代號（如 A、B、C），供圖例使用 */
  short?: string;
  source: string;
}

export const REF_LABELS: Record<string, string> = {
  OEM: 'OEM',
  ORIGINAL: 'Original No.',
  YAC: 'YAC Alias',
  SPICER: 'Spicer',
  GMB: 'GMB',
  KOYO: 'Koyo',
  MATSUBA: 'Matsuba',
  LOBRO: 'Lobro',
  MIPER: 'Miper',
  GLAENZER: 'Glaenzer',
  'B-W': 'B-W',
  GWB: 'GWB',
  QHL: 'QHL',
  PART: 'Part No.',
};

export function normalizeRef(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function refLabel(type: string, lang: Lang): string {
  if (type === 'YAC' && lang === 'zh') return 'YAC 別號';
  return REF_LABELS[type] ?? type;
}

const HEADERS: [RegExp, string, string][] = [
  [/^yac\s*no\.?$/i, 'YAC No.', 'YAC 料號'],
  [/^(yac\s*)?(no\.?\s*)?right$/i, 'YAC Right', 'YAC 右'],
  [/^car\s*model$/i, 'Car Model', '車型'],
  [/^application$/i, 'Application', '適用車款'],
  [/^engine(\s*model)?$/i, 'Engine', '引擎'],
  [/^at\s*\/\s*mt$/i, 'AT / MT', 'AT / MT'],
  [/^year$/i, 'Year', '年份'],
  [/^o\.?e\.?m\.?(\s*no\.?)?$/i, 'OEM No.', 'OEM 料號'],
  [/^original\s*no\.?$/i, 'Original No.', '原廠料號'],
  [/^photo$/i, 'Photo', '圖片'],
  [/^remarks?$/i, 'Remarks', '備註'],
  [/^position$/i, 'Position', '位置'],
  [/^(f\s*\/\s*r|f\/r)$/i, 'F / R', '前 / 後'],
];

const SPECS: [RegExp, string, string][] = [
  [/no\.?\s*of\s*outer\s*teeth/i, 'Outer teeth', '外齒數'],
  [/no\.?\s*of\s*inner\s*teeth/i, 'Inner teeth', '內齒數'],
  [/abs\s*no\.?\s*of\s*teeth/i, 'ABS teeth', 'ABS 齒數'],
  [/seal\s*dia/i, 'Seal dia. mm', '油封外徑 mm'],
  [/thread/i, 'Thread', '螺紋'],
  [/internal\s*groove/i, 'Internal groove', '內溝槽'],
  [/overall\s*height/i, 'Overall height', '全高'],
  [/length/i, 'Length', '長度'],
  [/outer\s*dia/i, 'Outer dia.', '外徑'],
  [/inner\s*dia/i, 'Inner dia.', '內徑'],
];

/** 欄位標題顯示；找不到對照時保留原文。 */
export function headerLabel(col: ColumnDef, lang: Lang): string {
  for (const [re, en, zh] of HEADERS) if (re.test(col.label.trim())) return lang === 'zh' ? zh : en;
  if (col.source.startsWith('ref.')) return refLabel(col.source.slice(4), lang);
  if (col.short) return col.short;
  return localizeText(col.label, lang);
}

/** 規格欄位圖例（A、B、C…）的說明。 */
export function legendLabel(col: ColumnDef, lang: Lang): string {
  const rest = col.short ? col.label.replace(new RegExp(`^${col.short}\\s*`), '') : col.label;
  for (const [re, en, zh] of SPECS) if (re.test(col.label)) return lang === 'zh' ? zh : en;
  return localizeText(rest || col.label, lang);
}
