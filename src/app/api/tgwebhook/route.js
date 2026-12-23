export const runtime = 'edge';
import { getRequestContext } from '@cloudflare/next-on-pages';
import { CATEGORIES, categoryOf } from '@/lib/categories';

// Telegram Bot Webhook：在 TG 私聊/群里给机器人发图 → 自动入库并返回图床链接
// 1) 发图时附带文字 = 直接备注名字（写入 D1 imginfo.referer，后台显示并可按名字搜索）
// 2) 直接发名字（如 qinglong）或 /分类 → 搜索并发送带序号的图片，回复序号只取对应链接
// 3) 回复图片消息 + /name 名字 → 补设或修改备注；回复图片 + /link → 只取链接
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

const HELP_TEXT =
  '直接给我发图片、视频或文件，我会自动上传到图床并回复可复制的链接。\n\n' +
  '· 发图时附带一句文字，就是这张图的名字/备注（如 qinglong），后台会显示，也能按名字搜。\n' +
  '· 直接给我发图片名字（如 qinglong），我会附上图片并编号；回复序号（如 1）即可只取该图链接。\n' +
  '· 发 /分类 查看功能分类，发 /开发工具、/影音媒体 或 /cat 影音媒体 按类浏览。\n' +
  '· 回复某张图片消息并发送 /name 名字，可以补设或修改备注；发送 /link 只取链接不重复入库。\n\n' +
  '图片也会同步出现在图床后台。';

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

// 支持从「原图消息」或「机器人回复的含链接消息」里解析 file_id
function fileIdFromMessage(msg) {
  const file = extractFile(msg);
  if (file) return file.file_id;
  const text = String(msg?.text || msg?.caption || '');
  const match = text.match(/\/(?:api\/)?cfile\/([A-Za-z0-9_-]+)/);
  return match ? match[1] : null;
}

function fileIdOfUrl(url) {
  const match = String(url || '').match(/\/(?:api\/)?cfile\/([A-Za-z0-9_-]+)/);
  return match ? match[1] : null;
}

// D1 旧记录存的是 /cfile/<id> 相对路径，网页端会自动补 /api；机器人必须给出完整可复制链接
function fullUrl(origin, url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^\/(file|cfile|rfile)\//.test(raw)) return `${origin}/api${raw}`;
  return raw.startsWith('/') ? `${origin}${raw}` : raw;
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

async function findRecordByFileId(db, fileId) {
  try {
    const row = await db
      .prepare('SELECT url, referer FROM imginfo WHERE url LIKE ? ORDER BY id DESC LIMIT 1')
      .bind(`%/cfile/${fileId}`)
      .first();
    return row || null;
  } catch (error) {
    console.error('[tgwebhook] find error:', error);
    return null;
  }
}

async function insertRecord(db, url, referer, ip, time) {
  await db.prepare(
    `INSERT INTO imginfo (url, referer, ip, rating, total, time, category) VALUES (?, ?, ?, 0, 1, ?, ?)`
  ).bind(url, referer, ip, time, categoryOf(referer)).run();
}

async function setName(db, url, name) {
  await db.prepare('UPDATE imginfo SET referer = ?, category = ? WHERE url = ?')
    .bind(name, categoryOf(name), url).run();
}

// 按备注名字搜索，精确匹配优先，其他按最新排序
async function searchByName(db, keyword, limit = 8) {
  const escaped = keyword.replace(/[\\%_]/g, '\\$&');
  const like = `%${escaped}%`;
  const { results } = await db
    .prepare(
      `SELECT url, referer, category FROM imginfo
       WHERE referer LIKE ? ESCAPE '\\' AND referer NOT IN ('TelegramBot', '')
       ORDER BY (CASE WHEN lower(referer) = lower(?) THEN 0 ELSE 1 END), id DESC
       LIMIT ?`
    )
    .bind(like, keyword, limit)
    .all();
  return results || [];
}

// 按功能分类浏览
async function listByCategory(db, category, limit = 8) {
  const { results } = await db
    .prepare(`SELECT url, referer, category FROM imginfo WHERE category = ? ORDER BY id DESC LIMIT ?`)
    .bind(category, limit)
    .all();
  return results || [];
}

async function sendMessage(env, chatId, text, replyTo) {
  const body = {
    chat_id: chatId,
    text: text.slice(0, 4000),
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

async function sendPhoto(env, chatId, fileId, caption) {
  const res = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendPhoto`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      photo: fileId,
      caption: caption.slice(0, 1000),
    }),
  });
  return res.ok;
}

// 按会话保存最近一次搜索的序号→链接映射（Edge 无状态，落在 D1）
async function saveSearchCache(env, chatId, items) {
  if (!env.IMG || !items.length) return;
  try {
    await env.IMG.prepare(
      'INSERT OR REPLACE INTO tg_search_cache (chat_id, items, created_at) VALUES (?, ?, ?)'
    ).bind(String(chatId), JSON.stringify(items), Date.now()).run();
  } catch (error) {
    console.error('[tgwebhook] cache save error:', error);
  }
}

async function loadSearchCache(env, chatId) {
  if (!env.IMG) return [];
  try {
    const row = await env.IMG.prepare('SELECT items FROM tg_search_cache WHERE chat_id = ?')
      .bind(String(chatId)).first();
    return row?.items ? JSON.parse(row.items) : [];
  } catch (error) {
    console.error('[tgwebhook] cache load error:', error);
    return [];
  }
}

// 发送带序号的图片结果；file_id 失效时降级成纯文本，保证序号与链接始终一致
async function sendNumberedResults(env, chatId, replyTo, origin, title, rows, moreText = '') {
  const items = rows.map((r) => ({
    name: r.referer,
    url: fullUrl(origin, r.url),
    category: r.category || '其他',
    file_id: fileIdOfUrl(r.url),
  }));
  await saveSearchCache(env, chatId, items);

  let photoCount = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const caption = `${i + 1}. ${it.name}【${it.category}】\n${it.url}`;
    let ok = false;
    if (it.file_id) {
      try {
        ok = await sendPhoto(env, chatId, it.file_id, caption);
      } catch (error) {
        ok = false;
      }
    }
    if (!ok) {
      await sendMessage(env, chatId, caption, i === 0 ? replyTo : undefined);
    } else {
      photoCount++;
    }
  }
  await sendMessage(env, chatId, `${title}${moreText}\n回复序号 1~${items.length} 可只取对应链接`, undefined);
  return { photoCount, count: items.length };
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
    await sendMessage(env, chatId, HELP_TEXT, replyTo);
    return Response.json({ ok: true, action: 'help' });
  }

  // 回复搜索结果中的某张图并发送序号（或 /pick N）→ 只返回该图链接
  const pickMatch = text.match(/^(?:\/(?:pick|get|序号)\s*)?(\d{1,2})(?:@\S+)?$/);
  if (pickMatch && (msg.reply_to_message || text.startsWith('/'))) {
    const index = Number(pickMatch[1]) - 1;
    const items = await loadSearchCache(env, chatId);
    const item = items[index];
    if (!item) {
      await sendMessage(env, chatId, '没有这个序号对应的图片，请先发图片名字搜索。', replyTo);
      return Response.json({ ok: true, action: 'pick_invalid', index: index + 1 });
    }
    await sendMessage(env, chatId, `${index + 1}. ${item.name}\n${item.url}`, replyTo);
    return Response.json({ ok: true, action: 'pick', index: index + 1, url: item.url });
  }

  // 命令：回复一条图片消息（或机器人回复的链接消息）取链接，不重复入库
  if (/^\/link(@\S+)?$/.test(text)) {
    const fileId = fileIdFromMessage(msg.reply_to_message);
    if (!fileId) {
      await sendMessage(env, chatId, '请回复一条包含图片/视频/文件的消息再发送 /link。', replyTo);
      return Response.json({ ok: true, action: 'link_missing' });
    }
    const existing = env.IMG ? await findRecordByFileId(env.IMG, fileId) : null;
    const url = fullUrl(origin, existing?.url || `/cfile/${fileId}`);
    await sendMessage(env, chatId, `${extractFile(msg.reply_to_message)?.kind || '图片'}链接：\n${url}`, replyTo);
    return Response.json({ ok: true, action: 'link', url });
  }

  // 命令：回复图片并 /name 名字 → 补设或修改备注（同步后台）
  if (/^\/name(@\S+)?/.test(text)) {
    const name = text.replace(/^\/name(@\S+)?\s*/i, '').trim().slice(0, 120);
    const fileId = fileIdFromMessage(msg.reply_to_message);
    if (!fileId) {
      await sendMessage(env, chatId, '请回复一张图片（或机器人回复的链接消息），再发送 /name 名字。', replyTo);
      return Response.json({ ok: true, action: 'name_no_target' });
    }
    if (!name) {
      await sendMessage(env, chatId, '用法：回复图片消息并发送 /name qinglong', replyTo);
      return Response.json({ ok: true, action: 'name_empty' });
    }
    const insertUrl = `${origin}/api/cfile/${fileId}`;
    let url = insertUrl;
    let ok = true;
    if (env.IMG) {
      try {
        const existing = await findRecordByFileId(env.IMG, fileId);
        if (existing) {
          url = fullUrl(origin, existing.url);
          await setName(env.IMG, existing.url, name);
        } else {
          const ip = (request.headers.get('x-forwarded-for') || 'Telegram').split(',')[0].trim();
          await insertRecord(env.IMG, insertUrl, name, ip, await getNowTime());
        }
      } catch (error) {
        ok = false;
        console.error('[tgwebhook] /name error:', error);
      }
    }
    await sendMessage(
      env,
      chatId,
      `${ok ? `已备注为「${name}」` : `备注「${name}」暂未同步到后台`}：\n${url}`,
      replyTo
    );
    return Response.json({ ok: true, action: 'name', name, url });
  }

  // 命令：/分类 查看所有功能分类；/cat 分类名 或 /分类名 按分类浏览
  if (/^\/分类(@\S+)?$/.test(text)) {
    await sendMessage(env, chatId, `功能分类：${CATEGORIES.join(' / ')}\n\n发送 /cat 影音媒体 或直接发 /影音媒体 浏览该类图片。`, replyTo);
    return Response.json({ ok: true, action: 'categories' });
  }
  const catCmd = text.match(/^\/(?:cat\s+)?([^\s@/]+(?:\s+[^\s@/]+)*)(?:@\S+)?$/);
  const catName = catCmd?.[1]?.trim();
  if (catName && CATEGORIES.includes(catName)) {
    const category = catName;
    if (!env.IMG) {
      await sendMessage(env, chatId, 'D1 数据库未绑定，暂时无法浏览。', replyTo);
      return Response.json({ ok: true, action: 'cat_no_db' });
    }
    const rows = await listByCategory(env.IMG, category);
    if (!rows.length) {
      await sendMessage(env, chatId, `「${category}」分类下暂时没有图片。`, replyTo);
      return Response.json({ ok: true, action: 'cat_empty', category });
    }
    const more = rows.length === 8 ? '\n（仅显示前 8 条）' : '';
    const res = await sendNumberedResults(env, chatId, replyTo, origin, `【${category}】共 ${rows.length} 条预览：`, rows, more);
    return Response.json({ ok: true, action: 'category', category, ...res });
  }

  // 命令：/find 关键词 或 /search 关键词 → 按名字搜索
  const searchCmd = text.match(/^\/(find|search)(@\S+)?\s*([\s\S]*)$/i);
  if (searchCmd) {
    const keyword = searchCmd[3].trim();
    if (!keyword) {
      await sendMessage(env, chatId, '用法：/find qinglong，或直接给我发图片名字。', replyTo);
      return Response.json({ ok: true, action: 'search_empty' });
    }
    if (!env.IMG) {
      await sendMessage(env, chatId, 'D1 数据库未绑定，暂时无法搜索。', replyTo);
      return Response.json({ ok: true, action: 'search_no_db' });
    }
    const rows = await searchByName(env.IMG, keyword);
    if (!rows.length) {
      await sendMessage(env, chatId, `没找到名字含「${keyword}」的图片。\n发图时附带文字即可备注名字，或回复图片 + /name ${keyword}`, replyTo);
      return Response.json({ ok: true, action: 'search_empty_result', keyword });
    }
    const more = rows.length === 8 ? '\n（仅显示前 8 条，可换更精确的关键词）' : '';
    const res = await sendNumberedResults(env, chatId, replyTo, origin, `找到「${keyword}」相关图片：`, rows, more);
    return Response.json({ ok: true, action: 'search', keyword, ...res });
  }

  const file = extractFile(msg);
  // 纯文字消息（非命令）→ 当作图片名字搜索并回复带序号的图片
  if (!file) {
    if (!text || text.startsWith('/')) {
      return Response.json({ ok: true, ignored: 'no media or text' });
    }
    const keyword = text.slice(0, 80);
    if (!env.IMG) {
      await sendMessage(env, chatId, 'D1 数据库未绑定，暂时无法搜索。', replyTo);
      return Response.json({ ok: true, action: 'search_no_db' });
    }
    const rows = await searchByName(env.IMG, keyword);
    if (!rows.length) {
      await sendMessage(env, chatId, `没找到名字含「${keyword}」的图片。\n发图时附带文字即可备注名字，或回复图片 + /name ${keyword}`, replyTo);
      return Response.json({ ok: true, action: 'search_empty_result', keyword });
    }
    const more = rows.length === 8 ? '\n（仅显示前 8 条，可换更精确的关键词）' : '';
    const res = await sendNumberedResults(env, chatId, replyTo, origin, `找到「${keyword}」相关图片：`, rows, more);
    return Response.json({ ok: true, action: 'search', keyword, ...res });
  }

  const url = `${origin}/api/cfile/${file.file_id}`;
  const ip = (request.headers.get('x-forwarded-for') || 'Telegram').split(',')[0].trim();
  // 发图时附带的文字说明存进 referer，后台优先显示为卡片标题并支持搜索
  const caption = String(msg.caption || '').trim().slice(0, 120);
  const referer = caption || 'TelegramBot';
  const nowTime = await getNowTime();

  let action = 'exists';
  if (env.IMG) {
    try {
      const existing = await findRecordByFileId(env.IMG, file.file_id);
      if (!existing) {
        await insertRecord(env.IMG, url, referer, ip, nowTime);
        action = 'added';
      } else if (caption && existing.referer !== caption) {
        // 同一张图再次发送并带新备注时，更新名字而不是重复入库
        await setName(env.IMG, existing.url, caption);
        action = 'renamed';
      }
    } catch (error) {
      console.error('[tgwebhook] insert error:', error);
    }
  }

  const tip =
    action === 'added'
      ? '\n（已同步到图床后台）'
      : action === 'renamed'
      ? '\n（已更新备注并同步后台）'
      : '';
  const noteTip = caption ? `\n备注：${caption}` : '';
  const replyUrl = fullUrl(origin, url);
  await sendMessage(env, chatId, `${file.kind}已上传${tip}${noteTip}：\n${replyUrl}`, replyTo);

  return Response.json({ ok: true, action: 'upload', url: replyUrl, actionType: action });
}
