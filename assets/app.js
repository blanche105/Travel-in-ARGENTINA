/* ============================================================
   阿根廷 · 2027 —— 页面逻辑
   ============================================================ */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const fmtMoney = (n) =>
    "¥" + Number(n || 0).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const fmtNum = (n, d = 0) =>
    Number(n || 0).toLocaleString("zh-CN", { minimumFractionDigits: d, maximumFractionDigits: d });

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const STORAGE_OK = (() => {
    try {
      localStorage.setItem("arg.probe", "1");
      localStorage.removeItem("arg.probe");
      return true;
    } catch (e) {
      return false;
    }
  })();

  const store = {
    get(k, d) {
      try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; }
    },
    set(k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
    },
  };

  const K = {
    ledger: "arg.ledger.v1",
    todos: "arg.todos.v1",
    foods: "arg.foods.v1",
    tips: "arg.tips.v1",
    weather: "arg.weather.v1",
    day: "arg.day.v1",
    who: "arg.who.v1",
  };

  const WD = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  const wdOf = (md) => {
    const [m, d] = String(md).split("/").map(Number);
    return WD[new Date(2027, m - 1, d).getDay()];
  };

  const TODAY = new Date();
  const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  /* ---------------- 吐司 ---------------- */
  let toastTimer;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.dataset.show = "true";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.dataset.show = "false"), 2200);
  }

  /* ---------------- 弹层 ---------------- */
  let lastFocus = null;
  function openSheet(el) {
    lastFocus = document.activeElement;
    el.dataset.open = "true";
    document.body.style.overflow = "hidden";
    const body = $(".sheet__body", el);
    if (body) body.scrollTop = 0;
    const c = $(".sheet__close", el);
    if (c) setTimeout(() => c.focus({ preventScroll: true }), 60);
  }
  function closeSheet(el) {
    el.dataset.open = "false";
    if (!$$('.sheet[data-open="true"]').length) document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  document.addEventListener("click", (e) => {
    const c = e.target.closest("[data-close]");
    if (c) closeSheet(c.closest(".sheet"));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const open = $('.sheet[data-open="true"]');
    if (open) closeSheet(open);
  });

  /* ============================================================
     HERO
     ============================================================ */
  const IS_IOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  const TZ_LABEL = {
    "Asia/Shanghai": "北京时间",
    "Europe/Amsterdam": "阿姆斯特丹时间",
    "Europe/Paris": "巴黎时间",
    "America/Argentina/Buenos_Aires": "阿根廷时间",
  };

  const fmtInZone = (d, tz) =>
    new Intl.DateTimeFormat("zh-CN", {
      timeZone: tz, month: "numeric", day: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: false,
    }).format(d);

  function initHero() {
    $("#heroRange").textContent = TRIP.dateRange;
    $("#heroDur").textContent = TRIP.duration;
    startCountdown();
    setInterval(startCountdown, 30000); // 换到下一段航班时自动切换
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (countTimer) { clearInterval(countTimer); countTimer = null; }
      } else {
        startCountdown();
      }
    });
  }

  let countTarget = 0;
  let countTimer = null;

  function allFlights() {
    return [
      ...FLIGHTS_INTL.map((f) => ({ ...f, kind: "intl" })),
      ...FLIGHTS_DOM.map((f) => ({ ...f, kind: "dom" })),
    ]
      .filter((f) => f.at)
      .sort((a, b) => new Date(a.at) - new Date(b.at));
  }

  function startCountdown() {
    const now = Date.now();
    const next = allFlights().find((f) => new Date(f.at).getTime() > now);
    const box = $("#countdown");
    if (!next) {
      if (countTimer) { clearInterval(countTimer); countTimer = null; }
      box.hidden = false;
      $("#countK").textContent = "行程已结束";
      $("#countRow").hidden = true;
      $("#countT").textContent = "2 月 12 日 16:55 落地北京";
      return;
    }
    if (countTarget === new Date(next.at).getTime() && countTimer) return;

    countTarget = new Date(next.at).getTime();
    const A = AIRPORTS[next.from], B = AIRPORTS[next.to];
    const dep = new Date(next.at);
    const devTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const localLine = `${fmtInZone(dep, A.tz)} ${TZ_LABEL[A.tz] || ""}`.trim();

    $("#countK").textContent = `距 ${next.fno} 起飞 · ${A.short || A.name} → ${B.short || B.name}`;
    $("#countRow").hidden = false;
    $("#countT").textContent =
      devTz && devTz !== A.tz
        ? `${localLine}（你当地 ${fmtInZone(dep, devTz)}）`
        : localLine;
    box.hidden = false;

    tickCountdown();
    if (!countTimer) countTimer = setInterval(tickCountdown, 1000);
  }

  function tickCountdown() {
    const box = $("#countdown");
    if (!box || box.hidden) return;
    const ms = countTarget - Date.now();
    if (ms <= 0) {
      if (countTimer) { clearInterval(countTimer); countTimer = null; }
      startCountdown();
      return;
    }
    const total = Math.floor(ms / 1000);
    $("#cDay").textContent = Math.floor(total / 86400);
    $("#cHour").textContent = String(Math.floor((total % 86400) / 3600)).padStart(2, "0");
    $("#cMin").textContent = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
    $("#cSec").textContent = String(total % 60).padStart(2, "0");
  }

  /* ============================================================
     概览里的小路线条（手绘图标 + 虚线串联）
     ============================================================ */
  /* 四座城市的插画：72×72 的画面，平涂 + 墨线，参考手绘旅行地图的写法 */
  const ART = {
    ba: `
      <path class="f-sand" d="M4,62 H68 V66 H4 Z"/>
      <path class="f-terra" d="M8,62 V46 H22 V62 Z"/>
      <path class="f-terra2" d="M6,46 L15,37 L24,46 Z"/>
      <path class="f-line" d="M11,50 H14 V54 H11 Z M16,50 H19 V54 H16 Z"/>
      <path class="f-terra" d="M50,62 V48 H64 V62 Z"/>
      <path class="f-terra2" d="M48,48 L57,39 L66,48 Z"/>
      <path class="f-line" d="M53,52 H56 V56 H53 Z M58,52 H61 V56 H58 Z"/>
      <path class="f-cream" d="M36,12 L41,19 L42,62 L30,62 L31,19 Z"/>
      <path class="l-detail" d="M36,19 V60"/>
      <circle class="f-glow" cx="59" cy="11" r="3.4"/>
    `,
    calafate: `
      <path class="f-water" d="M2,64 H70 V70 H2 Z"/>
      <path class="f-ice" d="M12,60 L26,26 L33,40 L43,20 L62,60 Z"/>
      <path class="f-snow" d="M26,26 L31,36 L27,34 L23,38 Z"/>
      <path class="f-snow" d="M43,20 L48,31 L44,29 L40,33 Z"/>
      <path class="f-ice2" d="M21,60 C29,53 40,53 47,60 Z"/>
      <path class="l-detail" d="M28,59 L30,53 M35,60 L35,52 M42,59 L40,52"/>
      <path class="f-terra" d="M8,60 V52 H17 V60 Z"/>
      <path class="f-terra2" d="M6,52 L12.5,46 L19,52 Z"/>
    `,
    ushuaia: `
      <path class="f-rock" d="M7.4,65 Q7,57.6 13.4,57 H32.6 Q39,57.6 38.6,65 Z"/>
      <path class="l-detail" d="M12.6,62.6 H17.4 M25,62.6 H30"/>
      <path class="f-paper" d="M14.8,57.2 L18.3,29 H27.7 L31.2,57.2 Z"/>
      <path class="f-red" d="M16.7,41 H29.3 L30.1,47 H15.9 Z"/>
      <path class="f-red" d="M18.2,29 H27.8 L28.3,33 H17.7 Z"/>
      <path class="f-glow" d="M17.9,23.4 H28.1 V29 H17.9 Z"/>
      <path class="f-ink" d="M17.7,23.4 L23,18.4 L28.3,23.4 Z"/>
      <path class="l-ray" d="M16.6,24 L11.4,20.8 M29.4,24 L34.6,20.8"/>
      <path class="l-wave" d="M2,68 q5,-4 10,0 t10,0 t10,0 t10,0 t10,0 t10,0"/>
      <path class="f-red" d="M46,59.6 H68 L64.4,65 H50.6 Z"/>
      <path class="f-paper" d="M50,52.4 H60.6 V59.6 H50 Z"/>
      <path class="f-terra2" d="M48.8,52.4 L55.3,47.6 L61.8,52.4 Z"/>
      <path class="l-detail" d="M52.6,55 H58"/>
      <path class="f-ink" d="M63,52.6 V45.6 L67.2,47.8 L63,50"/>
    `,
    iguazu: `
      <path class="f-rock" d="M4,24 H21 V62 H4 Z"/>
      <path class="f-rock" d="M51,19 H68 V62 H51 Z"/>
      <path class="f-leaf" d="M4,24 q8,-9 17,-5 v7 q-8,-3 -17,1 Z"/>
      <path class="f-leaf" d="M51,19 q8,-9 17,-5 v7 q-8,-3 -17,1 Z"/>
      <path class="f-water" d="M21,20 H51 L54,62 H18 Z"/>
      <path class="l-foam" d="M25,24 V59 M31,21 V60 M37,21 V60 M43,23 V60 M48,26 V59"/>
      <path class="f-mist" d="M22,56 C24,50 30,50 32,56 Z"/>
      <path class="f-mist" d="M40,56 C42,50 48,50 50,56 Z"/>
      <path class="f-water2" d="M4,62 H68 V70 H4 Z"/>
      <path class="l-wave" d="M8,66 q5,-3 10,0 t10,0 t10,0 t10,0 t10,0"/>
    `,
  };

  function renderRouteStrip() {
    const nodes = [
      { id: "ba", x: 46, latin: "Buenos Aires", name: "布宜诺斯艾利斯", n: 1 },
      { id: "calafate", x: 130, latin: "El Calafate", name: "埃尔卡拉法特", n: 2 },
      { id: "ushuaia", x: 214, latin: "Ushuaia", name: "乌斯怀亚", n: 3 },
      { id: "iguazu", x: 298, latin: "Iguazú", name: "伊瓜苏", n: 4 },
    ];
    const svg = `
<svg class="rstrip" viewBox="0 0 344 128" role="img" aria-label="路线顺序：布宜诺斯艾利斯、埃尔卡拉法特、乌斯怀亚、伊瓜苏港">
  <defs>
    <filter id="roughInk" x="-12%" y="-12%" width="124%" height="124%">
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="7" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="1.1" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </defs>
  <path class="rstrip__dotted"
        d="M46,50 C70,26 106,26 130,50 C154,74 190,74 214,50 C238,26 274,26 298,50"/>
  <g filter="url(#roughInk)">
    ${nodes
      .map(
        (n) =>
          `<g class="rstrip__art" transform="translate(${n.x - 36},12)">${ART[n.id]}</g>`
      )
      .join("")}
  </g>
  ${nodes
    .map(
      (n) => `<g class="rstrip__badge">
        <circle cx="${n.x + 26}" cy="20" r="6.6"/>
        <text x="${n.x + 26}" y="22.6">${n.n}</text>
      </g>`
    )
    .join("")}
  ${nodes
    .map(
      (n) =>
        `<text class="rstrip__latin" x="${n.x}" y="100">${esc(n.latin)}</text>` +
        `<text class="rstrip__city" x="${n.x}" y="114">${esc(n.name)}</text>`
    )
    .join("")}
</svg>`;
    $("#routeStrip").innerHTML = svg;
    const card = $("#routeCard");
    if (card) card.addEventListener("click", () => openSheet($("#mapSheet")));
  }

  /* ============================================================
     路线图
     ============================================================ */
  function renderMap() {
    const { W, H, paths, pins, ticks } = MAP;
    const arc = (a, b, curve) => {
      const [x1, y1] = pins[a], [x2, y2] = pins[b];
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const dx = x2 - x1, dy = y2 - y1;
      return `M${x1},${y1} Q${(mx - dy * curve).toFixed(1)},${(my + dx * curve).toFixed(1)} ${x2},${y2}`;
    };

    const mapLink = (id) => {
      const g = CITY_GEO[id];
      return `https://www.google.com/maps/search/?api=1&query=${g.lat},${g.lon}`;
    };

    const labels = {
      iguazu: { x: 339, y: 91, anchor: "end", text: "伊瓜苏港" },
      ba: { x: 286, y: 309, anchor: "start", text: "布宜诺斯艾利斯" },
      calafate: { x: 41, y: 665, anchor: "start", text: "埃尔卡拉法特" },
      ushuaia: { x: 111, y: 776, anchor: "start", text: "乌斯怀亚" },
    };

    const svg = `
<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="阿根廷路线示意图：布宜诺斯艾利斯往返伊瓜苏港，以及布宜诺斯艾利斯经埃尔卡拉法特、乌斯怀亚的往返环线">
  <g>
    ${paths.map((d) => `<path class="map__land" d="${d}"/>`).join("")}
  </g>
  <g>
    ${ticks.map(([y, t]) => `<line class="map__tick" x1="338" y1="${y}" x2="344" y2="${y}"/><text class="map__ticktext" x="348" y="${y + 3}">${t}</text>`).join("")}
  </g>
  <g>
    <path class="map__route" d="${arc("ba", "iguazu", -0.09)}"/>
    <path class="map__route" d="${arc("iguazu", "ba", -0.09)}"/>
    <path class="map__route" d="${arc("ba", "calafate", 0.09)}"/>
    <path class="map__route" d="${arc("calafate", "ushuaia", -0.16)}"/>
    <path class="map__route" d="${arc("ushuaia", "ba", 0.05)}"/>
  </g>
  <g>
    ${Object.entries(pins).map(([id, [x, y]]) => {
      const big = id === "ba";
      return `<circle class="map__pin ${big ? "map__pin--home" : ""}" cx="${x}" cy="${y}" r="${big ? 3.6 : 2.8}"/>`;
    }).join("")}
  </g>
  <g>
    ${Object.entries(labels).map(([id, l]) => `<a href="${mapLink(id)}" target="_blank" rel="noopener"><text class="map__label" x="${l.x}" y="${l.y}" text-anchor="${l.anchor}">${esc(l.text)}</text></a>`).join("")}
  </g>
</svg>`;
    $("#map").innerHTML = svg;
  }

  /* ============================================================
     交通
     ============================================================ */
  function flightCard(f) {
    const A = AIRPORTS[f.from], B = AIRPORTS[f.to];
    const link = (ap) => `https://www.google.com/maps/search/?api=1&query=${ap.geo[0]},${ap.geo[1]}`;
    const end = (ap, time, plus, isArr) => `
      <div class="fl__end ${isArr ? "fl__end--arr" : ""}">
        <div class="fl__time ${/^\d{1,2}:\d{2}$/.test(time) ? "" : "fl__time--tbd"}">${time}${plus ? "<sup>+1</sup>" : ""}</div>
        <a class="fl__ap" href="${link(ap)}" target="_blank" rel="noopener" title="${esc(ap.full)} · 在地图中打开">
          <span class="fl__code">${esc(f[isArr ? "to" : "from"])}</span>
          <span>${esc(ap.name)}</span>
        </a>
      </div>`;
    return `
    <article class="fl">
      <div class="fl__top">
        <span class="fl__fno">${esc(f.fno)}</span>
        <span>${esc(f.date)} ${esc(wdOf(f.date))}</span>
        <span class="fl__dur">${esc(f.dur)}</span>
      </div>
      <div class="fl__leg">
        ${end(A, f.dep, 0, false)}
        <div class="fl__mid" aria-hidden="true"><span>✈</span></div>
        ${end(B, f.arr, f.plus, true)}
      </div>
      ${f.note ? `<p class="fl__note">${esc(f.note)}</p>` : ""}
    </article>`;
  }

  function renderFlights(tab) {
    const list = tab === "dom" ? FLIGHTS_DOM : FLIGHTS_INTL;
    $("#flights").innerHTML = list.map(flightCard).join("");
    $$(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    $("#transferNote").textContent = TRANSFER_NOTE;
  }

  /* ============================================================
     目的地
     ============================================================ */
  function renderCities() {
    $("#cityRail").innerHTML = CITIES.map(
      (c) => `
      <button class="ccard" type="button" data-city="${c.id}" aria-label="查看${esc(c.name)}介绍">
        <img src="${c.cover}" alt="${esc(c.coverAlt)}" loading="lazy" decoding="async">
        <span class="ccard__body">
          <span class="ccard__latin">${esc(c.latin)}</span>
          <span class="ccard__name">${esc(c.name)}</span>
          <span class="ccard__tag">${esc(c.tag)}</span>
        </span>
      </button>`
    ).join("");

    $("#cityRail").addEventListener("click", (e) => {
      const b = e.target.closest("[data-city]");
      if (b) openCity(b.dataset.city);
    });
  }

  function openCity(id) {
    const c = CITIES.find((x) => x.id === id);
    if (!c) return;
    $("#citySheetTitle").textContent = c.name;
    const body = c.sections
      .map((sec) => {
        const cls = "csec" + (sec.note ? " csec--note" : "");
        if (sec.p)
          return `<div class="${cls}"><h3>${esc(sec.h)}</h3>${sec.p.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`;
        return `<div class="${cls}"><h3>${esc(sec.h)}</h3><ul>${sec.list.map((li) => `<li>${esc(li)}</li>`).join("")}</ul></div>`;
      })
      .join("");

    $("#citySheetBody").innerHTML = `
      <div class="cityhero">
        <img src="${c.cover}" alt="${esc(c.coverAlt)}" decoding="async" style="object-position:${c.pos || "50% 50%"}">
        <div class="cityhero__t">
          <div class="cityhero__latin">${esc(c.latin)}</div>
          <div class="cityhero__tag">${esc(c.tag)}</div>
        </div>
      </div>
      <div class="cstats">
        ${c.stats.map(([k, v]) => `<div>${esc(k)}<b>${esc(v)}</b></div>`).join("")}
      </div>
      ${body}
      <div class="csec" style="padding-bottom:8px"></div>`;
    $("#citySheetBody").scrollTop = 0;
    openSheet($("#citySheet"));
  }

  /* ============================================================
     天气
     ============================================================ */
  const WMO = {
    0: "晴", 1: "大致晴", 2: "局部多云", 3: "阴",
    45: "有雾", 48: "雾凇",
    51: "毛毛雨", 53: "小雨", 55: "中雨",
    56: "冻雨", 57: "冻雨",
    61: "小雨", 63: "中雨", 65: "大雨",
    66: "冻雨", 67: "冻雨",
    71: "小雪", 73: "中雪", 75: "大雪", 77: "雪粒",
    80: "阵雨", 81: "阵雨", 82: "强阵雨",
    85: "阵雪", 86: "强阵雪",
    95: "雷雨", 96: "雷雨伴冰雹", 99: "雷雨伴冰雹",
  };

  /* 24×24 线稿天气图标，统一 1.5 描边 */
  const WICON = {
    sun: '<circle cx="12" cy="12" r="4.1"/><path d="M12 2.6v2.1M12 19.3v2.1M2.6 12h2.1M19.3 12h2.1M5.4 5.4 6.9 6.9M17.1 17.1l1.5 1.5M18.6 5.4 17.1 6.9M6.9 17.1 5.4 18.6"/>',
    partly:
      '<circle cx="9.4" cy="9" r="3.2" fill="currentColor" stroke="none" opacity="0.5"/>' +
      '<path d="M6.9 19.4h9a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.5 1.3 3 3 0 0 0 .2 5.7Z"/>',
    cloud: '<path d="M6.8 18.4h9.6a3.6 3.6 0 0 0 .3-7.2 5.2 5.2 0 0 0-9.8 1.3 3 3 0 0 0-.1 5.9Z"/>',
    fog:
      '<path d="M6.8 13.4h9.6a3.6 3.6 0 0 0 .3-7.2 5.2 5.2 0 0 0-9.8 1.3 3 3 0 0 0-.1 5.9Z"/>' +
      '<path d="M4 17.2h16M6.6 20.2h11"/>',
    rain:
      '<path d="M6.8 14.2h9.6a3.6 3.6 0 0 0 .3-7.2 5.2 5.2 0 0 0-9.8 1.3 3 3 0 0 0-.1 5.9Z"/>' +
      '<path d="M8.9 17 8.1 19.6M12.2 17l-.8 2.6M15.5 17l-.8 2.6"/>',
    snow:
      '<path d="M6.8 14.2h9.6a3.6 3.6 0 0 0 .3-7.2 5.2 5.2 0 0 0-9.8 1.3 3 3 0 0 0-.1 5.9Z"/>' +
      '<path d="M12 16.4v4.2M9.9 17.6l4.2 2.4M14.1 17.6l-4.2 2.4"/>',
    thunder:
      '<path d="M6.8 13.6h9.6a3.6 3.6 0 0 0 .3-7.2 5.2 5.2 0 0 0-9.8 1.3 3 3 0 0 0-.1 5.9Z"/>' +
      '<path d="M13 15.2 10.4 19h3.2l-1 3.2"/>',
  };

  function wIcon(code) {
    if (code === 0) return "sun";
    if (code === 1 || code === 2) return "partly";
    if (code === 3) return "cloud";
    if (code === 45 || code === 48) return "fog";
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
    if (code >= 95) return "thunder";
    if (code >= 51) return "rain";
    return "cloud";
  }

  /* 温度条：把当日最低到最高放在一条 -5～35℃ 的刻度上，四座城市横向可比 */
  const BAR_FLOOR = -5;
  const BAR_CEIL = 35;
  const barPct = (v) =>
    Math.max(0, Math.min(100, ((v - BAR_FLOOR) / (BAR_CEIL - BAR_FLOOR)) * 100));

  function timeAgo(ts) {
    const m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return "刚刚更新";
    if (m < 60) return `${m} 分钟前`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} 小时前`;
    return `${Math.round(h / 24)} 天前`;
  }

  function renderWeather(data, at, stale) {
    const ids = ["ba", "calafate", "ushuaia", "iguazu"];
    $("#wgrid").innerHTML = ids
      .map((id, i) => {
        const cur = data && data[i];
        const name = CITY_GEO[id].name;
        const latin = CITY_GEO[id].latin || "";
        if (!cur || !cur.current) {
          return `<div class="wcard">
            <span class="wcard__top"><span class="wcard__city">${esc(name)}</span></span>
            <span class="wcard__sub"><span class="wcard__latin">${esc(latin)}</span></span>
            <span class="wcard__mid"><span class="wcard__temp" style="color:var(--ink-3)">—</span></span>
            <span class="wcard__cond">还没有数据</span>
            <span class="wcard__track"></span>
            <span class="wcard__range"><span>—</span><span>—</span></span>
          </div>`;
        }
        const t = Math.round(cur.current.temperature_2m);
        const hi = Math.round(cur.daily.temperature_2m_max[0]);
        const lo = Math.round(cur.daily.temperature_2m_min[0]);
        const ic = wIcon(cur.current.weather_code);
        const left = barPct(lo);
        const width = Math.max(7, barPct(hi) - left);
        return `<a class="wcard" href="${weatherHref()}" data-wcity="${id}" rel="noopener">
          <span class="wcard__top">
            <span class="wcard__city">${esc(name)}</span>
          </span>
          <span class="wcard__sub">
            <span class="wcard__latin">${esc(latin)}</span>
            <span class="wcard__state">${stale ? "缓存" : "实时"}</span>
          </span>
          <span class="wcard__mid">
            <span class="wcard__temp">${t}<i>°</i></span>
            <svg class="wcard__ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"
                 aria-hidden="true">${WICON[ic]}</svg>
          </span>
          <span class="wcard__cond">${esc(WMO[cur.current.weather_code] || "—")}</span>
          <span class="wcard__track"><i style="left:${left.toFixed(1)}%;width:${width.toFixed(1)}%"></i></span>
          <span class="wcard__range"><span>${lo}°</span><span>${hi}°</span></span>
        </a>`;
      })
      .join("");

    $("#wfootState").textContent = at
      ? `Open-Meteo · ${timeAgo(at)}${stale ? " · 断网时显示上次缓存" : ""}`
      : "Open-Meteo";
  }

  async function fetchWeather() {
    const ids = ["ba", "calafate", "ushuaia", "iguazu"];
    const lat = ids.map((i) => CITY_GEO[i].lat).join(",");
    const lon = ids.map((i) => CITY_GEO[i].lon).join(",");
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,weather_code,apparent_temperature,wind_speed_10m` +
      `&daily=temperature_2m_max,temperature_2m_min&timezone=America%2FArgentina%2FBuenos_Aires&forecast_days=1`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    clearTimeout(timer);
    if (!res.ok) throw new Error("weather " + res.status);
    const json = await res.json();
    return Array.isArray(json) ? json : [json];
  }

  async function loadWeather(force) {
    const cached = store.get(K.weather, null);
    if (cached && cached.data) renderWeather(cached.data, cached.at, true);
    try {
      const data = await fetchWeather();
      store.set(K.weather, { at: Date.now(), data });
      renderWeather(data, Date.now(), false);
    } catch (e) {
      if (!cached) {
        renderWeather(null, null, true);
        $("#wfootState").textContent = "没有网络，也没有缓存";
      }
    }
  }

  function weatherHref() {
    return IS_IOS ? "weather://" : "https://weather.apple.com/";
  }

  /* ============================================================
     每日行程
     ============================================================ */
  function renderDayRail(sel) {
    $("#dayRail").innerHTML = DAYS.map(
      (d) => `<button type="button" data-day="${d.d}" aria-pressed="${d.d === sel}">
        <span class="dd">D${d.d}</span><span class="dv">${esc(d.date)}</span>
      </button>`
    ).join("");
  }

  const MAPS = {
    dir: (q) => "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(q),
    search: (q) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q),
    route: (qs) => {
      if (qs.length < 2) return MAPS.dir(qs[0]);
      const origin = encodeURIComponent(qs[0]);
      const dest = encodeURIComponent(qs[qs.length - 1]);
      const mid = qs.slice(1, -1).slice(0, 9).map(encodeURIComponent).join("|");
      return (
        `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}` +
        (mid ? `&waypoints=${mid}` : "")
      );
    },
  };

  function findSpotInDays(id) {
    for (const d of DAYS) {
      for (const b of d.blocks) {
        if ((b.s || []).includes(id)) return { d: d.d, t: b.t, h: b.h };
      }
    }
    return null;
  }

  function spotRow(id) {
    const sp = SPOTS[id];
    if (!sp) return "";
    return `<li>
      <button class="spot" type="button" data-spot="${id}">
        <span class="spot__txt">
          <span class="spot__n">${esc(sp.n)}</span>
          <span class="spot__l">${esc(sp.l)}</span>
        </span>
      </button>
      <a class="spot__nav" href="${MAPS.dir(sp.q)}" target="_blank" rel="noopener"
         aria-label="在地图中导航到${esc(sp.n)}">
        <svg viewBox="0 0 12 14" aria-hidden="true" width="9" height="11">
          <path d="M6 1.2c2 0 3.6 1.6 3.6 3.6C9.6 7.6 6 12.8 6 12.8S2.4 7.6 2.4 4.8C2.4 2.8 4 1.2 6 1.2Z"
                fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
          <circle cx="6" cy="4.8" r="1.15" fill="currentColor"/>
        </svg>
        <span>导航</span>
      </a>
      <span class="spot__i" aria-hidden="true">›</span>
    </li>`;
  }

  function lodgeHtml(day) {
    const L = LODGE[day.lodge];
    if (!L) return "";
    if (L.plane) {
      return `<div class="lodge">
        <span class="lodge__k">住宿</span>
        <p class="lodge__v"><b class="lodge__name">飞机上</b></p>
      </div>`;
    }
    const addr = L.addr
      ? L.q
        ? ` · <a class="lodge__addr" href="${MAPS.search(L.q)}" target="_blank" rel="noopener">${esc(L.addr)}</a>`
        : ` · <span class="lodge__addr">${esc(L.addr)}</span>`
      : "";
    return `<div class="lodge">
      <span class="lodge__k">住宿</span>
      <p class="lodge__v">${esc(L.city)} · <b class="lodge__name">${esc(L.name)}</b>${addr}</p>
    </div>`;
  }

  function blockHtml(b, i, dayId) {
    const isTime = /^\d{1,2}:\d{2}$/.test(b.t);
    const spots = (b.s || []).filter((id) => SPOTS[id]);
    return `<div class="dayblk">
      <div class="dayblk__t${isTime ? "" : " w"}">${esc(b.t)}</div>
      <div class="dayblk__b">
        <div class="dayblk__h">${esc(b.h)}</div>
        ${b.x ? `<p class="dayblk__x">${esc(b.x)}</p>` : ""}
        ${
          b.sheet
            ? `<button class="dayblk__more" type="button" data-info="${dayId}:${i}">
                 <span>${esc(b.sheet.cta || "查看行程安排")}</span>
                 <span aria-hidden="true">›</span>
               </button>`
            : ""
        }
        ${
          b.a
            ? `<a class="dayblk__link" href="${esc(b.a.u)}" target="_blank" rel="noopener">${esc(b.a.t)} ↗</a>`
            : ""
        }
        ${spots.length ? `<ul class="spotlist">${spots.map(spotRow).join("")}</ul>` : ""}
      </div>
    </div>`;
  }

  function renderDay(d) {
    const day = DAYS.find((x) => x.d === d) || DAYS[0];
    const spots = day.blocks.flatMap((b) => (b.s || []).filter((id) => SPOTS[id]));
    /* 徒步或坐船才能到的点不参与驾车路线；跨城的两三个点连成路线也没有意义 */
    const drive = spots.filter((id) => !SPOTS[id].nr);
    const sameCity = new Set(drive.map((id) => SPOTS[id].c)).size === 1;

    $("#dayPanel").innerHTML = `
      <div class="daypanel__head">
        <span class="dd" style="font-family:var(--num);color:var(--ink-3);font-size:12px;letter-spacing:.08em">DAY ${day.d} · ${esc(day.date)} ${esc(day.wd)}</span>
        <span class="daypanel__city">${esc(day.city)}</span>
        <h3>${esc(day.title)}</h3>
      </div>
      <div class="dayblocks">${day.blocks.map((b, i) => blockHtml(b, i, day.d)).join("")}</div>
      ${
        drive.length > 1 && sameCity
          ? `<a class="dayroute" href="${MAPS.route(drive.map((id) => SPOTS[id].q))}"
                target="_blank" rel="noopener">
              <span>查看当天完整路线 · ${drive.length} 个地点</span>
              <span aria-hidden="true">↗</span>
            </a>`
          : ""
      }
      ${lodgeHtml(day)}
      ${day.note ? `<div class="dnote">${esc(day.note)}</div>` : ""}`;
    store.set(K.day, day.d);
    renderDayRail(day.d);
  }

  function openInfo(dayId, idx) {
    const day = DAYS.find((x) => x.d === dayId);
    const b = day && day.blocks[idx];
    if (!b || !b.sheet) return;
    const s = b.sheet;
    const steps = (s.steps || [])
      .map(
        ([t, h, x]) => `<li>
          <span class="tline__t">${esc(t)}</span>
          <span class="tline__b"><b>${esc(h)}</b>${x ? `<span>${esc(x)}</span>` : ""}</span>
        </li>`
      )
      .join("");
    $("#infoSheetTitle").textContent = s.title || b.h;
    $("#infoSheetBody").innerHTML = `
      ${s.img ? `<figure class="sheetfig"><img src="${s.img}" alt="${esc(s.imgAlt || "")}" decoding="async">${s.imgCap ? `<figcaption>${esc(s.imgCap)}</figcaption>` : ""}</figure>` : ""}
      ${s.meta ? `<div class="infometa">${esc(s.meta)}</div>` : ""}
      ${steps ? `<ol class="tline">${steps}</ol>` : ""}
      ${
        (s.paras || []).length
          ? `<div class="csec">${s.paras.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`
          : ""
      }
      ${s.note ? `<div class="csec csec--note"><h3>提示</h3><p>${esc(s.note)}</p></div>` : ""}
      ${
        s.link
          ? `<div class="spotact"><a class="btn spotact__alt" href="${esc(s.link.u)}" target="_blank" rel="noopener">${esc(s.link.t)} ↗</a></div>`
          : ""
      }`;
    $("#infoSheetBody").scrollTop = 0;
    openSheet($("#infoSheet"));
  }

  function openSpot(id) {
    const sp = SPOTS[id];
    if (!sp) return;
    const where = findSpotInDays(id);
    const meta = [sp.c, where ? `Day ${where.d} · ${where.t}` : ""].filter(Boolean);
    $("#spotSheetTitle").textContent = sp.n;
    $("#spotSheetBody").innerHTML = `
      ${sp.img ? `<figure class="sheetfig"><img src="${sp.img}" alt="${esc(sp.imgAlt || "")}" decoding="async">${sp.imgCap ? `<figcaption>${esc(sp.imgCap)}</figcaption>` : ""}</figure>` : ""}
      <div class="spothead">
        <div class="spothead__latin">${esc(sp.l)}</div>
        <div class="spothead__meta">${esc(meta.join(" · "))}</div>
      </div>
      <div class="csec">
        ${sp.t
          .split(/\n{2,}/)
          .map((x) => `<p>${esc(x.trim())}</p>`)
          .join("")}
      </div>
      <div class="spotact">
        <a class="btn btn--solid" href="${MAPS.dir(sp.q)}" target="_blank" rel="noopener">在地图中导航</a>
        ${
          sp.more
            ? `<a class="btn spotact__alt" href="${esc(sp.more.u)}" target="_blank" rel="noopener">${esc(sp.more.t)} ↗</a>`
            : ""
        }
      </div>`;
    $("#spotSheetBody").scrollTop = 0;
    openSheet($("#spotSheet"));
  }

  function initDays() {
    renderDayRail(0);
    $("#dayRail").addEventListener("click", (e) => {
      const b = e.target.closest("[data-day]");
      if (b) renderDay(Number(b.dataset.day));
    });
    $("#dayPanel").addEventListener("click", (e) => {
      const info = e.target.closest("[data-info]");
      if (info) {
        const [d, i] = info.dataset.info.split(":");
        openInfo(Number(d), Number(i));
        return;
      }
      const b = e.target.closest("[data-spot]");
      if (b) openSpot(b.dataset.spot);
    });
    const saved = store.get(K.day, null);
    const tripStart = new Date("2027-01-29T00:00:00+08:00");
    const savedDay = saved === null ? 0 : saved;
    renderDay(typeof savedDay === "number" ? savedDay : 0);
    if (TODAY < tripStart) renderDay(0);
  }

  /* ============================================================
     美食清单
     ============================================================ */
  function parsePlace(url) {
    try {
      const u = new URL(url);
      const m = u.pathname.match(/\/place\/([^/@]+)/);
      if (m) return decodeURIComponent(m[1]).replace(/\+/g, " ").trim();
      const q = u.searchParams.get("q");
      if (q) return q.split(",")[0].trim();
      return "";
    } catch (e) {
      return "";
    }
  }

  function renderFoods() {
    const list = store.get(K.foods, []);
    const el = $("#foodList");
    if (!list.length) {
      el.innerHTML = `<li class="empty">还没有收藏。在地图里找到店，复制链接粘到上面就行。</li>`;
      return;
    }
    el.innerHTML = list
      .map(
        (f) => `<li class="food">
        <a href="${esc(f.url)}" target="_blank" rel="noopener">
          <div class="fn">${esc(f.name)}</div>
          <div class="fc"><span class="pin">⌖</span>在地图中打开</div>
        </a>
        <button class="iconbtn" type="button" data-rename="${f.id}" aria-label="重命名">✎</button>
        <button class="iconbtn" type="button" data-delfood="${f.id}" aria-label="删除">✕</button>
      </li>`
      )
      .join("");
  }

  function initFoods() {
    renderFoods();
    $("#foodForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = $("#foodInput").value.trim();
      if (!v) return;
      if (!/^https?:\/\//i.test(v)) return toast("要粘贴完整的链接");
      const name = parsePlace(v) || "未命名地点";
      const list = store.get(K.foods, []);
      list.unshift({ id: uid(), name, url: v });
      store.set(K.foods, list);
      $("#foodInput").value = "";
      renderFoods();
      toast(name === "未命名地点" ? "存好了，点 ✎ 改个名字" : `存好了：${name}`);
    });

    $("#foodList").addEventListener("click", (e) => {
      const del = e.target.closest("[data-delfood]");
      if (del) {
        store.set(K.foods, store.get(K.foods, []).filter((f) => f.id !== del.dataset.delfood));
        renderFoods();
        return;
      }
      const ren = e.target.closest("[data-rename]");
      if (ren) {
        const list = store.get(K.foods, []);
        const item = list.find((f) => f.id === ren.dataset.rename);
        const v = prompt("改个名字", item.name);
        if (v && v.trim()) {
          item.name = v.trim();
          store.set(K.foods, list);
          renderFoods();
        }
      }
    });
  }

  /* ============================================================
     待办
     ============================================================ */
  function renderTodos() {
    const list = store.get(K.todos, []);
    const el = $("#todoList");
    if (!list.length) {
      el.innerHTML = `<li class="empty">清单是空的。想到什么就加一条，只会存在这台手机上。</li>`;
      return;
    }
    el.innerHTML = list
      .map(
        (t) => `<li class="check">
        <input type="checkbox" id="t_${t.id}" data-tog="${t.id}" ${t.done ? "checked" : ""}>
        <label for="t_${t.id}">${esc(t.text)}</label>
        <button class="iconbtn" type="button" data-deltodo="${t.id}" aria-label="删除">✕</button>
      </li>`
      )
      .join("");
  }

  function initTodos() {
    renderTodos();
    $("#todoForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = $("#todoInput").value.trim();
      if (!v) return;
      const list = store.get(K.todos, []);
      list.push({ id: uid(), text: v, done: false });
      store.set(K.todos, list);
      $("#todoInput").value = "";
      renderTodos();
    });
    $("#todoList").addEventListener("click", (e) => {
      const del = e.target.closest("[data-deltodo]");
      if (del) {
        store.set(K.todos, store.get(K.todos, []).filter((t) => t.id !== del.dataset.deltodo));
        renderTodos();
      }
    });
    $("#todoList").addEventListener("change", (e) => {
      const tog = e.target.closest("[data-tog]");
      if (!tog) return;
      const list = store.get(K.todos, []);
      const item = list.find((t) => t.id === tog.dataset.tog);
      if (item) { item.done = tog.checked; store.set(K.todos, list); }
    });
  }

  /* ============================================================
     贴士
     ============================================================ */
  function tipsSeed() {
    return DEFAULT_TIPS.map(([h, p, ic, a]) => ({ id: uid(), h, p, ic, fixed: true, ...(a || {}) }));
  }

  /* 老设备上已经存过一份贴士，这里做一次幂等修正：删掉「小费」一条、
     把「伊瓜苏会湿」改为「伊瓜苏防水」、同步机场那条的日期 */
  function migrateTips(list) {
    const out = list
      .filter((t) => t.h !== "小费给 10%")
      .map((t) => {
        if (t.h === "伊瓜苏会湿") t.h = "伊瓜苏防水";
        if (t.h === "别走错机场" && /2\/8 早班机从 EZE 出发/.test(t.p))
          t.p = "国际在 EZE，境内多在 AEP，两边相距约 1 小时。2/8 去程与 2/9 回程都在 EZE，去程 04:00 前动身。";
        /* 门票那条补上真实票价与官方购票链接 */
        if (t.h === "公园门票另买" && !t.u) {
          t.p = "冰川（含 El Chaltén）一日票 ARS 50,000、火地岛 40,000、伊瓜苏 60,000，都是外国游客价（2026 年）。官网可提前买，入口扫码验票，护照随身带。";
          t.u = "https://ventaweb.apn.gob.ar/reserva";
          t.t = "ventaweb.apn.gob.ar · 国家公园购票";
        }
        return t;
      });

    /* 更早存的清单里根本没有「公园门票」这条，补一条在「冰川装备」后面 */
    if (!out.some((t) => t.h === "公园门票另买")) {
      const seed = DEFAULT_TIPS.find(([h]) => h === "公园门票另买");
      if (seed) {
        const [h, p, ic, a] = seed;
        const at = out.findIndex((t) => t.h === "冰川装备");
        out.splice(at >= 0 ? at + 1 : out.length, 0, {
          id: uid(),
          h,
          p,
          ic,
          fixed: true,
          ...(a || {}),
        });
      }
    }
    return out;
  }

  function renderTips() {
    const list = migrateTips(store.get(K.tips, null) || tipsSeed());
    store.set(K.tips, list);
    $("#tipList").innerHTML = list
      .map(
        (t) => `<div class="tip">
        <div class="tip__b">
          <div class="tip__h">${esc(t.h)}</div>
          <div class="tip__p">${esc(t.p)}</div>
          ${
            t.u
              ? `<a class="tip__a" href="${esc(t.u)}" target="_blank" rel="noopener">${esc(t.t || t.u)} ↗</a>`
              : ""
          }
        </div>
        <button class="iconbtn" type="button" data-deltip="${t.id}" aria-label="删除">✕</button>
      </div>`
      )
      .join("");
  }

  function initTips() {
    renderTips();
    $("#tipForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = $("#tipInput").value.trim();
      if (!v) return;
      const list = store.get(K.tips, null) || tipsSeed();
      const [h, ...rest] = v.split(/[：:]/);
      list.push(
        rest.length
          ? { id: uid(), h: h.trim(), p: rest.join("：").trim(), ic: "◆" }
          : { id: uid(), h: "补充", p: v, ic: "◆" }
      );
      store.set(K.tips, list);
      $("#tipInput").value = "";
      renderTips();
      toast("加上了");
    });
    $("#tipList").addEventListener("click", (e) => {
      const del = e.target.closest("[data-deltip]");
      if (del) {
        store.set(K.tips, store.get(K.tips, []).filter((t) => t.id !== del.dataset.deltip));
        renderTips();
      }
    });
  }

  /* ============================================================
     旅行小会计
     ============================================================ */
  const CUR_NAME = { ARS: "比索", USD: "美元", CNY: "人民币" };
  const CUR_UNIT = { ARS: "ARS", USD: "USD", CNY: "CNY" };

  function blankLedger() {
    return { expenses: [], exchanges: [], counts: {}, rates: null, ratesAt: 0 };
  }
  function getLedger() {
    const l = store.get(K.ledger, null);
    return l && l.expenses ? l : blankLedger();
  }
  function saveLedger(l) {
    if (!store.set(K.ledger, l)) toast("存不下了，先导出备份");
  }

  /* 市场汇率：1 单位外币 = 多少人民币 */
  function marketRate(cur) {
    if (cur === "CNY") return 1;
    const l = getLedger();
    if (l.rates && l.rates[cur]) return l.rates[cur];
    return cur === "USD" ? 7.1 : 0.0049;
  }

  function refreshRates() {
    const l = getLedger();
    const done = (rates) => {
      l.rates = rates;
      l.ratesAt = Date.now();
      saveLedger(l);
    };
    fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/cny.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => {
        const cny = j.cny || {};
        if (!cny.ars || !cny.usd) throw new Error("bad");
        done({ ARS: 1 / cny.ars, USD: 1 / cny.usd });
      })
      .catch(() =>
        fetch("https://open.er-api.com/v6/latest/CNY", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : Promise.reject()))
          .then((j) => {
            const r = j.rates || {};
            if (!r.ARS || !r.USD) throw new Error("bad");
            done({ ARS: 1 / r.ARS, USD: 1 / r.USD });
          })
          .catch(() => {})
      )
      .finally(() => {
        if ($("#expSheet").dataset.open === "true") updateRateDefault();
        renderLedger();
      });
  }

  /* 现金池：按换汇链推算每个币种的加权成本 */
  function computePools(l) {
    const pools = {
      CNY: { q: 0, c: 1 },
      USD: { q: 0, c: null },
      ARS: { q: 0, c: null },
    };
    const exs = [...(l.exchanges || [])].sort((a, b) =>
      (a.date + String(a.ts)).localeCompare(b.date + String(b.ts))
    );
    for (const e of exs) {
      const from = pools[e.from], to = pools[e.to];
      if (!from || !to) continue;
      const unitCost = from.c ?? marketRate(e.from);
      const cost = e.give * unitCost + (e.fee || 0);
      from.q -= e.give;
      const prevQ = to.q;
      const prevVal = prevQ > 0 && to.c ? prevQ * to.c : 0;
      to.q = prevQ + e.get;
      to.c = to.q > 0 ? (prevVal + cost) / to.q : to.c;
    }
    for (const e of l.expenses || []) {
      if (e.acct === "cash" && pools[e.cur]) pools[e.cur].q -= e.amount;
    }
    return pools;
  }

  function expRmb(e) {
    return (Number(e.amount) || 0) * (Number(e.rate) || 0);
  }

  function share(e, who) {
    if (e.bear === "both") return 0.5;
    return e.bear === who ? 1 : 0;
  }

  function totals(l) {
    const out = { all: 0, xh: 0, yx: 0, paidXH: 0, paidYX: 0, byCat: {} };
    for (const e of l.expenses || []) {
      const v = expRmb(e);
      out.all += v;
      out.xh += v * share(e, "XH");
      out.yx += v * share(e, "YX");
      if (e.payer === "XH") out.paidXH += v;
      else out.paidYX += v;
      const c = (out.byCat[e.cat1] = out.byCat[e.cat1] || { xh: 0, yx: 0 });
      c.xh += v * share(e, "XH");
      c.yx += v * share(e, "YX");
    }
    return out;
  }

  function renderLedger() {
    const l = getLedger();
    const t = totals(l);
    const pools = computePools(l);

    /* —— 汇总 —— */
    const diff = t.paidXH - t.xh;
    let settle;
    if (!l.expenses.length) {
      settle = `<div class="settle settle--even">还没有记录。点右下角 ＋ 记第一笔。</div>`;
    } else if (Math.abs(diff) < 0.5) {
      settle = `<div class="settle settle--even">两个人刚好平了，谁也不用给谁。</div>`;
    } else if (diff > 0) {
      settle = `<div class="settle">结算：<b>YX 应付 XH ${fmtMoney(diff)}</b>　（XH 多垫的部分）</div>`;
    } else {
      settle = `<div class="settle">结算：<b>XH 应付 YX ${fmtMoney(-diff)}</b>　（YX 多垫的部分）</div>`;
    }

    $("#moneySummary").innerHTML = `
      <div class="summary__k">两人合计（人民币）</div>
      <div class="summary__v"><i>¥</i>${fmtNum(t.all, 2)}</div>
      <div class="summary__row">
        <div class="summary__cell"><div class="k">XH 承担</div><div class="v">${fmtNum(t.xh, 2)}</div></div>
        <div class="summary__cell"><div class="k">YX 承担</div><div class="v">${fmtNum(t.yx, 2)}</div></div>
      </div>
      ${settle}`;

    const empty = !l.expenses.length && !(l.exchanges || []).length;
    $("#pocketCard").hidden = empty;
    $("#expListCard").hidden = empty;
    if (empty) {
      $("#chartCard").innerHTML = `
        <div class="cardhead"><h3>先记第一笔</h3><span class="aside">本机保存</span></div>
        <p class="hint" style="margin:10px 0 0">
          记一笔就是一条：谁付的钱、这笔算谁的、现金还是信用卡。<br>
          另外记一笔「换汇」，之后现金花销会自动带出你换钱时的成本汇率，还能核对兜里剩多少。
        </p>`;
      return;
    }

    /* —— 分类柱状图 —— */
    const cats = Object.entries(t.byCat).sort((a, b) => b[1].xh + b[1].yx - (a[1].xh + a[1].yx));
    const max = Math.max(1, ...cats.map(([, v]) => v.xh + v.yx));
    $("#chartCard").innerHTML = `
      <div class="cardhead"><h3>分类统计</h3><span class="aside">按各人承担</span></div>
      ${
        cats.length
          ? `<div class="chart">${cats
              .map(([name, v]) => {
                const total = v.xh + v.yx;
                return `<div class="bar">
                  <div class="bar__top"><span>${esc(name)}</span><span class="bar__val">${fmtNum(total, 2)}</span></div>
                  <div class="bar__track">
                    <i class="bar__seg bar__seg--xh" style="width:${(v.xh / max) * 100}%"></i>
                    <i class="bar__seg bar__seg--yx" style="width:${(v.yx / max) * 100}%"></i>
                  </div>
                </div>`;
              })
              .join("")}
            <div class="legend"><span><i style="background:var(--accent)"></i>XH</span><span><i style="background:#1d4f5e"></i>YX</span></div>
          </div>`
          : `<p class="hint" style="margin:10px 0 0">记了账这里会出现分类柱状图。</p>`
      }`;

    /* —— 现金口袋 —— */
    const curKeys = ["ARS", "USD", "CNY"].filter((c) =>
      (l.exchanges || []).some((e) => e.to === c)
    );
    const pocketHtml = curKeys
      .map((c) => {
        const p = pools[c];
        const spend = (l.expenses || []).filter((e) => e.acct === "cash" && e.cur === c).reduce((a, e) => a + (Number(e.amount) || 0), 0);
        const got = (l.exchanges || []).filter((e) => e.to === c).reduce((a, e) => a + (Number(e.get) || 0), 0);
        const counted = l.counts && l.counts[c] != null ? Number(l.counts[c]) : null;
        const d = counted == null ? null : counted - p.q;
        return `<div class="pocket__row">
          <div>
            <div>${CUR_NAME[c]} <span class="pocket__sub">${CUR_UNIT[c]}</span></div>
            <div class="pocket__sub">换入 ${fmtNum(got)} · 现金花掉 ${fmtNum(spend)}${p.c ? ` · 成本 ¥${p.c < 0.01 ? p.c.toFixed(6) : p.c.toFixed(4)}/单位` : ""}</div>
          </div>
          <div style="text-align:right">
            <div class="pocket__amt">${fmtNum(p.q)}</div>
            <div class="pocket__sub">应剩</div>
          </div>
        </div>
        <div class="pocket__count">
          <input type="number" inputmode="decimal" data-count="${c}" value="${counted == null ? "" : counted}" placeholder="数一数，填实际剩余">
          <span class="unit">${CUR_UNIT[c]}</span>
          ${d == null ? "" : `<span class="diff ${Math.abs(d) < 0.5 ? "diff--ok" : "diff--bad"}">${d > 0 ? "+" : ""}${fmtNum(d, 0)}</span>`}
        </div>`;
      })
      .join("");

    $("#pocketCard").innerHTML = `
      <div class="cardhead"><h3>现金口袋</h3><span class="aside">${l.exchanges && l.exchanges.length ? "按换汇推算" : "还没记换汇"}</span></div>
      ${curKeys.length ? `<div class="pocket">${pocketHtml}</div>` : `<p class="hint" style="margin:10px 0 0">记一笔换汇，这里就会显示手里应剩多少现金，可以随时对账。</p>`}`;

    /* —— 记录列表 —— */
    const rows = [...(l.expenses || [])].sort((a, b) => (b.date + b.ts).localeCompare(a.date + a.ts));
    let lastDate = "";
    const listHtml = rows
      .map((e) => {
        const head = e.date !== lastDate ? `<div class="daybreak">${esc(e.date)} ${esc(wdOf(e.date.slice(5).replace("-", "/")))}</div>` : "";
        lastDate = e.date;
        const bearTxt = e.bear === "both" ? "两人平摊" : `只算 ${e.bear}`;
        return `${head}<div class="exp" data-exp="${e.id}">
          <div class="exp__l">
            <div class="exp__t">${esc(e.cat2 || e.cat1)}${e.note ? " · " + esc(e.note) : ""}</div>
            <div class="exp__m">
              <span class="badge ${e.payer === "XH" ? "badge--xh" : "badge--yx"}">${esc(e.payer)} 付</span>
              <span>${esc(bearTxt)}</span>
              <span class="badge ${e.acct === "cash" ? "badge--cash" : ""}">${e.acct === "cash" ? "现金" : "信用卡"}</span>
            </div>
          </div>
          <div class="exp__amt">
            ${fmtNum(expRmb(e), 2)}
            ${e.cur !== "CNY" ? `<div class="exp__orig">${fmtNum(e.amount)} ${CUR_UNIT[e.cur]}</div>` : ""}
          </div>
        </div>`;
      })
      .join("");

    $("#expListCard").innerHTML = `
      <div class="cardhead"><h3>费用记录</h3><span class="aside">${rows.length ? rows.length + " 笔" : ""}</span></div>
      ${rows.length ? listHtml : `<p class="hint" style="margin:10px 0 0">还没有记录。</p>`}`;
  }

  /* —— 记一笔表单 —— */
  const expState = {
    id: null, date: "", cat1: "餐饮", cat2: "", cur: "ARS",
    rate: "", rateTouched: false, payer: "", bear: "", acct: "cash", note: "",
  };

  function setSeg(sel, attr, val) {
    $$("button", $(sel)).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset[attr] === val)));
  }

  function renderCatChips() {
    $("#catChips").innerHTML = CATS.map(
      (c) => `<button class="chip" type="button" data-cat="${esc(c.id)}" aria-pressed="${expState.cat1 === c.id}">${esc(c.id)}</button>`
    ).join("");
    const cat = CATS.find((c) => c.id === expState.cat1);
    const subs = cat ? cat.subs : [];
    $("#subField").hidden = subs.length === 0;
    $("#subChips").innerHTML = subs
      .map((s) => `<button class="chip" type="button" data-sub="${esc(s)}" aria-pressed="${expState.cat2 === s}">${esc(s)}</button>`)
      .join("");
    if (subs.length && !subs.includes(expState.cat2)) expState.cat2 = subs[0];
    $$("#subChips .chip").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sub === expState.cat2)));
  }

  function updateRateDefault() {
    const field = $("#rateField");
    if (expState.cur === "CNY") {
      field.hidden = true;
      expState.rate = 1;
      return;
    }
    field.hidden = false;
    if (expState.rateTouched) return;
    const pools = computePools(getLedger());
    let suggested, why;
    if (expState.acct === "cash" && pools[expState.cur] && pools[expState.cur].c) {
      suggested = pools[expState.cur].c;
      why = "按你换汇时的成本汇率";
    } else {
      suggested = marketRate(expState.cur);
      why = expState.acct === "cash" ? "没有换汇记录，用市场汇率" : "当日市场汇率";
    }
    const digits = suggested < 0.01 ? 6 : 4;
    expState.rate = Number(suggested.toFixed(digits));
    $("#expRate").value = expState.rate;
    $("#rateHint").textContent = `1 ${CUR_UNIT[expState.cur]} = ¥${expState.rate} · ${why}，可手动改`;
  }

  function openExpense(editId) {
    const l = getLedger();
    if (editId) {
      const e = l.expenses.find((x) => x.id === editId);
      if (!e) return;
      Object.assign(expState, {
        id: e.id, date: e.date, cat1: e.cat1, cat2: e.cat2, cur: e.cur,
        rate: e.rate, rateTouched: true, payer: e.payer, bear: e.bear, acct: e.acct, note: e.note || "",
      });
      $("#expSheetTitle").textContent = "改一笔";
    } else {
      const lastWho = store.get(K.who, "XH");
      Object.assign(expState, {
        id: null,
        date: isoDate(TODAY),
        cat1: "餐饮",
        cat2: "正餐",
        cur: "ARS",
        rate: "",
        rateTouched: false,
        payer: lastWho,
        bear: lastWho,
        acct: "cash",
        note: "",
      });
      $("#expSheetTitle").textContent = "记一笔";
    }

    $("#expDate").value = expState.date;
    $("#expAmount").value = "";
    $("#expRate").value = "";
    $("#expNote").value = expState.note;
    renderCatChips();
    setSeg("#curSeg", "cur", expState.cur);
    setSeg("#payerSeg", "payer", expState.payer);
    setSeg("#bearSeg", "bear", expState.bear);
    setSeg("#acctSeg", "acct", expState.acct);
    updateRateDefault();
    if (editId) {
      const e = l.expenses.find((x) => x.id === editId);
      $("#expAmount").value = e.amount;
      $("#expRate").value = e.rate;
    }
    openSheet($("#expSheet"));
  }

  function initExpenseForm() {
    $("#expSheet").addEventListener("click", (e) => {
      const cat = e.target.closest("[data-cat]");
      if (cat) { expState.cat1 = cat.dataset.cat; expState.cat2 = ""; renderCatChips(); return; }
      const sub = e.target.closest("[data-sub]");
      if (sub) { expState.cat2 = sub.dataset.sub; renderCatChips(); return; }
      const cur = e.target.closest("[data-cur]");
      if (cur) { expState.cur = cur.dataset.cur; expState.rateTouched = false; setSeg("#curSeg", "cur", expState.cur); updateRateDefault(); return; }
      const payer = e.target.closest("[data-payer]");
      if (payer) {
        const prev = expState.payer;
        expState.payer = payer.dataset.payer;
        if (expState.bear === prev || !expState.bear) expState.bear = expState.payer;
        setSeg("#payerSeg", "payer", expState.payer);
        setSeg("#bearSeg", "bear", expState.bear);
        return;
      }
      const bear = e.target.closest("[data-bear]");
      if (bear) { expState.bear = bear.dataset.bear; setSeg("#bearSeg", "bear", expState.bear); return; }
      const acct = e.target.closest("[data-acct]");
      if (acct) { expState.acct = acct.dataset.acct; expState.rateTouched = false; setSeg("#acctSeg", "acct", expState.acct); updateRateDefault(); }
    });

    $("#expRate").addEventListener("input", (e) => {
      expState.rateTouched = true;
      expState.rate = Number(e.target.value);
    });

    $("#expCancel").addEventListener("click", () => closeSheet($("#expSheet")));

    $("#expSave").addEventListener("click", () => {
      const amount = Number($("#expAmount").value);
      const date = $("#expDate").value;
      if (!date) return toast("选个日期");
      if (!(amount > 0)) return toast("金额要大于 0");
      if (!expState.payer) return toast("选一下谁付的钱");
      const rate = expState.cur === "CNY" ? 1 : Number($("#expRate").value || expState.rate);
      if (!(rate > 0)) return toast("汇率要大于 0");

      const l = getLedger();
      const data = {
        date,
        cat1: expState.cat1,
        cat2: expState.cat2 || expState.cat1,
        amount,
        cur: expState.cur,
        rate,
        payer: expState.payer,
        bear: expState.bear || expState.payer,
        acct: expState.acct,
        note: $("#expNote").value.trim(),
      };

      if (expState.id) {
        const i = l.expenses.findIndex((x) => x.id === expState.id);
        l.expenses[i] = { ...l.expenses[i], ...data };
      } else {
        l.expenses.push({ id: uid(), ts: Date.now(), ...data });
      }
      saveLedger(l);
      store.set(K.who, expState.payer);
      closeSheet($("#expSheet"));
      renderLedger();
      toast(expState.id ? "改好了" : "记上了");
    });

    $("#expListCard").addEventListener("click", (e) => {
      const row = e.target.closest("[data-exp]");
      if (row) openExpense(row.dataset.exp);
    });

    /* 长按删除 */
    let pressTimer;
    $("#expListCard").addEventListener("pointerdown", (e) => {
      const row = e.target.closest("[data-exp]");
      if (!row) return;
      pressTimer = setTimeout(() => {
        if (confirm("删掉这一笔？")) {
          const l = getLedger();
          l.expenses = l.expenses.filter((x) => x.id !== row.dataset.exp);
          saveLedger(l);
          renderLedger();
          toast("删掉了");
        }
      }, 650);
    });
    ["pointerup", "pointercancel", "pointermove"].forEach((ev) =>
      $("#expListCard").addEventListener(ev, () => clearTimeout(pressTimer))
    );
  }

  /* —— 换汇 —— */
  const fxState = { from: "CNY", to: "ARS" };

  function renderFxHint() {
    const give = Number($("#fxGive").value);
    const get = Number($("#fxGet").value);
    if (give > 0 && get > 0) {
      const implied = give / get;
      $("#fxRateHint").textContent = `1 ${CUR_UNIT[fxState.to]} ≈ ${implied.toFixed(4)} ${CUR_UNIT[fxState.from]}　（隐含汇率）`;
    } else {
      $("#fxRateHint").textContent = "填完两个金额，这里会算出隐含汇率。";
    }
  }

  function openFx() {
    fxState.from = "CNY";
    fxState.to = "ARS";
    $("#fxDate").value = isoDate(TODAY);
    $("#fxGive").value = "";
    $("#fxGet").value = "";
    $("#fxFee").value = "";
    $("#fxNote").value = "";
    $$("#fxFromSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.c === "CNY")));
    $$("#fxToSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.c === "ARS")));
    renderFxHint();
    openSheet($("#fxSheet"));
  }

  function initFxForm() {
    $("#btnExchange").addEventListener("click", openFx);
    $("#fxCancel").addEventListener("click", () => closeSheet($("#fxSheet")));

    $("#fxSheet").addEventListener("click", (e) => {
      const b = e.target.closest("[data-c]");
      if (!b) return;
      if (b.closest("#fxFromSeg")) {
        fxState.from = b.dataset.c;
        if (fxState.to === fxState.from) fxState.to = fxState.from === "ARS" ? "USD" : "ARS";
      } else {
        fxState.to = b.dataset.c;
        if (fxState.to === fxState.from) fxState.from = fxState.to === "ARS" ? "USD" : "ARS";
      }
      $$("#fxFromSeg button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.c === fxState.from)));
      $$("#fxToSeg button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.c === fxState.to)));
      renderFxHint();
    });

    $("#fxGive").addEventListener("input", renderFxHint);
    $("#fxGet").addEventListener("input", renderFxHint);

    $("#fxSave").addEventListener("click", () => {
      const give = Number($("#fxGive").value);
      const get = Number($("#fxGet").value);
      const date = $("#fxDate").value;
      if (!date) return toast("选个日期");
      if (!(give > 0) || !(get > 0)) return toast("两个金额都要填");
      if (fxState.from === fxState.to) return toast("换出换入不能是同一个币种");
      const l = getLedger();
      l.exchanges.push({
        id: uid(), ts: Date.now(), date,
        from: fxState.from, to: fxState.to,
        give, get,
        fee: Number($("#fxFee").value) || 0,
        note: $("#fxNote").value.trim(),
      });
      saveLedger(l);
      closeSheet($("#fxSheet"));
      renderLedger();
      toast("换汇记上了");
    });

    $("#pocketCard").addEventListener("change", (e) => {
      const inp = e.target.closest("[data-count]");
      if (!inp) return;
      const l = getLedger();
      l.counts = l.counts || {};
      const v = inp.value === "" ? null : Number(inp.value);
      if (v == null) delete l.counts[inp.dataset.count];
      else l.counts[inp.dataset.count] = v;
      saveLedger(l);
      renderLedger();
    });
  }

  /* —— 导入导出 —— */
  function initBackup() {
    $("#btnExport").addEventListener("click", () => {
      const payload = {
        v: 1,
        exportedAt: new Date().toISOString(),
        ledger: getLedger(),
        todos: store.get(K.todos, []),
        foods: store.get(K.foods, []),
        tips: store.get(K.tips, []),
      };
      const blob = new Blob([JSON.stringify(payload, null, 1)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `argentina-2027-${isoDate(new Date())}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast("导出好了");
    });

    $("#btnImport").addEventListener("click", () => $("#importFile").click());
    $("#importFile").addEventListener("change", (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const j = JSON.parse(r.result);
          if (!j.ledger && !j.todos) throw new Error("bad");
          if (!confirm("导入会覆盖这台手机上的账本和清单，确定？")) return;
          if (j.ledger) store.set(K.ledger, j.ledger);
          if (j.todos) store.set(K.todos, j.todos);
          if (j.foods) store.set(K.foods, j.foods);
          if (j.tips) store.set(K.tips, j.tips);
          renderLedger(); renderTodos(); renderFoods(); renderTips();
          toast("导入完成");
        } catch (err) {
          toast("这个文件读不出来");
        }
      };
      r.readAsText(f);
      e.target.value = "";
    });
  }

  /* ============================================================
     初始化
     ============================================================ */
  function initScrollUi() {
    const fab = $("#fab");
    const tabbar = $("#tabbar");
    const hero = $(".hero");
    const show = (on) => {
      fab.dataset.show = String(on);
      if (tabbar) tabbar.dataset.show = String(on);
    };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        ([en]) => show(!en.isIntersecting),
        { rootMargin: "-70% 0px 0px 0px" }
      ).observe(hero);
    } else {
      show(true);
    }
    fab.addEventListener("click", () => openExpense(null));
  }

  /* ============================================================
     封面：整屏只留大图与倒计时，点「开启行程」进入正文
     ============================================================ */
  function initCover() {
    const root = document.documentElement;
    const btn = $("#enterBtn");
    if (!btn) return;

    const enter = (toEl) => {
      root.classList.remove("is-cover");
      const t = toEl || document.getElementById("overview");
      if (t) {
        const y = t.getBoundingClientRect().top + window.scrollY - 6;
        const prev = root.style.scrollBehavior;
        root.style.scrollBehavior = "auto";
        window.scrollTo(0, Math.max(0, y));
        root.style.scrollBehavior = prev;
      }
      const main = document.querySelector("main");
      if (main) main.classList.add("is-in");
    };

    btn.addEventListener("click", () => enter(null));

    /* 带锚点直接打开（比如分享到当天行程）时不拦封面 */
    const hash = location.hash.slice(1);
    if (hash) {
      const el = document.getElementById(hash);
      if (el) {
        root.classList.remove("is-cover");
        requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
        return;
      }
    }
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  }

  /* ============================================================
     底部菜单栏：目的地 / 天气 / 美食 / 记账
     ============================================================ */
  const TAB_GOALS = ["cities", "weather", "days", "foods", "ledger"];

  function initTabbar() {
    const bar = $("#tabbar");
    if (!bar) return;
    const btns = Array.from(bar.querySelectorAll("[data-go]"));

    bar.addEventListener("click", (e) => {
      const b = e.target.closest("[data-go]");
      if (!b) return;
      const el = document.getElementById(b.dataset.go);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    const mark = () => {
      const line = Math.round(window.innerHeight * 0.18);
      let on = "";
      for (const id of TAB_GOALS) {
        const el = document.getElementById(id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) { on = id; break; }
      }
      btns.forEach((b) =>
        b.setAttribute("aria-current", b.dataset.go === on ? "true" : "false")
      );
    };

    let raf = 0;
    window.addEventListener(
      "scroll",
      () => {
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; mark(); });
      },
      { passive: true }
    );
    window.addEventListener("resize", mark, { passive: true });
    mark();
  }

  function initCredits() {
    const photos = [
      ["科隆剧院立面", "Fachada_del_Teatro_Colón_en_Buenos_Aires,_Argentina.jpg", "EEJCC", "CC0"],
      ["佩里托莫雷诺冰川", "Perito_Moreno_Glacier_Patagonia_Argentina_Luca_Galuzzi_2005.JPG", "Luca Galuzzi", "CC BY-SA 2.5"],
      ["冰川全景", "Glaciar_Perito_Moreno5_-_Argentina.JPG", "Diego Delso", "CC BY-SA 3.0"],
      ["Les Eclaireurs 灯塔", "Les_Eclaireurs_Lighthouse.jpg", "Ricardo Martins", "CC BY 2.0"],
      ["伊瓜苏魔鬼喉", "Garganta_del_Diablo_or_Devil_Throat_Iguazu_Falls_Argentina_Luca_Galuzzi_2005.JPG", "Luca Galuzzi", "CC BY-SA 2.5"],
    ];
    $("#credits").innerHTML =
      "照片来自 Wikimedia Commons：" +
      photos
        .map(([label, file, who, lic]) => {
          const href = "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(file).replace(/%2C/g, ",");
          return `<a href="${href}" target="_blank" rel="noopener">${esc(label)}</a>（${esc(who)}，${esc(lic)}）`;
        })
        .join(" · ") +
      "<br>天气 Open-Meteo · 汇率 currency-api · 本页不收集任何访问数据";
  }

  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol === "file:") return;

    /* 页面本来就有旧版缓存在跑，新版本接管时自动刷一次，
       否则会出现「新页面 + 旧脚本」的错配（点了没反应那种） */
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController) return; // 第一次安装不算「更新」，不刷新
      /* 正在填表单时不刷新，免得刚记的一笔白填 */
      if (document.querySelector('.sheet[data-open="true"]')) return;
      if (sessionStorage.getItem("arg.sw.reload")) return;
      sessionStorage.setItem("arg.sw.reload", "1");
      location.reload();
    });

    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  function init() {
    window.__ARG_BOOTED = true;
    initCover();
    initHero();
    renderMap();
    renderRouteStrip();
    renderFlights("intl");
    $$(".tabs button").forEach((b) =>
      b.addEventListener("click", () => renderFlights(b.dataset.tab))
    );
    renderCities();
    initDays();
    initFoods();
    initTodos();
    initTips();
    renderLedger();
    initExpenseForm();
    initFxForm();
    initBackup();
    initScrollUi();
    initTabbar();
    initCredits();
    if (!STORAGE_OK) {
      const h = $("#ledgerHint");
      if (h) h.textContent = "这个离线文件里浏览器不允许保存数据：记账请用在线版的地址打开，否则关掉页面就没了。";
    }
    loadWeather();
    refreshRates();
    $("#wRefresh").addEventListener("click", () => loadWeather(true));
    $("#wgrid").addEventListener("click", (e) => {
      const c = e.target.closest("[data-wcity]");
      if (!c || !IS_IOS) return;
      /* weather:// 打不开时（比如天气 App 被删了）退回网页版 */
      setTimeout(() => {
        if (!document.hidden) location.href = "https://weather.apple.com/";
      }, 1300);
    });
    registerSW();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
