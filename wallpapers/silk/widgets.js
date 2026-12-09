// Віджети для живих шпалер: курси, крипта, статус Claude, погода, «зараз грає».
// Підключається після основного скрипта шпалер. Налаштування приходять з Wallpaper Engine (ключі w_*).
(() => {
'use strict';

const IN_WE = !!window.wallpaperRegisterAudioListener;
const S = {
  enable: true, side: 'right', scale: 100,
  rates: true, crypto: true, coins: 'BTC,ETH,TON,SOL',
  claude: true, weather: true, city: 'Київ', media: true,
};
new URLSearchParams(location.search).forEach((v, k) => { if (k === 'widgets') S.enable = v !== 'off'; });

// ---------- styles ----------
const css = `
#wg{position:fixed;top:6vh;right:3vw;width:300px;display:flex;flex-direction:column;gap:12px;z-index:5;pointer-events:none;
  font-family:"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;color:#f3f5fa;transform-origin:top right;font-variant-numeric:tabular-nums;will-change:transform;contain:layout paint}
#wg.left{right:auto;left:3vw;transform-origin:top left}
#wg.off{display:none}
.wc{background:linear-gradient(180deg,rgba(14,16,26,.72),rgba(10,12,20,.66));
  border:1px solid rgba(255,255,255,.09);border-radius:16px;padding:12px 16px 12px;
  transition:opacity .5s}
.wc[hidden]{display:none}
.wh{display:flex;justify-content:space-between;align-items:baseline;font-size:12px;color:rgba(243,245,250,.55);margin-bottom:8px}
.wh b{font-weight:600;color:rgba(243,245,250,.8)}
.row{display:grid;grid-template-columns:52px 1fr auto 62px;align-items:center;gap:8px;font-size:14px;line-height:1.9}
.row .s{font-weight:600}
.row svg{width:100%;height:20px;overflow:visible}
.row .p{text-align:right}
.ch{text-align:right;font-size:12.5px}
.up{color:#7ee2a8}.dn{color:#ff8f8f}.mu{color:rgba(243,245,250,.5)}
.fx{display:grid;grid-template-columns:52px 1fr 1fr;gap:8px;font-size:14px;line-height:1.9}
.fx .p{text-align:right}
.fx.hd{font-size:11.5px;color:rgba(243,245,250,.45);line-height:1.4}
.big{font-size:30px;font-weight:300;letter-spacing:-.01em;line-height:1.1}
.sub{font-size:12.5px;color:rgba(243,245,250,.55);margin-top:3px}
.st{display:flex;align-items:center;gap:9px;font-size:14px}
.dot{width:8px;height:8px;border-radius:50%;flex:none;box-shadow:0 0 10px currentColor;background:currentColor}
.comp{display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:rgba(243,245,250,.7);margin-top:5px}
.comp .dot{width:6px;height:6px;box-shadow:none}
.wx{display:flex;align-items:center;gap:14px}
.wx svg{width:44px;height:44px;flex:none}
.md{display:flex;gap:12px;align-items:center}
.md img{width:52px;height:52px;border-radius:10px;object-fit:cover;flex:none;background:rgba(255,255,255,.08)}
.md .t{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.md .a{font-size:12.5px;color:rgba(243,245,250,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pb{height:3px;border-radius:2px;background:rgba(255,255,255,.12);margin-top:10px;overflow:hidden}
.pb i{display:block;height:100%;width:0;background:rgba(255,255,255,.85);transition:width 1s linear}
.demo{font-size:11px;color:rgba(243,245,250,.4);text-align:right;padding-right:4px}
`;
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);

const root = document.createElement('div');
root.id = 'wg';
root.innerHTML = `
<div class="wc" id="w-media" hidden><div class="md"><img id="m-img" alt=""><div style="min-width:0;flex:1">
  <div class="t" id="m-t"></div><div class="a" id="m-a"></div></div></div><div class="pb"><i id="m-p"></i></div></div>
<div class="wc" id="w-weather"><div class="wh"><b id="wx-city">Погода</b><span id="wx-hl"></span></div>
  <div class="wx"><span id="wx-ic"></span><div><div class="big" id="wx-t">—</div><div class="sub" id="wx-d"></div></div></div></div>
<div class="wc" id="w-rates"><div class="wh"><b>Курс гривні</b><span id="fx-src"></span></div>
  <div class="fx hd"><span></span><span class="p">купівля</span><span class="p">продаж</span></div><div id="fx"></div></div>
<div class="wc" id="w-crypto"><div class="wh"><b>Крипта</b><span>24 год</span></div><div id="cr"></div></div>
<div class="wc" id="w-claude"><div class="wh"><b>Claude</b><span id="cl-time"></span></div>
  <div class="st"><span class="dot" id="cl-dot"></span><span id="cl-txt">—</span></div><div id="cl-comp"></div></div>
${IN_WE ? '' : '<div class="demo">приклад даних, у Wallpaper Engine будуть справжні</div>'}`;
document.body.appendChild(root);

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 2) => Number(n).toLocaleString('uk-UA', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPrice = n => n >= 1000 ? fmt(n, 0) : n >= 1 ? fmt(n, 2) : fmt(n, 4);
const hhmm = () => new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
const getJSON = async (url, opt = {}) => {
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 12000);
  try { const r = await fetch(url, { ...opt, signal: ctl.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  finally { clearTimeout(to); }
};
const STABLE = new Set(['USDT', 'USDC', 'FDUSD', 'DAI', 'USD']);

// ---------- layout ----------
const fit = () => requestAnimationFrame(() => {
  root.style.transform = 'none';
  const h = root.scrollHeight, room = innerHeight * .88;
  root.style.transform = `scale(${Math.min(S.scale / 100, h ? room / h : 1)})`;
});
addEventListener('resize', fit);
const layout = () => {
  root.className = (S.enable ? '' : 'off ') + (S.side === 'left' ? 'left' : '');
  fit();
  $('w-rates').hidden = !S.rates; $('w-crypto').hidden = !S.crypto;
  $('w-claude').hidden = !S.claude; $('w-weather').hidden = !S.weather;
  if (!S.media) $('w-media').hidden = true;
};

// ---------- курси ----------
let fx = null; // {USD:{buy,sell}, EUR:{...}}
const drawFx = src => {
  if (!fx) return;
  $('fx').innerHTML = ['USD', 'EUR'].filter(k => fx[k]).map(k =>
    `<div class="fx"><span class="s">${k === 'USD' ? '$ USD' : '€ EUR'}</span><span class="p">${fmt(fx[k].buy)}</span><span class="p">${fmt(fx[k].sell)}</span></div>`).join('');
  $('fx-src').textContent = src;
};
const loadFx = async () => {
  try {
    const d = await getJSON('https://api.monobank.ua/bank/currency');
    const pick = c => { const r = d.find(x => x.currencyCodeA === c && x.currencyCodeB === 980); return r && { buy: r.rateBuy || r.rateCross, sell: r.rateSell || r.rateCross }; };
    fx = { USD: pick(840), EUR: pick(978) }; drawFx('monobank');
  } catch (e) {
    try {
      const d = await getJSON('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json');
      const pick = c => { const r = d.find(x => x.r030 === c); return r && { buy: r.rate, sell: r.rate }; };
      fx = { USD: pick(840), EUR: pick(978) }; drawFx('НБУ');
    } catch (e2) { $('fx-src').textContent = 'нема зв\'язку'; }
  }
};

// ---------- крипта ----------
const prices = {}; // SYM -> {p, ch, spark:[]}
const coinList = () => S.coins.split(/[\s,;]+/).map(s => s.trim().toUpperCase()).filter(Boolean).slice(0, 6);
const spark = arr => {
  if (!arr || arr.length < 2) return '';
  const mn = Math.min(...arr), mx = Math.max(...arr), k = mx - mn || 1;
  const pts = arr.map((v, i) => `${(i / (arr.length - 1) * 100).toFixed(1)},${(18 - (v - mn) / k * 16).toFixed(1)}`).join(' ');
  const up = arr[arr.length - 1] >= arr[0];
  return `<svg viewBox="0 0 100 20" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${up ? '#7ee2a8' : '#ff8f8f'}" stroke-width="1.4" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
};
const drawCrypto = () => {
  $('cr').innerHTML = coinList().map(s => {
    const c = prices[s];
    if (!c) return `<div class="row"><span class="s">${esc(s)}</span><span></span><span class="p mu">—</span><span></span></div>`;
    const cls = c.ch >= 0 ? 'up' : 'dn';
    return `<div class="row"><span class="s">${esc(s)}</span>${spark(c.spark) || '<span></span>'}<span class="p">$${fmtPrice(c.p)}</span><span class="ch ${cls}">${c.ch >= 0 ? '+' : ''}${fmt(c.ch, 1)}%</span></div>`;
  }).join('');
};
const GECKO = { BTC: 'bitcoin', ETH: 'ethereum', TON: 'the-open-network', SOL: 'solana', BNB: 'binancecoin', XRP: 'ripple',
  DOGE: 'dogecoin', NOT: 'notcoin', TRX: 'tron', LTC: 'litecoin', ADA: 'cardano', USDT: 'tether', USDC: 'usd-coin' };
const loadCrypto = async () => {
  const want = coinList().filter(s => !STABLE.has(s));
  if (!want.length) { drawCrypto(); return; }
  try {
    const syms = encodeURIComponent(JSON.stringify(want.map(s => s + 'USDT')));
    const d = await getJSON(`https://api.binance.com/api/v3/ticker/24hr?symbols=${syms}`);
    d.forEach(t => { const s = t.symbol.replace(/USDT$/, ''); prices[s] = { ...(prices[s] || {}), p: +t.lastPrice, ch: +t.priceChangePercent }; });
    await Promise.all(coinList().filter(s => !STABLE.has(s)).map(async s => {
      try { const k = await getJSON(`https://api.binance.com/api/v3/klines?symbol=${s}USDT&interval=1h&limit=24`); prices[s].spark = k.map(x => +x[4]); } catch (e) {}
    }));
  } catch (e) {
    // запасний варіант: CoinGecko (для монет, які є в словнику)
    const ids = want.map(s => GECKO[s]).filter(Boolean);
    try {
      const d = await getJSON(`https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(',')}&vs_currencies=usd&include_24hr_change=true`);
      want.forEach(s => { const r = d[GECKO[s]]; if (r) prices[s] = { ...(prices[s] || {}), p: r.usd, ch: r.usd_24h_change || 0 }; });
    } catch (e2) {}
  }
  drawCrypto();
};

// ---------- статус Claude ----------
const IND = { none: ['#7ee2a8', 'Усе працює'], minor: ['#ffd27a', 'Невеликі проблеми'], major: ['#ff9d6b', 'Серйозний збій'],
  critical: ['#ff6b6b', 'Критичний збій'], maintenance: ['#8fb8ff', 'Технічні роботи'] };
const CMP = { operational: '#7ee2a8', degraded_performance: '#ffd27a', partial_outage: '#ff9d6b', major_outage: '#ff6b6b', under_maintenance: '#8fb8ff' };
const drawClaude = d => {
  const ind = IND[d.status.indicator] || IND.none;
  $('cl-dot').style.color = ind[0];
  $('cl-txt').textContent = d.status.indicator === 'none' ? ind[1] : (d.status.description || ind[1]);
  const want = /claude\.ai|^claude api|api|claude code|console/i;
  const comps = (d.components || []).filter(c => !c.group && want.test(c.name)).slice(0, 4);
  $('cl-comp').innerHTML = comps.map(c => `<div class="comp"><span>${esc(c.name.replace(/\s*\(.*\)/, ''))}</span><span class="dot" style="color:${CMP[c.status] || '#aaa'}"></span></div>`).join('');
  $('cl-time').textContent = hhmm();
  fit();
};
const loadClaude = async () => {
  for (const u of ['https://status.claude.com/api/v2/summary.json', 'https://status.anthropic.com/api/v2/summary.json']) {
    try { drawClaude(await getJSON(u)); return; } catch (e) {}
  }
  $('cl-dot').style.color = 'rgba(255,255,255,.3)'; $('cl-txt').textContent = 'Нема зв\'язку зі status-сторінкою';
};

// ---------- погода ----------
const WMO = c => c === 0 ? ['Ясно', 'sun'] : c <= 2 ? ['Мінлива хмарність', 'part'] : c === 3 ? ['Хмарно', 'cloud']
  : c <= 48 ? ['Туман', 'fog'] : c <= 67 || (c >= 80 && c <= 82) ? ['Дощ', 'rain'] : c <= 77 || c === 85 || c === 86 ? ['Сніг', 'snow'] : ['Гроза', 'storm'];
const ICON = (k, day) => {
  const sun = day ? '<circle cx="24" cy="20" r="8" fill="#ffd27a"/><g stroke="#ffd27a" stroke-width="2" stroke-linecap="round"><path d="M24 5v4M24 31v4M9 20h4M35 20h4M13.4 9.4l2.8 2.8M31.8 27.8l2.8 2.8M13.4 30.6l2.8-2.8M31.8 12.2l2.8-2.8"/></g>'
    : '<path d="M30 10a11 11 0 1 0 8 17A9 9 0 0 1 30 10z" fill="#cfd8ff"/>';
  const cloud = (x = 0, y = 0, o = 1) => `<path transform="translate(${x} ${y})" d="M15 38h20a8 8 0 0 0 0-16 11 11 0 0 0-21 3 6.5 6.5 0 0 0 1 13z" fill="rgba(235,240,250,${o})"/>`;
  const drops = (col, sym) => `<g stroke="${col}" stroke-width="2" stroke-linecap="round">${sym}</g>`;
  const m = {
    sun, part: sun + cloud(4, 4, .95), cloud: cloud(-3, -6, .55) + cloud(2, 0, .95), fog: cloud(0, -6, .8) + '<g stroke="rgba(235,240,250,.6)" stroke-width="2" stroke-linecap="round"><path d="M10 40h28M14 45h20"/></g>',
    rain: cloud(0, -6) + drops('#7fc8ff', '<path d="M17 38l-2 5M25 38l-2 5M33 38l-2 5"/>'),
    snow: cloud(0, -6) + '<g fill="#fff"><circle cx="16" cy="41" r="1.8"/><circle cx="24" cy="44" r="1.8"/><circle cx="32" cy="41" r="1.8"/></g>',
    storm: cloud(0, -6) + '<path d="M25 34l-5 8h5l-3 6 8-9h-5l3-5z" fill="#ffd27a"/>',
  };
  return `<svg viewBox="0 0 48 48">${m[k]}</svg>`;
};
let geo = null, geoFor = '';
const loadWeather = async () => {
  try {
    if (!geo || geoFor !== S.city) {
      const g = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(S.city)}&count=1&language=uk`);
      if (!g.results || !g.results[0]) { $('wx-d').textContent = 'Місто не знайдено'; return; }
      geo = g.results[0]; geoFor = S.city;
    }
    const d = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${geo.latitude}&longitude=${geo.longitude}&current=temperature_2m,apparent_temperature,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`);
    drawWeather(geo.name, d.current.temperature_2m, d.current.apparent_temperature, d.current.weather_code, d.current.is_day, d.daily.temperature_2m_max[0], d.daily.temperature_2m_min[0]);
  } catch (e) { $('wx-d').textContent = 'Нема зв\'язку'; }
};
const deg = v => (Math.round(v) < 0 ? '−' : '') + Math.abs(Math.round(v)) + '°';
const drawWeather = (name, t, feel, code, day, hi, lo) => {
  const [txt, ic] = WMO(code);
  $('wx-city').textContent = name;
  $('wx-t').textContent = deg(t);
  $('wx-d').textContent = `${txt} · відч. ${deg(feel)}`;
  $('wx-hl').textContent = `↑${deg(hi)} ↓${deg(lo)}`;
  $('wx-ic').innerHTML = ICON(ic, day);
};

// ---------- зараз грає (інтеграція медіа Wallpaper Engine) ----------
let mState = 0, mTitle = '', mPos = 0, mDur = 0, mAt = 0;
const drawMedia = () => {
  fit();
  const show = S.media && S.enable && mTitle && mState !== 0;
  $('w-media').hidden = !show;
  $('w-media').style.opacity = mState === 2 ? .6 : 1;
};
if (window.wallpaperRegisterMediaPropertiesListener) {
  window.wallpaperRegisterMediaPropertiesListener(e => { mTitle = e.title; $('m-t').textContent = e.title; $('m-a').textContent = e.artist || e.albumTitle || ''; drawMedia(); });
  window.wallpaperRegisterMediaThumbnailListener(e => { $('m-img').src = e.thumbnail || ''; });
  window.wallpaperRegisterMediaPlaybackListener(e => { mState = e.state; drawMedia(); });
  window.wallpaperRegisterMediaTimelineListener(e => { mPos = e.position; mDur = e.duration; mAt = performance.now(); });
  setInterval(() => {
    if (!mDur) return;
    const p = mPos + (mState === 1 ? (performance.now() - mAt) / 1000 : 0);
    $('m-p').style.width = Math.min(100, p / mDur * 100) + '%';
  }, 1000);
}

// ---------- демо-дані (поза Wallpaper Engine, наприклад у прев'ю) ----------
const demo = () => {
  const wave = (n, base, amp, tr) => Array.from({ length: n }, (_, i) => base * (1 + amp * Math.sin(i / 3) + tr * i / n));
  fx = { USD: { buy: 41.62, sell: 42.18 }, EUR: { buy: 48.35, sell: 49.12 } }; drawFx('приклад');
  Object.assign(prices, {
    BTC: { p: 97420, ch: 1.8, spark: wave(24, 95800, .006, .018) }, ETH: { p: 3615, ch: -0.9, spark: wave(24, 3650, .008, -.012) },
    TON: { p: 5.42, ch: 3.4, spark: wave(24, 5.22, .01, .035) }, SOL: { p: 228.4, ch: -2.1, spark: wave(24, 233, .009, -.02) },
  });
  drawCrypto();
  drawClaude({ status: { indicator: 'none' }, components: [{ name: 'claude.ai', status: 'operational' }, { name: 'Claude API', status: 'operational' }, { name: 'Claude Code', status: 'operational' }] });
  drawWeather('Київ', -2.4, -6.1, 2, 0, 1, -4);
  mTitle = 'Midnight City'; mState = 1; $('m-t').textContent = mTitle; $('m-a').textContent = 'M83';
  $('m-img').src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7eb3"/><stop offset="1" stop-color="#5b3cc4"/></linearGradient></defs><rect width="52" height="52" fill="url(#g)"/><circle cx="34" cy="18" r="7" fill="#ffe1f0" opacity=".85"/></svg>');
  $('m-p').style.width = '38%';
  layout(); drawMedia();
};

// ---------- оновлення ----------
let timers = [];
const start = () => {
  timers.forEach(clearInterval); timers = [];
  const every = (fn, min) => { fn(); timers.push(setInterval(fn, min * 60000)); };
  if (S.rates) every(loadFx, 15);
  if (S.crypto) every(loadCrypto, 3);
  if (S.claude) every(loadClaude, 3);
  if (S.weather) every(loadWeather, 20);
};
let restartT = 0;
const restartSoon = () => { clearTimeout(restartT); restartT = setTimeout(() => IN_WE ? start() : demo(), 400); };

// ---------- налаштування з Wallpaper Engine ----------
const MAP = { w_enable: 'enable', w_side: 'side', w_scale: 'scale', w_rates: 'rates', w_crypto: 'crypto', w_coins: 'coins',
  w_claude: 'claude', w_weather: 'weather', w_city: 'city', w_media: 'media' };
const prev = window.wallpaperPropertyListener || {};
window.wallpaperPropertyListener = {
  applyUserProperties(p) {
    if (prev.applyUserProperties) prev.applyUserProperties(p);
    let touched = false;
    for (const k in MAP) if (p[k]) { S[MAP[k]] = typeof p[k].value === 'string' ? p[k].value.trim() : p[k].value; touched = true; }
    if (touched) { layout(); drawMedia(); restartSoon(); }
  },
  applyGeneralProperties(p) { if (prev.applyGeneralProperties) prev.applyGeneralProperties(p); },
};

layout();
if (IN_WE) restartSoon(); else demo();
})();
