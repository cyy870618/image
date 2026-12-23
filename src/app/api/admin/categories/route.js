import { getRequestContext } from '@cloudflare/next-on-pages';
import { CATEGORIES } from '@/lib/categories';

export const runtime = 'edge';

export async function GET() {
  const { env } = getRequestContext();
  try {
    const { results } = await env.IMG.prepare('SELECT category, COUNT(*) AS count FROM imginfo GROUP BY category').all();
    const counts = Object.fromEntries((results || []).map((r) => [r.category || '其他', r.count]));
    const list = CATEGORIES.map((name) => ({ name, count: counts[name] || 0 }));
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return Response.json({ code: 200, success: true, total, categories: list });
  } catch (error) {
    return Response.json({ code: 500, success: false, message: error.message }, { status: 500 });
  }
}
