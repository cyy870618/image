'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'react-toastify';
import { PhotoSlider } from 'react-photo-view';
import Switcher from '@/components/SwitchButton';
import FullScreenIcon from '@/components/FullScreenIcon';

const IMAGE_EXTS = [
  'jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff', 'tif', 'webp',
  'svg', 'ico', 'heic', 'heif', 'raw', 'psd', 'ai', 'eps',
];

const VIDEO_EXTS = [
  'mp4', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm', 'ogg',
  'ogv', 'm4v', '3gp', '3g2', 'mpg', 'mpeg', 'mxf', 'vob',
];

const extOf = (url) => {
  const clean = String(url || '').split('?')[0].split('#')[0];
  const parts = clean.split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
};

// 时间字段紧凑显示：能解析成日期就格式化，否则原样输出
const fmtTime = (value) => {
  if (!value) return '';
  const d = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const nameOf = (url) => {
  const clean = String(url || '').split('?')[0];
  const last = clean.substring(clean.lastIndexOf('/') + 1) || clean;
  // Telegram file_id 前段是固定的 bot/频道标识，唯一差异在尾段
  if (last.startsWith('AgAC') && last.length > 16) {
    return `${last.slice(0, 4)}…${last.slice(-8)}`;
  }
  return last;
};

// TG 发图时带的文字备注存在 referer 字段，优先显示为卡片标题
const noteOf = (item) => {
  const r = String(item.referer || '').trim();
  if (!r || r === 'TelegramBot' || r === 'Referer' || r.startsWith('http') || /^\d+\.\d+\.\d+\.\d+$/.test(r)) {
    return '';
  }
  return r;
};

export default function Gallery({ data: initialData = [] }) {
  const [data, setData] = useState(initialData);
  const [preview, setPreview] = useState({ open: false, index: 0 });
  const [videoItem, setVideoItem] = useState(null);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const clickTimer = useRef(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  useEffect(() => () => clearTimeout(clickTimer.current), []);

  const getImgUrl = (url) => {
    return url && (url.startsWith('/file/') || url.startsWith('/cfile/') || url.startsWith('/rfile/'))
      ? `${origin}/api${url}`
      : url;
  };

  const isVideo = (url) => VIDEO_EXTS.includes(extOf(url));

  // 预览只在图片之间切换，视频走单独的播放弹窗
  const imageList = useMemo(() => {
    return data
      .filter((item) => !isVideo(getImgUrl(item.url)))
      .map((item) => ({ key: item.url, src: getImgUrl(item.url) }));
  }, [data, origin]);

  const copyText = async (text) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      toast.success('图片地址已复制');
    } catch (error) {
      toast.error('复制失败：' + error.message);
    }
  };

  // 单击复制；双击放大。单击后延迟执行，双击时取消，避免误复制
  const handleCardClick = (item) => {
    clearTimeout(clickTimer.current);
    const url = getImgUrl(item.url);
    clickTimer.current = setTimeout(() => copyText(url), 230);
  };

  const openPreview = (item) => {
    clearTimeout(clickTimer.current);
    const url = getImgUrl(item.url);
    if (isVideo(url)) {
      setVideoItem({ url, name: nameOf(item.url) });
      return;
    }
    const index = imageList.findIndex((img) => img.src === url);
    setPreview({ open: true, index: index >= 0 ? index : 0 });
  };

  const deleteItem = async (name) => {
    try {
      const res = await fetch('/api/admin/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const res_data = await res.json();
      if (res_data.success) {
        toast.success('删除成功!');
        setData((prev) => prev.filter((item) => item.url !== name));
      } else {
        toast.error(res_data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  const handleDelete = async (name) => {
    if (window.confirm('你确定要删除这个项目吗？')) {
      await deleteItem(name);
    }
  };

  const openRename = (item) => {
    clearTimeout(clickTimer.current);
    setEditing({ url: item.url, value: noteOf(item) });
  };

  const saveRename = async () => {
    if (!editing || saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/rename', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editing.url, note: editing.value }),
      });
      const d = await res.json();
      if (d.success) {
        toast.success('名称已保存');
        setData((prev) => prev.map((x) => (x.url === editing.url ? { ...x, referer: d.note, category: d.category } : x)));
        setEditing(null);
      } else {
        toast.error(d.message || '保存失败');
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const closePreview = () => setPreview((p) => ({ ...p, open: false }));

  useEffect(() => {
    if (!videoItem) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setVideoItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [videoItem]);

  if (!data.length) {
    return (
      <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-gray-300 text-sm text-gray-500">
        暂无数据
      </div>
    );
  }

  return (
    <div className="mx-1 sm:mx-2">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
        <span>
          单击卡片<span className="text-blue-600">复制图片地址</span>，双击<span className="text-blue-600">放大预览</span>
        </span>
        <span>本页 {data.length} 项</span>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-2.5 md:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10">
        {data.map((item) => {
          const url = getImgUrl(item.url);
          const video = isVideo(url);
          const blocked = Number(item.rating) === 3;
          const note = noteOf(item);

          return (
            <figure
              key={item.url}
              className="group relative m-0 flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() => handleCardClick(item)}
                onDoubleClick={() => openPreview(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCardClick(item);
                }}
                className="relative aspect-square w-full cursor-pointer select-none overflow-hidden bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                title="单击复制链接，双击放大预览"
              >
                {video ? (
                  <video
                    src={url}
                    className="h-full w-full object-cover"
                    muted
                    preload="metadata"
                    playsInline
                  />
                ) : (
                  <img
                    src={url}
                    alt={nameOf(item.url)}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                  />
                )}

                {/* 左上角信息 */}
                <div className="pointer-events-none absolute left-1.5 top-1.5 flex flex-wrap gap-1">
                  <span className="rounded-md bg-black/55 px-1.5 py-0.5 text-[11px] font-medium leading-4 text-white">
                    {Number(item.total) || 0} PV
                  </span>
                  {blocked && (
                    <span className="rounded-md bg-red-600/90 px-1.5 py-0.5 text-[11px] font-medium leading-4 text-white">
                      已限制
                    </span>
                  )}
                  {video && (
                    <span className="rounded-md bg-blue-600/90 px-1.5 py-0.5 text-[11px] font-medium leading-4 text-white">
                      视频
                    </span>
                  )}
                </div>

                {/* 悬停操作 */}
                <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  <button
                    type="button"
                    aria-label="复制链接"
                    title="复制链接"
                    onClick={(e) => {
                      e.stopPropagation();
                      copyText(url);
                    }}
                    className="grid h-7 w-7 place-items-center rounded-md bg-white/90 text-gray-600 shadow hover:bg-white hover:text-blue-600"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="9" y="9" width="11" height="11" rx="2" />
                      <path d="M5 15V5a2 2 0 0 1 2-2h8" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    aria-label="改名"
                    title="修改项目名称"
                    onClick={(e) => {
                      e.stopPropagation();
                      openRename(item);
                    }}
                    className="grid h-7 w-7 place-items-center rounded-md bg-white/90 text-gray-600 shadow hover:bg-white hover:text-blue-600"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    aria-label="删除"
                    title="删除"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(item.url);
                    }}
                    className="grid h-7 w-7 place-items-center rounded-md bg-white/90 text-gray-600 shadow hover:bg-red-600 hover:text-white"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                    </svg>
                  </button>
                </div>

                {/* 双击提示 */}
                <span className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] text-white opacity-0 transition group-hover:opacity-100">
                  双击放大
                </span>
              </div>

              <figcaption className="flex flex-1 flex-col gap-1 px-2.5 py-2">
                <div className="flex items-center gap-1">
                  <p className="truncate text-xs font-medium text-gray-700" title={note ? `${note}\n${item.url}` : item.url}>
                    {note || nameOf(item.url)}
                  </p>
                  {item.category && item.category !== '其他' && (
                    <span className="shrink-0 rounded bg-blue-50 px-1 py-0.5 text-[10px] leading-none text-blue-600">
                      {item.category}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-gray-400" title={String(item.time || '')}>
                    {fmtTime(item.time)}
                  </span>
                  <Switcher initialChecked={item.rating} initName={item.url} />
                </div>
              </figcaption>
            </figure>
          );
        })}
      </div>

      <PhotoSlider
        images={imageList}
        visible={preview.open}
        index={preview.index}
        onIndexChange={(index) => setPreview((p) => ({ ...p, index }))}
        onClose={closePreview}
        maskOpacity={0.75}
        bannerVisible
        toolbarRender={({ rotate, onRotate, onScale, scale }) => (
          <>
            <svg
              className="PhotoView-Slider__toolbarIcon"
              width="44"
              height="44"
              viewBox="0 0 768 768"
              fill="white"
              onClick={() => onScale(scale + 0.5)}
            >
              <path d="M384 640.5q105 0 180.75-75.75t75.75-180.75-75.75-180.75-180.75-75.75-180.75 75.75-75.75 180.75 75.75 180.75 180.75 75.75zM384 64.5q132 0 225.75 93.75t93.75 225.75-93.75 225.75-225.75 93.75-225.75-93.75-93.75-225.75 93.75-225.75 225.75-93.75zM415.5 223.5v129h129v63h-129v129h-63v-129h-129v-63h129v-129h63z" />
            </svg>
            <svg
              className="PhotoView-Slider__toolbarIcon"
              width="44"
              height="44"
              viewBox="0 0 768 768"
              fill="white"
              onClick={() => onScale(scale - 0.5)}
            >
              <path d="M384 640.5q105 0 180.75-75.75t75.75-180.75-75.75-180.75-180.75-75.75-180.75 75.75-75.75 180.75 75.75 180.75 180.75 75.75zM384 64.5q132 0 225.75 93.75t93.75 225.75-93.75 225.75-225.75 93.75-225.75-93.75-93.75-225.75 93.75-225.75 225.75-93.75zM223.5 352.5h321v63h-321v-63z" />
            </svg>
            <svg
              className="PhotoView-Slider__toolbarIcon"
              onClick={() => onRotate(rotate + 90)}
              width="44"
              height="44"
              fill="white"
              viewBox="0 0 768 768"
            >
              <path d="M565.5 202.5l75-75v225h-225l103.5-103.5c-34.5-34.5-82.5-57-135-57-106.5 0-192 85.5-192 192s85.5 192 192 192c84 0 156-52.5 181.5-127.5h66c-28.5 111-127.5 192-247.5 192-141 0-255-115.5-255-256.5s114-256.5 255-256.5c70.5 0 135 28.5 181.5 75z" />
            </svg>
            {typeof document !== 'undefined' && document.fullscreenEnabled && (
              <FullScreenIcon
                onClick={() => {
                  if (document.fullscreenElement) {
                    document.exitFullscreen();
                  } else {
                    document.querySelector('.PhotoView-Portal')?.requestFullscreen();
                  }
                }}
              />
            )}
          </>
        )}
      />

      {editing && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditing(null)}
        >
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-1 text-sm font-semibold text-gray-800">修改图片名称</h3>
            <p className="mb-3 truncate text-[11px] text-gray-400" title={editing.url}>
              {nameOf(editing.url)}
            </p>
            <input
              autoFocus
              type="text"
              value={editing.value}
              onChange={(e) => setEditing((prev) => ({ ...prev, value: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveRename();
                if (e.key === 'Escape') setEditing(null);
              }}
              placeholder="例如 qinglong、Synology DSM"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 focus:border-blue-500 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={saveRename}
                disabled={saving}
                className="rounded-lg bg-blue-500 px-4 py-1.5 text-xs text-white hover:bg-blue-600 disabled:opacity-50"
              >
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </div>
        </div>
      )}

      {videoItem && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setVideoItem(null)}
        >
          <button
            type="button"
            aria-label="关闭"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            onClick={() => setVideoItem(null)}
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <div onClick={(e) => e.stopPropagation()} className="max-h-full w-full max-w-4xl">
            <video src={videoItem.url} controls autoPlay className="max-h-[80vh] w-full rounded-lg bg-black" />
            <p className="mt-2 truncate text-center text-xs text-white/70">{videoItem.name}</p>
          </div>
        </div>
      )}
    </div>
  );
}
