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
  function initHero() {
    $("#heroRange").textContent = TRIP.dateRange;
    $("#heroDur").textContent = TRIP.duration;
    renderNext();
    setInterval(renderNext, 60000);
  }

  function renderNext() {
    const all = [
      ...FLIGHTS_INTL.map((f) => ({ ...f, kind: "intl" })),
      ...FLIGHTS_DOM.map((f) => ({ ...f, kind: "dom" })),
    ].sort((a, b) => new Date(a.at) - new Date(b.at));

    const now = Date.now();
    const next = all.find((f) => new Date(f.at).getTime() > now);
    const box = $("#nextCard");
    if (!next) {
      box.hidden = true;
      return;
    }
    const dep = new Date(next.at);
    const diffH = (dep.getTime() - now) / 36e5;
    const A = AIRPORTS[next.from], B = AIRPORTS[next.to];

    $("#nextK").textContent =
      (next.kind === "intl" ? "下一段 · 国际" : "下一段 · 境内") + ` · ${next.date} ${next.dep}`;
    $("#nextV").innerHTML = `<b>${esc(next.fno)}</b> ${esc(A.short || A.name)} → ${esc(B.short || B.name)}`;
    $("#nextT").textContent = diffH < 48 ? `${Math.max(1, Math.round(diffH))}h` : `${Math.round(diffH / 24)}天`;
    box.hidden = false;

    box.onclick = () => {
      const el = $("#transport");
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    };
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
        <div class="fl__time">${time}${plus ? "<sup>+1</sup>" : ""}</div>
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
        <img src="${c.cover}" alt="${esc(c.coverAlt)}" loading="lazy" decoding="async" width="900" height="1200">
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
      .map((s) => {
        if (s.p) return `<div class="csec"><h3>${esc(s.h)}</h3>${s.p.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`;
        return `<div class="csec"><h3>${esc(s.h)}</h3><ul>${s.list.map((li) => `<li>${esc(li)}</li>`).join("")}</ul></div>`;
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
        if (!cur || !cur.current) {
          return `<div class="wcard"><div class="wcard__city"><span>${esc(name)}</span></div>
            <div class="wcard__temp" style="color:var(--ink-3)">—</div>
            <div class="wcard__cond">还没有数据</div>
            <div class="wcard__range">联网后自动补上</div></div>`;
        }
        const t = Math.round(cur.current.temperature_2m);
        const hi = Math.round(cur.daily.temperature_2m_max[0]);
        const lo = Math.round(cur.daily.temperature_2m_min[0]);
        return `<a class="wcard" href="#" data-wcity="${id}">
          <span class="wcard__state">${stale ? "缓存" : "实时"}</span>
          <span class="wcard__city"><span>${esc(name)}</span></span>
          <span class="wcard__temp">${t}<i>°</i></span>
          <span class="wcard__cond">${esc(WMO[cur.current.weather_code] || "—")}</span>
          <span class="wcard__range">${hi}° / ${lo}°</span>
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

  function openAppleWeather() {
    const ua = navigator.userAgent;
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isIOS) {
      const t = Date.now();
      location.href = "weather://";
      setTimeout(() => {
        if (Date.now() - t < 1800 && !document.hidden) {
          window.open("https://weather.apple.com/", "_blank", "noopener");
        }
      }, 1000);
    } else {
      window.open("https://weather.apple.com/", "_blank", "noopener");
    }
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

  function renderDay(d) {
    const day = DAYS.find((x) => x.d === d) || DAYS[0];
    $("#dayPanel").innerHTML = `
      <div class="daypanel__head">
        <span class="dd" style="font-family:var(--num);color:var(--ink-3);font-size:12px;letter-spacing:.08em">DAY ${day.d} · ${esc(day.date)} ${esc(day.wd)}</span>
        <span class="daypanel__city">${esc(day.city)}</span>
        <h3>${esc(day.title)}</h3>
      </div>
      <ul class="ditems">
        ${day.items
          .map(([t, x]) => {
            const isTime = /^\d{1,2}:\d{2}$/.test(t);
            return `<li><span class="t ${isTime ? "" : "t--word"}">${esc(t)}</span><span class="x">${esc(x)}</span></li>`;
          })
          .join("")}
      </ul>
      ${day.stay ? `<div class="dstay">${esc(day.stay)}</div>` : ""}
      ${day.note ? `<div class="dnote">${esc(day.note)}</div>` : ""}`;
    store.set(K.day, day.d);
    renderDayRail(day.d);
  }

  function initDays() {
    renderDayRail(0);
    $("#dayRail").addEventListener("click", (e) => {
      const b = e.target.closest("[data-day]");
      if (b) renderDay(Number(b.dataset.day));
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
    return DEFAULT_TIPS.map(([h, p, ic]) => ({ id: uid(), h, p, ic, fixed: true }));
  }

  function renderTips() {
    const list = store.get(K.tips, null) || tipsSeed();
    store.set(K.tips, list);
    $("#tipList").innerHTML = list
      .map(
        (t) => `<div class="tip">
        <div class="tip__b">
          <div class="tip__h">${esc(t.h)}</div>
          <div class="tip__p">${esc(t.p)}</div>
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
    const hero = $(".hero");
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        ([en]) => (fab.dataset.show = String(!en.isIntersecting)),
        { rootMargin: "-70% 0px 0px 0px" }
      ).observe(hero);
    } else {
      fab.dataset.show = "true";
    }
    fab.addEventListener("click", () => openExpense(null));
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
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  function init() {
    initHero();
    renderMap();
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
      if (c) { e.preventDefault(); openAppleWeather(); }
    });
    registerSW();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
