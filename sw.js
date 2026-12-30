// 我帮你说 · GitHub Pages 离线缓存（1.11：Qwen 设备判断（崩溃记忆+WebGPU 探测）；iPhone 上 Qwen 保留可选并按设备自动判断；加载中/失败/未下载不再反复弹模型 sheet（排队自动说 / mili 兜底）；选 Qwen 时停 mili、Qwen 合成前清缓存降低内存峰值；v10 左滑删除/键盘贴合/新用户默认 mili 全部保留）
// 单文件页面（含两个引擎与 mili 模型，约 54MB）+ manifest + 图标 全部缓存；断网/被杀后台再打开也能从缓存起。
const VERSION = '1.11';
const CACHE = 'wobang-pages-' + VERSION;
const ASSETS = [
  './', './index.html', './manifest.json',
  './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/favicon-32.png'
];
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 逐个重新拉取（cache: 'reload' 绕过 HTTP 缓存）：同版本重新部署时，缓存里也必须换成新文件
    await Promise.all(ASSETS.map(async (u) => {
      try {
        const res = await fetch(u, { cache: 'reload' });
        if (res && (res.ok || res.type === 'opaque')) await cache.put(u, res);
      } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    // 清掉所有旧缓存：v1–v10（包括旧版重复前缀的 wobang-pages-wobang-pages-v2）等
    await Promise.all(keys.filter(k => k.startsWith('wobang-pages-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 模型从 HuggingFace 下，不拦
  if (url.pathname.endsWith('/sw.js')) return; // sw.js 永远走网络：页面「检查更新」要读到最新版本
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      throw err;
    }
  })());
});
