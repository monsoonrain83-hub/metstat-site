/* MetStat climate-atlas interface copy; data, graphics and input values are not translated. */
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const isEnglish = () => document.documentElement.lang.toLowerCase().startsWith("en");
  const pairs = [
    ["ایستگاه‌ها", "Stations"],
    ["استان", "Province"],
    ["همهٔ استان‌ها", "All provinces"],
    ["نوع", "Type"],
    ["همه", "All"],
    ["سینوپتیک", "Synoptic"],
    ["باران‌سنجی", "Rain gauge"],
    ["اقلیم‌شناسی", "Climatological"],
    ["خودکار", "AWS"],
    ["جست‌وجوی نام", "Search name"],
    ["مثلاً شیراز", "e.g. Shiraz"],
    ["انتخاب همهٔ فهرست", "Select all listed"],
    ["پاک کردن انتخاب", "Clear selection"],
    ["پارامتر و دوره", "Parameter and period"],
    ["پارامتر", "Parameter"],
    ["ماه / فصل / دوره (برای همهٔ نمودارها و نقشه‌ها)", "Month / season / period (for all charts and maps)"],
    ["سالانه", "Annual"],
    ["فصل‌ها", "Seasons"],
    ["ماه‌ها (تک‌ماه)", "Single months"],
    ["بازهٔ دلخواه", "Custom range"],
    ["از ماه … تا ماه … (انتخاب در پایین)", "From month … to month … (choose below)"],
    ["از ماه", "From month"],
    ["تا ماه", "To month"],
    ["از سال", "From year"],
    ["تا سال", "To year"],
    ["نمودار ماهانه", "Monthly chart"],
    ["نمودار سالانه", "Annual chart"],
    ["شاخص‌های اقلیمی", "Climate indices"],
    ["شاخص", "Index"],
    ["نقشه و پهنه‌بندی", "Map and zoning"],
    ["نوع نقشه", "Map type"],
    ["روش درون‌یابی", "Interpolation"],
    ["تفکیک پهنه‌بندی", "Grid resolution"],
    ["رنگ‌بندی (Colorbar)", "Colorbar"],
    ["ترسیم نقشه", "Draw map"],
    ["تحلیل چندشاخصی", "Multi-index analysis"],
    ["آنالوگ (شرط روی شاخص‌ها)", "Analogs (index conditions)"],
    ["آمار تکمیلی ایستگاه", "Further station statistics"],
  ];
  const index = new Map();
  for (const pair of pairs) for (const key of pair) index.set(key, pair);
  const palettes = {
    "": "Atlas default (automatic)",
    radar_mm: "Radar (dBZ) up to 300 mm",
    ms_radar_olive: "MetStat Exclusive",
    wu_accum: "weather.us — accumulated precipitation",
    wm_precip: "weathermodels (WeatherBELL, finer steps)",
    WB: "WeatherBELL (site colorbar)",
    ns_ahpsreg: "NOAA AHPS (regional)",
    ns_cpc: "NOAA CPC Unified (station observations)",
    ns_herbie_p: "NWS (Herbie) precipitation",
    wu_temp: "weather.us — temperature",
    tt_skint: "tropicaltidbits — surface temperature",
    wx_t2m: "WXCharts — 2 m temperature",
    wu_tanom: "weather.us — temperature anomaly",
    tt_tanom: "tropicaltidbits — anomaly",
    tt_cfsm: "tropicaltidbits — monthly CFS",
    wu_rh: "weather.us — humidity",
    wu_pwat: "weather.us — precipitable water",
  };
  const originalPalettes = new WeakMap();
  function write(el, value, attr = null) {
    el.setAttribute("data-noi18n", "");
    if (attr) {
      if (el.getAttribute(attr) !== value) el.setAttribute(attr, value);
    } else if (el.textContent !== value) {
      el.textContent = value;
    }
  }
  function ownText(node, pair, en) {
    const original = node.nodeValue, key = original.trim();
    const next = original.replace(key, pair[en ? 1 : 0]);
    // Only matched interface nodes get a protected span; labels/inputs/handlers stay intact.
    if (node.parentElement?.dataset.atlasLocale === "text") {
      if (next !== original) node.nodeValue = next;
      return;
    }
    const span = document.createElement("span");
    span.dataset.atlasLocale = "text";
    span.setAttribute("data-noi18n", "");
    span.textContent = next;
    node.replaceWith(span);
  }
  function menus(en) {
    for (const id of ["caAside", "caAside2"]) {
      const root = byId(id);
      if (!root) continue;
      // Don't handle station names, numeric inputs, or generated scientific output.
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const changes = [];
      for (let node; (node = walker.nextNode());) {
        const p = node.parentElement, pair = index.get(node.nodeValue.trim());
        if (!pair || !p || p.closest("#caList,#caPalSel,#caOst,#caPar,textarea,[contenteditable],script,style")) continue;
        if (p.closest("option,optgroup")) continue;
        changes.push([node,pair]);
      }
      for (const [node,pair] of changes) ownText(node, pair, en);
      for (const input of root.querySelectorAll("input[placeholder]")) {
        const pair = index.get(input.getAttribute("placeholder"));
        if (pair) write(input, pair[en ? 1 : 0], "placeholder");
      }
    }
    const pal = byId("caPalSel");
    if (pal) for (const option of pal.options) {
      const code = option.value;
      if (!Object.hasOwn(palettes, code)) continue;
      if (!originalPalettes.has(option)) originalPalettes.set(option, option.textContent);
      write(option, en ? palettes[code] : originalPalettes.get(option));
    }
    const provinces = byId("caOst");
    if (!provinces) return;
    const names = new Map();
    for (const item of window.CQC_LAYERS?.ostan || []) {
      const {name,en: english} = item.p || {};
      if (typeof name === "string" && typeof english === "string" && english) names.set(name, english);
    }
    for (const option of provinces.options) {
      // The legacy engine uses the implicit Persian value to filter data. Freeze
      // that value before changing the displayed name, without reassigning selection.
      const key = option.value;
      if (!key) write(option, en ? "All provinces" : "همهٔ استان‌ها");
      else if (names.has(key)) {
        if (!option.hasAttribute("value")) option.value = key;
        write(option, en ? names.get(key) : key);
      }
    }
  }
  const stationLanguages = new WeakMap();
  function refresh() {
    const root = byId("caApp");
    if (!root) return;
    const en = isEnglish(), empty = byId("caEmpty"), toggle = byId("caAsideTgl");
    const h = empty?.querySelector("h3"), copy = empty?.querySelector("div");
    if (h) write(h, en ? "Station climate atlas" : "اطلس اقلیمی ایستگاه‌ها");
    if (copy) write(copy, en
      ? "Choose stations, a parameter and a period from the sidebar. Quality-checked station data is grouped by Solar Hijri month. Results are available as charts and maps."
      : "ایستگاه‌ها، پارامتر و دوره را از ستون کناری انتخاب کنید. دادهٔ ایستگاه‌ها از اکسل‌های آمار هواشناسی یکپارچه، کنترل کیفیت و به ماه شمسی تبدیل شده است؛ خروجی فقط به‌صورت نمودار و نقشه قابل دریافت است.");
    if (toggle) {
      const collapsed = byId("caAside")?.classList.contains("collapsed");
      write(toggle, collapsed ? (en ? "▾ Show settings menus" : "▾ نمایش منوهای تنظیمات")
        : (en ? "▴ Hide settings menus" : "▴ بستن منوهای تنظیمات"));
    }
    menus(en);
    const province = byId("caOst");
    if (province && !root.hidden && stationLanguages.get(province) !== en) {
      stationLanguages.set(province, en);
      // Reuse the existing list renderer; no synthetic change/selection event.
      if (typeof province.onchange === "function") province.onchange();
      if (typeof window.caSync === "function" && byId("caPar")) window.caSync();
    }
  }
  const build = window.caBuildUI;
  if (typeof build === "function") {
    window.caBuildUI = function (...args) {
      const result = build.apply(this, args);
      refresh();
      return result;
    };
  }
  document.addEventListener("langchange", refresh);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh(), {once: true});
  else refresh();
})();
