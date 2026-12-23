import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="w-full py-3 text-center text-xs text-slate-400">
      <p>
        Copyright Ⓒ 2024 All rights reserved. 请勿上传违反中国法律的图片，违者后果自负。 本程序基于 Cloudflare Pages，开源于
        <Link
          href="https://github.com/congyuyang666/image"
          className="ml-1 text-blue-500 hover:text-blue-700"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub Telegraph-Image
        </Link>
      </p>
    </footer>
  );
}
