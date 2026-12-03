/* 离线缓存：首次打开后整站可用，断网也能点开
   ⚠️ 每次改了页面（index.html / assets / images），把下面的 VERSION 加一，
      手机下次打开才会拉到新版本。否则会一直用缓存里的旧页面。 */
const VERSION = "arg-2027-v26";
const CORE = [
  "./",
  "index.html",
  "assets/style.css",
  "assets/app.js",
  "assets/data.js",
  "assets/spots.js",
  "manifest.webmanifest",
  "images/hero.webp",
  "images/ba.webp",
  "images/calafate.webp",
  "images/ushuaia.webp",
  "images/iguazu.webp",
  "images/glaciar-trek.webp",
  "images/pinguinos.webp",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) =>
      /* 单个资源失败不阻断整体安装 */
      Promise.allSettled(CORE.map((u) => c.add(new Request(u, { cache: "reload" }))))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  /* 外部接口（天气、汇率）不缓存，失败由页面自己的本地缓存兜底 */
  if (url.origin !== location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put("index.html", copy));
        return res;
      }).catch(() => caches.match("index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
    })
  );
});
