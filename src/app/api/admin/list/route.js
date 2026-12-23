
import { getRequestContext } from '@cloudflare/next-on-pages';

// ...

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400', // 24 hours
  'Content-Type': 'application/json'
};

export const runtime = 'edge';
export async function POST(request) {
  // 获取客户端的IP地址
  const { env, cf, ctx } = getRequestContext();
  // console.log(dd);
  let page = 0;
  try {
    let { page: reqPage, query, category } = await request.json()
    page = Number.isFinite(Number(reqPage)) ? Number(reqPage) : 0;

    const conditions = [];
    const params = [];
    if (query) {
      const q = `%${String(query).trim()}%`;
      conditions.push(`url LIKE ? OR referer LIKE ? OR time LIKE ? OR ip LIKE ?`);
      params.push(q, q, q, q);
    }
    if (category && category !== '全部') {
      conditions.push(`category = ?`);
      params.push(String(category));
    }
    const where = conditions.length ? `WHERE ${conditions.map((c) => `(${c})`).join(' AND ')}` : '';

    const ps = env.IMG.prepare(`SELECT * FROM imginfo ${where} ORDER BY id DESC LIMIT 60 OFFSET ?`).bind(...params, page * 60);
    const { results } = await ps.all()
    const total = await env.IMG.prepare(`SELECT COUNT(*) as total FROM imginfo ${where}`).bind(...params).first()
    return Response.json({
      "code": 200,
      "success": true,
      "message": "success",
      "data": results,
      "page": page,
      "total": total.total
    });

  } catch (error) {

    return Response.json({
      "code": 500,
      "success": false,
      "message": error?.message || String(error),
      "data": null,
    }, {
      status: 500,
      headers: corsHeaders,
    })
  }

}
