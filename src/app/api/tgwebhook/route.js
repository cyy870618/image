export const runtime = 'edge';
import { getRequestContext } from '@cloudflare/next-on-pages';

// Telegram Bot Webhook：在 TG 私聊/群里给机器人发图 → 自动入库并返回图床链接
// 设置方式：https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<域名>/api/tgwebhook

const KIND_LABEL = {
  photo: '图片',
  video: '视频',
  document: '文件',
  audio: '音频',
  animation: '动图',
  video_note: '视频',
  sticker: '贴纸',
};

function extractFile(msg) {
  if (!msg) return null;
  if (Array.isArray(msg.photo) && msg.photo.length) {
    const largest = msg.photo.reduce((prev, cur) => {
      const sPrev = (prev.file_size || 0) || (prev.width || 0) * (prev.height || 0);
      const sCur = (cur.file_size || 0) || (cur.width || 0) * (cur.height || 0);
      return sCur > sPrev ? cur : prev;
    });
    return { file_id: largest.file_id, kind: KIND_LABEL.photo };
  }
  for (const key of ['video', 'document', 'audio', 'animation', 'video_note', 'sticker']) {
    if (msg[key] && msg[key].file_id) {
      return { file_id: msg[key].file_id, kind: KIND_LABEL[key] };
    }
  }
  return null;
}

async function getNowTime() {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date());
}

async function recordExists(db, url) {
  try {
    const row = await db.prepare('SELECT 1 FROM imginfo WHERE url = ? LIMIT 1').bind(url).first();
    return Boolean(row);
  } catch (error) {
    console.error('[tgwebhook] select error:', error);
    return false;
  }
}

async function insertRecord(db, url, referer, ip, time) {
  await db.prepare(
    `INSERT INTO imginfo (url, referer, ip, rating, total, time) VALUES (?, ?, ?, 0, 1, ?)`
  ).bind(url, referer, ip, time).run();
}

async function sendMessage(env, chatId, text, replyTo) {
  const body = {
    chat_id: chatId,
    text,
    disable_web_page_preview: true,
  };
  if (replyTo) body.reply_to_message_id = replyTo;
  const res = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.ok;
}

export async function GET() {
  return Response.json({ ok: true, endpoint: 'tgwebhook', status: 'ready' });
}

export async function POST(request) {
  const { env } = getRequestContext();
  if (!env.TG_BOT_TOKEN) {
    return Response.json({ ok: false, error: 'TG_BOT_TOKEN is not set' }, { status: 500 });
  }

  let update;
  try {
    update = await request.json();
  } catch (error) {
    return Response.json({ ok: false, error: 'invalid json' }, { status: 400 });
  }

  let msg = update.message || update.channel_post || update.edited_message;
  if (!msg || !msg.chat) {
    return Response.json({ ok: true, ignored: 'no message' });
  }

  const chatId = msg.chat.id;
  const replyTo = msg.message_id;
  const text = (msg.text || msg.caption || '').trim();
  // 与网页上传保持一致，用当前可访问的主域名生成链接（如改用自定义域名，可换成 env.CUSTOM_DOMAIN || origin）
  const origin = new URL(request.url).origin;

  // 命令：/start /help
  if (/^\/(start|help)(@\S+)?$/.test(text)) {
    await sendMessage(
      env,
      chatId,
      '直接给我发图片、视频或文件，我会自动上传到图床并回复可复制的链接。\n\n发图时附带一句文字说明（作为图片备注），后台会显示这个备注，也能按备注搜索。\n\n链接会保留在本对话里，随时往上翻即可复制；图片也会同步出现在图床后台。\n\n回复任意一条图片消息并发送 /link，可以只取链接不重复入库。',
      replyTo
    );
    return Response.json({ ok: true, action: 'help' });
  }

  // 命令：回复一条图片消息取链接（不重复入库）
  if (/^\/link(@\S+)?$/.test(text)) {
    const target = msg.reply_to_message;
    const file = extractFile(target);
    if (!file) {
      await sendMessage(env, chatId, '请回复一条包含图片/视频/文件的消息再发送 /link。', replyTo);
      return Response.json({ ok: true, action: 'link_missing' });
    }
    const url = `${origin}/api/cfile/${file.file_id}`;
    await sendMessage(env, chatId, `${file.kind}链接：\n${url}`, replyTo);
    return Response.json({ ok: true, action: 'link', url });
  }

  const file = extractFile(msg);
  if (!file) {
    return Response.json({ ok: true, ignored: 'no media' });
  }

  const url = `${origin}/api/cfile/${file.file_id}`;
  const ip = (request.headers.get('x-forwarded-for') || 'Telegram').split(',')[0].trim();
  // 发图时附带的文字说明存进 referer，后台优先显示为卡片标题并支持搜索
  const caption = String(msg.caption || '').trim().slice(0, 120);
  const referer = caption || 'TelegramBot';
  const nowTime = await getNowTime();

  let added = false;
  if (env.IMG) {
    try {
      if (!(await recordExists(env.IMG, url))) {
        await insertRecord(env.IMG, url, referer, ip, nowTime);
        added = true;
      }
    } catch (error) {
      console.error('[tgwebhook] insert error:', error);
    }
  }

  const tip = added ? '\n（已同步到图床后台）' : '';
  const noteTip = caption ? `\n备注：${caption}` : '';
  await sendMessage(env, chatId, `${file.kind}已上传${tip}${noteTip}：\n${url}`, replyTo);

  return Response.json({ ok: true, action: 'upload', url, added });
}
