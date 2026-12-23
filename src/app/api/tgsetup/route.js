export const runtime = 'edge';
import { getRequestContext } from '@cloudflare/next-on-pages';

// 从 Cloudflare 边缘调用 Telegram setWebhook，绑定本项目的 /api/tgwebhook
// 幂等：重复访问只会把 webhook 重新指向同一个固定地址，无副作用
export async function GET(request) {
  const { env } = getRequestContext();
  if (!env.TG_BOT_TOKEN) {
    return Response.json({ ok: false, error: 'TG_BOT_TOKEN is not set' }, { status: 500 });
  }

  const origin = new URL(request.url).origin;
  const hookUrl = `${origin}/api/tgwebhook`;
  const allowed = encodeURIComponent(JSON.stringify(['message', 'channel_post', 'edited_message']));
  const api = `https://api.telegram.org/bot${env.TG_BOT_TOKEN}/setWebhook?url=${encodeURIComponent(hookUrl)}&allowed_updates=${allowed}`;

  try {
    const res = await fetch(api);
    const data = await res.json();
    return Response.json({
      ok: Boolean(data.ok),
      webhook: hookUrl,
      description: data.description || '',
    });
  } catch (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
}
