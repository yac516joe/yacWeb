import type { APIRoute } from 'astro';
import { getDb } from '../../../../lib/db';
import { clientIp } from '../../../../lib/admin-crud';
import { createProduct, parseProductInput } from '../../../../lib/admin-products';
import { useI18n } from '../../../../lib/i18n';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const { t } = useI18n(locals);
  if (!locals.admin) return Response.json({ error: t('Not signed in', '尚未登入') }, { status: 401 });
  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: t('Invalid request data', '資料格式錯誤') }, { status: 400 });
  }
  const parsed = parseProductInput(body, t);
  if ('error' in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  const res = await createProduct(getDb(locals), parsed.value, locals.admin!.username, clientIp(request), t);
  return res.ok ? Response.json({ id: res.id }, { status: 201 }) : Response.json({ error: res.error }, { status: res.status });
};
