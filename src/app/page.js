"use client";
import { useState, useRef, useEffect } from "react";
import { signOut } from "next-auth/react";
import { faImages, faTrashAlt, faUpload, faSearchPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ToastContainer, toast } from "react-toastify";
import Footer from '@/components/Footer';
import Link from "next/link";
import LoadingOverlay from "@/components/LoadingOverlay";

const LoginButton = ({ onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-slate-700 active:scale-[0.98]"
  >
    {children}
  </button>
);

const COPY_ICON = (
  <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
    <path d="M7 3.5A1.5 1.5 0 018.5 2h8A1.5 1.5 0 0118 3.5v9a1.5 1.5 0 01-1.5 1.5h-8A1.5 1.5 0 017 12.5v-9z" />
    <path d="M3.5 6A1.5 1.5 0 002 7.5v9A1.5 1.5 0 003.5 18h9a1.5 1.5 0 001.5-1.5V16H5.5A1.5 1.5 0 014 14.5V6H3.5z" />
  </svg>
);

const CHANNEL_ICON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
  </svg>
);

const TABS = [
  { key: 'preview', label: '预览' },
  { key: 'htmlLinks', label: 'HTML' },
  { key: 'markdownLinks', label: 'Markdown' },
  { key: 'bbcodeLinks', label: 'BBCode' },
  { key: 'viewLinks', label: 'Links' },
];

export default function Home() {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [uploadedFilesNum, setUploadedFilesNum] = useState(0);
  const [selectedImage, setSelectedImage] = useState(null);
  const [activeTab, setActiveTab] = useState('preview');
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [IP, setIP] = useState('');
  const [Total, setTotal] = useState('?');
  const [selectedOption, setSelectedOption] = useState('tgchannel');
  const [isAuthapi, setisAuthapi] = useState(false);
  const [Loginuser, setLoginuser] = useState('');
  const [boxType, setBoxtype] = useState("img");

  const parentRef = useRef(null);

  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36",
  };

  useEffect(() => {
    ip();
    getTotal();
    isAuth();
  }, []);

  const ip = async () => {
    try {
      const res = await fetch(`/api/ip`, { method: "GET", headers: { 'Content-Type': 'application/json' } });
      const data = await res.json();
      setIP(data.ip);
    } catch (error) {
      console.error('请求出错:', error);
    }
  };

  const isAuth = async () => {
    try {
      const res = await fetch(`/api/enableauthapi/isauth`, { method: "GET", headers: { 'Content-Type': 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        setisAuthapi(true);
        setLoginuser(data.role);
      } else {
        setisAuthapi(false);
        setSelectedOption("58img");
      }
    } catch (error) {
      console.error('请求出错:', error);
    }
  };

  const getTotal = async () => {
    try {
      const res = await fetch(`/api/total`, { method: "GET", headers: { 'Content-Type': 'application/json' } });
      const data = await res.json();
      setTotal(data.total);
    } catch (error) {
      console.error('请求出错:', error);
    }
  };

  const handleFileChange = (event) => {
    const newFiles = event.target.files;
    const filteredFiles = Array.from(newFiles).filter(file =>
      !selectedFiles.find(selFile => selFile.name === file.name));
    const uniqueFiles = filteredFiles.filter(file =>
      !uploadedImages.find(upImg => upImg.name === file.name));
    setSelectedFiles([...selectedFiles, ...uniqueFiles]);
    event.target.value = '';
  };

  const handleClear = () => {
    setSelectedFiles([]);
  };

  const getTotalSizeInMB = (files) => {
    const totalSizeInBytes = Array.from(files).reduce((acc, file) => acc + file.size, 0);
    return (totalSizeInBytes / (1024 * 1024)).toFixed(2);
  };

  const handleUpload = async (file = null) => {
    setUploading(true);
    const filesToUpload = file ? [file] : selectedFiles;
    if (filesToUpload.length === 0) {
      toast.error('请选择要上传的文件');
      setUploading(false);
      return;
    }

    const formFieldName = selectedOption === "tencent" ? "media" : "file";
    let successCount = 0;

    try {
      for (const file of filesToUpload) {
        const formData = new FormData();
        formData.append(formFieldName, file);
        try {
          const targetUrl = selectedOption === "tgchannel" || selectedOption === "r2"
            ? `/api/enableauthapi/${selectedOption}`
            : `/api/${selectedOption}`;
          const response = await fetch(targetUrl, { method: 'POST', body: formData, headers: headers });

          if (response.ok) {
            const result = await response.json();
            file.url = result.url;
            setUploadedImages((prevImages) => [...prevImages, file]);
            setSelectedFiles((prevFiles) => prevFiles.filter(f => f !== file));
            successCount++;
          } else {
            let errorMsg;
            try {
              const errorData = await response.json();
              errorMsg = errorData.message || `上传 ${file.name} 图片时出错`;
            } catch (jsonError) {
              errorMsg = `上传 ${file.name} 图片时发生未知错误`;
            }
            switch (response.status) {
              case 400: toast.error(`请求无效: ${errorMsg}`); break;
              case 403: toast.error(`无权限访问资源: ${errorMsg}`); break;
              case 404: toast.error(`资源未找到: ${errorMsg}`); break;
              case 500: toast.error(`服务器错误: ${errorMsg}`); break;
              case 401: toast.error(`未授权: ${errorMsg}`); break;
              default: toast.error(`上传 ${file.name} 图片时出错: ${errorMsg}`);
            }
          }
        } catch (error) {
          toast.error(`上传 ${file.name} 图片时出错`);
        }
      }
      setUploadedFilesNum(uploadedFilesNum + successCount);
      toast.success(`已成功上传 ${successCount} 张图片`);
    } catch (error) {
      console.error('上传过程中出现错误:', error);
      toast.error('上传错误');
    } finally {
      setUploading(false);
    }
  };

  const handlePaste = (event) => {
    const clipboardItems = event.clipboardData.items;
    for (let i = 0; i < clipboardItems.length; i++) {
      const item = clipboardItems[i];
      if (item.kind === 'file' && item.type.includes('image')) {
        const file = item.getAsFile();
        setSelectedFiles([...selectedFiles, file]);
        break;
      }
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const files = event.dataTransfer.files;
    if (files.length > 0) {
      const filteredFiles = Array.from(files).filter(file => !selectedFiles.find(selFile => selFile.name === file.name));
      setSelectedFiles([...selectedFiles, ...filteredFiles]);
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
  };

  const calculateMinHeight = () => {
    const rows = Math.ceil(selectedFiles.length / 4);
    return `${rows * 220}px`;
  };

  const handleImageClick = (index) => {
    if (selectedFiles[index].type.startsWith('image/')) setBoxtype("img");
    else if (selectedFiles[index].type.startsWith('video/')) setBoxtype("video");
    else setBoxtype("other");
    setSelectedImage(URL.createObjectURL(selectedFiles[index]));
  };

  const handleCloseImage = () => setSelectedImage(null);

  const handleRemoveImage = (index) => {
    setSelectedFiles(selectedFiles.filter((_, idx) => idx !== index));
  };

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('链接复制成功');
    } catch (err) {
      toast.error("链接复制失败");
    }
  };

  const handleCopyCode = async () => {
    const codeElements = parentRef.current.querySelectorAll('code');
    const values = Array.from(codeElements).map(code => code.textContent);
    try {
      await navigator.clipboard.writeText(values.join("\n"));
      toast.success('链接复制成功');
    } catch (error) {
      toast.error(`链接复制失败\n${error}`);
    }
  };

  const handlerenderImageClick = (imageUrl, type) => {
    setBoxtype(type);
    setSelectedImage(imageUrl);
  };

  const renderFile = (data, index) => {
    const fileUrl = data.url;
    if (data.type.startsWith('image/')) {
      return (
        <img
          key={`image-${index}`}
          src={fileUrl}
          alt={`Uploaded ${index}`}
          className="h-full w-full cursor-zoom-in object-contain"
          onClick={() => handlerenderImageClick(fileUrl, "img")}
        />
      );
    } else if (data.type.startsWith('video/')) {
      return (
        <video
          key={`video-${index}`}
          src={fileUrl}
          className="h-full w-full cursor-pointer object-contain"
          controls
          onClick={() => handlerenderImageClick(fileUrl, "video")}
        />
      );
    }
    return (
      <img
        key={`image-${index}`}
        src={fileUrl}
        alt={`Uploaded ${index}`}
        className="h-full w-full cursor-zoom-in object-contain"
        onClick={() => handlerenderImageClick(fileUrl, "other")}
      />
    );
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'preview':
        return (
          <div className="flex flex-col gap-3">
            {uploadedImages.map((data, index) => (
              <div key={index} className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:flex-row sm:items-center">
                <div
                  className="h-28 w-full shrink-0 overflow-hidden rounded-xl border border-slate-100 sm:h-24 sm:w-24"
                  style={{ backgroundImage: 'repeating-conic-gradient(#f1f5f9 0% 25%, #ffffff 0% 50%)', backgroundSize: '14px 14px' }}
                >
                  {renderFile(data, index)}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  {[
                    { label: '直链', text: data.url },
                    { label: 'Markdown', text: `![${data.name}](${data.url})` },
                    { label: 'HTML', text: `<a href="${data.url}" target="_blank"><img src="${data.url}"></a>` },
                    { label: 'BBCode', text: `[img]${data.url}[/img]` },
                  ].map((item, i) => (
                    <div key={`input-${i}`} className="group flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 transition focus-within:border-blue-400 focus-within:bg-white hover:border-blue-300">
                      <span className="w-16 shrink-0 text-[11px] font-medium text-slate-400">{item.label}</span>
                      <input
                        readOnly
                        value={item.text}
                        onClick={() => handleCopy(item.text)}
                        className="min-w-0 flex-1 cursor-pointer bg-transparent font-mono text-xs text-slate-700 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopy(item.text)}
                        title="复制"
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-blue-50 hover:text-blue-600"
                      >
                        {COPY_ICON}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        );
      case 'htmlLinks':
        return (
          <div ref={parentRef} onClick={handleCopyCode} className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-blue-300">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">点击任意处复制全部</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-600">{COPY_ICON} 复制全部</span>
            </div>
            <div className="space-y-1.5 rounded-xl bg-slate-50 p-3">
              {uploadedImages.map((data, index) => (
                <code key={index} className="block break-all font-mono text-xs leading-relaxed text-slate-700">{`<img src="${data.url}" alt="${data.name}" />`}</code>
              ))}
            </div>
          </div>
        );
      case 'markdownLinks':
        return (
          <div ref={parentRef} onClick={handleCopyCode} className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-blue-300">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">点击任意处复制全部</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-600">{COPY_ICON} 复制全部</span>
            </div>
            <div className="space-y-1.5 rounded-xl bg-slate-50 p-3">
              {uploadedImages.map((data, index) => (
                <code key={index} className="block break-all font-mono text-xs leading-relaxed text-slate-700">{`![${data.name}](${data.url})`}</code>
              ))}
            </div>
          </div>
        );
      case 'bbcodeLinks':
        return (
          <div ref={parentRef} onClick={handleCopyCode} className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-blue-300">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">点击任意处复制全部</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-600">{COPY_ICON} 复制全部</span>
            </div>
            <div className="space-y-1.5 rounded-xl bg-slate-50 p-3">
              {uploadedImages.map((data, index) => (
                <code key={index} className="block break-all font-mono text-xs leading-relaxed text-slate-700">{`[img]${data.url}[/img]`}</code>
              ))}
            </div>
          </div>
        );
      case 'viewLinks':
        return (
          <div ref={parentRef} onClick={handleCopyCode} className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-blue-300">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">点击任意处复制全部</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-600">{COPY_ICON} 复制全部</span>
            </div>
            <div className="space-y-1.5 rounded-xl bg-slate-50 p-3">
              {uploadedImages.map((data, index) => (
                <code key={index} className="block break-all font-mono text-xs leading-relaxed text-slate-700">{`${data.url}`}</code>
              ))}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const handleSelectChange = (e) => setSelectedOption(e.target.value);
  const handleSignOut = () => signOut({ callbackUrl: '/' });

  const renderButton = () => {
    if (!isAuthapi) {
      return <Link href="/login"><LoginButton>登录</LoginButton></Link>;
    }
    switch (Loginuser) {
      case 'user':
        return <LoginButton onClick={handleSignOut}>登出</LoginButton>;
      case 'admin':
        return <Link href="/admin"><LoginButton>管理后台</LoginButton></Link>;
      default:
        return <Link href="/login"><LoginButton>登录</LoginButton></Link>;
    }
  };

  return (
    <main
      className="flex min-h-screen w-full flex-col bg-[#f8fafc] text-slate-900"
      style={{ backgroundImage: 'radial-gradient(ellipse 85% 45% at 50% -10%, rgba(99,102,241,0.11), transparent 65%)' }}
    >
      <header className="sticky top-0 z-40 h-16 w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-sm text-white shadow-sm shadow-blue-500/30">
              <FontAwesomeIcon icon={faImages} />
            </span>
            <span className="text-base font-semibold tracking-tight text-slate-900">图床</span>
            <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200/70 sm:inline-flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              在线
            </span>
          </div>
          <div className="flex items-center gap-2">{renderButton()}</div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 pb-12 pt-8 sm:px-6 sm:pt-10">
        <div className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-medium text-blue-700 ring-1 ring-blue-100">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
              简单 · 快速 · 稳定
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">图片与视频上传</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
              <span>单文件最大 5 MB</span>
              <span className="text-slate-300">·</span>
              <span>已托管 <b className="font-semibold text-blue-600">{Total}</b> 张图片</span>
              <span className="text-slate-300">·</span>
              <span>你的 IP：<code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600">{IP || '获取中'}</code></span>
            </p>
          </div>

          <div className="flex items-center gap-3 self-start rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-sm sm:self-auto">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">{CHANNEL_ICON}</div>
            <div className="flex flex-col">
              <label htmlFor="upload-channel" className="text-[11px] font-medium text-slate-400">上传通道</label>
              <div className="relative">
                <select
                  id="upload-channel"
                  value={selectedOption}
                  onChange={handleSelectChange}
                  className="mt-0.5 cursor-pointer appearance-none bg-transparent pr-5 text-sm font-semibold text-slate-800 outline-none"
                >
                  <option value="tg">TG(会失效)</option>
                  <option value="tgchannel">TG_Channel</option>
                  <option value="r2">R2</option>
                  <option value="58img">58img</option>
                </select>
                <svg viewBox="0 0 20 20" fill="currentColor" className="pointer-events-none absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/4 text-slate-400" aria-hidden="true">
                  <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragEnter={() => setIsDragging(true)}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setIsDragging(false); }}
          onPaste={handlePaste}
          style={{ minHeight: calculateMinHeight() }}
          className={`relative rounded-2xl border-2 border-dashed p-4 transition-all duration-200 sm:p-5 ${
            isDragging
              ? 'border-blue-500 bg-blue-50/70 shadow-inner'
              : 'border-slate-300/80 bg-white/75 hover:border-blue-400/80 hover:bg-white'
          }`}
        >
          <LoadingOverlay loading={uploading} />
          {selectedFiles.length === 0 ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-xl text-white shadow-lg shadow-blue-500/25">
                <FontAwesomeIcon icon={faUpload} />
              </div>
              <p className="mt-4 text-base font-medium text-slate-800">拖拽文件到这里，或点击下方按钮选择</p>
              <p className="mt-1.5 text-sm text-slate-400">
                也支持直接 <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-xs text-slate-500">Ctrl</kbd> +{' '}
                <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-xs text-slate-500">V</kbd> 粘贴截图
              </p>
              <label
                htmlFor="file-upload"
                className="mt-5 cursor-pointer rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-blue-500/25 transition hover:bg-blue-500 active:scale-[0.98]"
              >
                浏览文件
              </label>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              {selectedFiles.map((file, index) => (
                <div
                  key={index}
                  className="group relative w-40 overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div
                    className="relative aspect-square w-full cursor-pointer overflow-hidden"
                    style={{ backgroundImage: 'repeating-conic-gradient(#f1f5f9 0% 25%, #ffffff 0% 50%)', backgroundSize: '16px 16px' }}
                    onClick={() => handleImageClick(index)}
                  >
                    {file.type.startsWith('image/') && (
                      <img src={URL.createObjectURL(file)} alt={file.name} className="h-full w-full object-contain" />
                    )}
                    {file.type.startsWith('video/') && (
                      <video src={URL.createObjectURL(file)} controls className="h-full w-full object-contain" />
                    )}
                    {!file.type.startsWith('image/') && !file.type.startsWith('video/') && (
                      <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-slate-500">{file.name}</div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleRemoveImage(index); }}
                      title="移除"
                      className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/70 text-white opacity-0 backdrop-blur transition group-hover:opacity-100 hover:bg-red-500"
                    >
                      <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5"><path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" /></svg>
                    </button>
                  </div>
                  <div className="p-2.5">
                    <p className="truncate text-xs font-medium text-slate-700" title={file.name}>{file.name}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">{(file.size / 1024).toFixed(0)} KB</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleImageClick(index)}
                          title="放大预览"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-600 transition hover:bg-blue-50 hover:text-blue-600"
                        >
                          <FontAwesomeIcon icon={faSearchPlus} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpload(file)}
                          title="单独上传"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-xs text-emerald-600 transition hover:bg-emerald-500 hover:text-white"
                        >
                          <FontAwesomeIcon icon={faUpload} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <label
              htmlFor="file-upload"
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 active:scale-[0.98]"
            >
              <FontAwesomeIcon icon={faImages} className="text-xs" />
              选择图片
            </label>
            <input id="file-upload" type="file" className="hidden" onChange={handleFileChange} multiple />
            <div className="text-sm text-slate-500">
              已选择 <b className="font-semibold text-slate-800">{selectedFiles.length}</b> 个文件
              {selectedFiles.length > 0 && <span className="text-slate-400"> · {getTotalSizeInMB(selectedFiles)} MB</span>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClear}
              disabled={selectedFiles.length === 0}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FontAwesomeIcon icon={faTrashAlt} className="mr-1.5 text-xs" />
              清除
            </button>
            <button
              type="button"
              onClick={() => handleUpload()}
              disabled={uploading || selectedFiles.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-blue-500/25 transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FontAwesomeIcon icon={faUpload} className="text-xs" />
              {uploading ? '上传中…' : '开始上传'}
            </button>
          </div>
        </div>

        <ToastContainer />

        {uploadedImages.length > 0 && (
          <section className="mt-8">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">上传结果</h2>
                <p className="mt-0.5 text-xs text-slate-400">点击任意链接即可复制 · 共 {uploadedImages.length} 个文件</p>
              </div>
              <div className="flex flex-wrap gap-1 self-start rounded-xl border border-slate-200/80 bg-white p-1 shadow-sm sm:self-auto">
                {TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      activeTab === tab.key
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            {renderTabContent()}
          </section>
        )}
      </div>

      {selectedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm"
          onClick={handleCloseImage}
        >
          <div
            className="relative max-h-[88vh] max-w-4xl overflow-hidden rounded-2xl bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleCloseImage}
              className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/70 text-white transition hover:bg-red-500"
              aria-label="关闭"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4"><path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" /></svg>
            </button>
            {boxType === "img" ? (
              <img src={selectedImage} alt="预览" className="max-h-[80vh] max-w-full rounded-xl object-contain" />
            ) : boxType === "video" ? (
              <video src={selectedImage} controls className="max-h-[80vh] max-w-full rounded-xl object-contain" />
            ) : (
              <div className="p-8 text-sm text-slate-500">不支持预览此文件类型</div>
            )}
          </div>
        </div>
      )}

      <div className="mt-auto border-t border-slate-200/80 bg-white/80">
        <Footer />
      </div>
    </main>
  );
}
