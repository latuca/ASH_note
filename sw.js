// ASH Note 서비스 워커: 앱 파일을 기기에 저장해 두어 인터넷 없이도 열리게 함
// 앱을 고쳐서 다시 올릴 때는 아래 VERSION 숫자를 올려 주세요.
const VERSION = 'v2';
const APP_CACHE = 'ash-note-app-' + VERSION;
const LIB_CACHE = 'ash-note-lib';          // PDF 읽기 도구(pdf.js) 보관
const APP_FILES = [
  './', './index.html', './manifest.webmanifest',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP_CACHE).then(c => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys())
      if (k.startsWith('ash-note-app-') && k !== APP_CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 앱 화면(HTML): 인터넷이 되면 최신 파일, 안 되면 저장해 둔 파일
  if (req.mode === 'navigate'){
    e.respondWith((async () => {
      const cache = await caches.open(APP_CACHE);
      try {
        const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 4000);
        const res = await fetch(req, { signal: ctrl.signal }); clearTimeout(t);
        if (res.ok) cache.put('./index.html', res.clone());
        return res;
      } catch (_) {
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  // PDF 읽기 도구: 한 번 받으면 저장해 두고 계속 사용 (주소에 버전이 있어 바뀌지 않음)
  if (url.hostname === 'cdnjs.cloudflare.com'){
    e.respondWith(caches.open(LIB_CACHE).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }

  // 아이콘 등 나머지 앱 파일: 저장된 것 먼저
  if (url.origin === self.location.origin){
    e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
  }
});
