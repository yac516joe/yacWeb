import type { APIRoute } from 'astro';
import { getDb } from '../../lib/db';
import { searchProducts } from '../../lib/queries';
import { cleanQuery } from '../../lib/sanitize';

export const GET: APIRoute = async ({ url, locals }) => {
  const hits = await searchProducts(getDb(locals), {
    q: cleanQuery(url.searchParams.get('q'), 80),
    model: cleanQuery(url.searchParams.get('model'), 80),
    category: cleanQuery(url.searchParams.get('cat'), 40) || undefined,
    limit: 50,
  });
  return Response.json({ count: hits.length, results: hits }, { headers: { 'Cache-Control': 'public, max-age=60' } });
};
