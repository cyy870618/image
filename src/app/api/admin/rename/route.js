import { getRequestContext } from '@cloudflare/next-on-pages';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
  'Content-Type': 'application/json'
};

export const runtime = 'edge';

// 修改图片的项目名/备注（复用 imginfo.referer 字段，避免改表结构）
export async function PUT(request) {
  let { name, note } = await request.json();
  const { env } = getRequestContext();

  if (!name) {
    return Response.json({ code: 400, success: false, message: '缺少图片地址' }, { status: 400 });
  }

  try {
    const value = String(note ?? '').trim().slice(0, 120) || 'TelegramBot';
    const setData = await env.IMG.prepare('UPDATE imginfo SET referer = ? WHERE url = ?').bind(value, String(name)).run();
    return Response.json({ code: 200, success: true, message: setData.success, note: value });
  } catch (error) {
    return Response.json({ code: 500, success: false, message: error.message }, { status: 500, headers: corsHeaders });
  }
}
