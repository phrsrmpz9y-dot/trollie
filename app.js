/* Trollie app */
(() => {
'use strict';
const LC = window.LC, NIC = window.NIC;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
const DEMO = /^#demo/.test(location.hash) ? location.hash.slice(1) : '';

/* ---------- storage ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('trollie.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('trollie.' + k, JSON.stringify(v)); } catch (e) {} }
};
const STANDALONE = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
const settings = Object.assign({ key: '', model: 'claude-haiku-5-5', prefs: {}, autoBetter: true, scanMode: STANDALONE ? 'photo' : 'live' }, store.get('settings', {}));
const saveSettings = () => { if (!DEMO) store.set('settings', settings); };
let history = DEMO ? [] : store.get('history', []);
const saveHistory = () => { if (!DEMO) store.set('history', history.slice(0, 80)); };
const explainCache = store.get('explain', {});
const takeCache = store.get('take', {});

/* ---------- small UI helpers ---------- */
let toastTimer = 0;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}
const ICON_TROLLEY = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M4 11h9l9 31h31" fill="none" stroke="currentColor" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 18h44l-5.4 16H19.6z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="26" cy="53" r="6" fill="currentColor"/><circle cx="48" cy="53" r="6" fill="currentColor"/></svg>';
const ICON_SPARK = '<svg class="sparkle" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l1.6 4.7 4.9 1.6-4.9 1.6L12 15l-1.6-4.6-4.9-1.6 4.9-1.6zM18.5 14l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"/></svg>';
const ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
const spinner = '<span class="spin" aria-hidden="true"></span>';
const gradeOf = s => LC.grade(s);
function when(ts) {
  const d = new Date(ts), now = new Date(), mins = Math.round((now - d) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return mins + ' min ago';
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
function stamp(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase() + ' · ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/* ---------- Open Food Facts ---------- */
const OFF = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,product_name_en,generic_name,generic_name_en,brands,quantity,image_front_small_url,image_front_url,ingredients_text,ingredients_text_en,additives_tags,nova_group,nutriscore_grade,nutriments,categories_hierarchy,categories_tags,labels_tags,allergens_tags,traces_tags,ingredients_analysis_tags,ingredients_tags,origins,origins_tags,origin_en,manufacturing_places,emb_codes';
async function getJSON(url, ms = 15000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal });
    if (r.status === 429 || r.status === 503) throw new Error('busy');
    if (r.status === 404) return { status: 0 };
    if (!r.ok) throw new Error('http ' + r.status);
    return await r.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('timeout');
    if (['busy', 'timeout'].includes(e.message) || /^http/.test(e.message)) throw e;
    throw new Error(navigator.onLine === false ? 'offline' : 'network');
  } finally { clearTimeout(t); }
}
const offErr = e => ({ busy: 'The food database is busy. Try again in a minute.', timeout: 'The food database took too long to answer.', offline: "You're offline.", network: "Couldn't reach the food database." }[e.message] || 'The food database had a problem (' + e.message + ').');
async function fetchProduct(code) {
  const tries = [code];
  if (code.length === 12) tries.push('0' + code);
  if (code.length === 13 && code[0] === '0') tries.push(code.slice(1));
  for (const c of tries) {
    const j = await getJSON(`${OFF}/api/v2/product/${c}.json?fields=${FIELDS}`);
    if (j && j.status === 1 && j.product) { j.product.code = j.product.code || c; return j.product; }
  }
  return null;
}
// Open Products Facts is the same project's database for things that aren't food. It's a bonus, so a failure here just means "not found".
const OPF = 'https://world.openproductsfacts.org';
async function fetchGeneral(code) {
  try {
    const j = await getJSON(`${OPF}/api/v2/product/${code}.json?fields=${FIELDS}`, 8000);
    if (j && j.status === 1 && j.product) { j.product.code = j.product.code || code; return j.product; }
  } catch (e) {}
  return null;
}
function nicProduct(raw, type, d) { const P = LC.normalise(raw); delete P.seedTag; return NIC.make(P, type, d); }
/* One summary for every list: the food score, a nicotine risk level, or not enough to go on */
function badge(P) {
  if (P.nic) { const a = NIC.assess(P); return { g: a.lv.g, tile: '!', v: a.lv.v, ok: true }; }
  const res = LC.analyse(P, settings.prefs), g = gradeOf(res.score);
  return res.judged ? { g: g.g, tile: res.score, v: g.v, ok: true } : { g: -1, tile: '?', v: 'Not enough info', ok: false };
}
// Search runs on Open Food Facts' search service (the older search endpoints are switched off).
const SAL = 'https://search.openfoodfacts.org/search';
const SFIELDS = 'code,product_name,product_name_en,generic_name,generic_name_en,brands,quantity,image_front_small_url,ingredients_text,ingredients_text_en,additives,nova_group,nutriscore_grade,nutriments,categories,labels,allergens,traces,ingredients_analysis_tags';
const prettyBrand = b => { let s = String(b).replace(/^\w\w:/, ''); if (s === s.toLowerCase()) s = s.replace(/-s$/, "'s").replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); return s; };
const fromSearch = h => ({
  code: h.code, product_name: h.product_name, product_name_en: h.product_name_en, generic_name: h.generic_name, generic_name_en: h.generic_name_en,
  brands: (h.brands || []).map(prettyBrand).join(', '), quantity: h.quantity, image_front_small_url: h.image_front_small_url,
  ingredients_text: h.ingredients_text, ingredients_text_en: h.ingredients_text_en, additives_tags: h.additives || [], nova_group: h.nova_group,
  nutriscore_grade: h.nutriscore_grade, nutriments: h.nutriments || {}, categories_hierarchy: h.categories || [], labels_tags: h.labels || [],
  allergens_tags: h.allergens || [], traces_tags: h.traces || [], ingredients_analysis_tags: h.ingredients_analysis_tags || []
});
async function sal(q, size, sort) {
  const j = await getJSON(`${SAL}?q=${encodeURIComponent(q)}&page_size=${size}${sort ? '&sort_by=' + sort : ''}&fields=${SFIELDS}`, 20000);
  if (j.errors && j.errors.length) throw new Error('http 400');
  return (j.hits || []).map(fromSearch);
}
async function searchProducts(q) {
  const clean = q.replace(/["':()\[\]{}^~*?\\/!+-]/g, ' ').trim();
  if (!clean) return [];
  const uk = await sal(`${clean} AND countries:"en:united-kingdom"`, 30);
  return uk.length ? uk : sal(clean, 30);
}
async function categoryProducts(cat) {
  return sal(`categories:"${cat.replace(/"/g, '')}" AND countries:"en:united-kingdom"`, 50, '-unique_scans_n');
}

/* ---------- Claude ---------- */
const SYSTEM = "You are the food analyst inside Trollie, a UK food-scanning app. You are a food scientist and nutritionist. Be accurate, specific and evidence-based. Say how strong the evidence is, separate established findings from weak or contested ones, and never scaremonger. Use British English, plain words and short sentences. The user avoids ultra-processed food, additives and seed oils as a personal choice, so any product you suggest should fit that, but stay honest about what the evidence shows. They value food that is natural and straight from the source, and they don't count fat from natural, untampered animal foods (meat, fish, eggs, butter, cheese, whole milk) against it; respect that and don't lecture about it, but if saturated fat matters to a point you make, say briefly where the evidence stands.";
const NIC_SYSTEM = "You are the product analyst inside Trollie, a UK scanning app, explaining vapes, nicotine pouches, snus and tobacco to an adult. Be accurate and evidence-based, say how strong the evidence is, and neither scaremonger nor promote. Never recommend a nicotine or tobacco product, brand or flavour. Use British English, plain words and short sentences.";
async function claude({ messages, system = SYSTEM, max = 900 }) {
  if (!settings.key) throw new Error('nokey');
  let r;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': settings.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: settings.model, max_tokens: max, system, messages })
    });
  } catch (e) { throw new Error('net'); }
  let j = null; try { j = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error(r.status === 401 ? 'badkey' : r.status === 429 ? 'ratelimit' : (r.status === 529 || r.status === 503) ? 'overloaded' : r.status === 400 && j && /credit/i.test(j.error && j.error.message || '') ? 'credit' : ((j && j.error && j.error.message) || 'HTTP ' + r.status));
  return (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
}
const parseJSON = t => { const m = String(t || '').match(/\{[\s\S]*\}/); if (!m) return null; try { return JSON.parse(m[0]); } catch (e) { return null; } };
const claudeErr = e => ({
  nokey: 'Add your Anthropic API key in Settings to use this.',
  badkey: "Your API key wasn't accepted. Check it in Settings.",
  ratelimit: 'Too many requests in a row. Try again in a minute.',
  overloaded: 'Claude is busy right now. Try again shortly.',
  credit: 'Your Anthropic account is out of credit.',
  net: "Couldn't reach Claude. Check your connection."
}[e.message] || 'Something went wrong: ' + e.message);

/* ---------- status bar colour ---------- */
// iOS 26 colours the status bar from the page background, so match it to whatever is at the top of the screen.
const themeMeta = (() => { $$('meta[name="theme-color"]').forEach(m => m.remove()); const m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); return m; })();
function syncChrome() {
  const camera = currentTab === 'scan' && $('#product').hidden;
  const bg = camera ? '#0B0B0A' : getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#F3F1EC';
  document.documentElement.style.backgroundColor = bg; document.body.style.backgroundColor = bg; themeMeta.content = bg;
}
if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => syncChrome());

/* ---------- tabs ---------- */
let currentTab = 'scan';
function showTab(name) {
  if (productOpen()) closeProduct(true);
  currentTab = name;
  $$('.tab').forEach(s => { s.hidden = s.id !== 'tab-' + name; });
  $$('#tabbar button').forEach(b => b.toggleAttribute('aria-current', b.dataset.tab === name));
  $$('#tabbar button[aria-current]').forEach(b => b.setAttribute('aria-current', 'page'));
  document.body.classList.toggle('on-scan', name === 'scan');
  if (name === 'scan') { renderRecent(); enterScan(); } else pauseScan();
  if (name === 'history') renderHistory();
  if (name === 'ask') renderAsk();
  if (name === 'settings') renderSettings();
  window.scrollTo(0, 0);
  syncChrome();
}
$('#tabbar').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) showTab(b.dataset.go); });

/* ---------- scanner ---------- */
const video = $('#video');
const S = { stream: null, track: null, det: null, on: false, timer: 0, n: 0, torch: false };
const cv = document.createElement('canvas');
const cx = cv.getContext('2d', { willReadFrequently: true });
async function getDetector() {
  if (S.det) return S.det;
  const formats = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  if ('BarcodeDetector' in window) {
    try { const sup = await window.BarcodeDetector.getSupportedFormats(); if (sup.includes('ean_13')) return (S.det = new window.BarcodeDetector({ formats })); } catch (e) {}
  }
  const api = window.BarcodeDetectionAPI;
  api.setZXingModuleOverrides({ locateFile: (p, prefix) => p.endsWith('.wasm') ? new URL('vendor/zxing_reader.wasm', location.href).href : prefix + p });
  return (S.det = new api.BarcodeDetector({ formats }));
}
function showCamOff(title, msg, retry = true) {
  $('#camoffTitle').textContent = title; $('#camoffMsg').textContent = msg;
  $('#startCam').hidden = !retry; $('#startCam').textContent = 'Try again'; $('#startCam').dataset.mode = 'live'; $('#liveLink').hidden = true; $('#camoff').hidden = false;
  $('#hint').hidden = true; $('#finder').hidden = true;
}
/* Photo mode: the iPhone's own camera takes a picture of the barcode, which never needs a permission prompt. */
let liveThisSession = false;
async function enterScan() {
  if (DEMO) return;
  if (S.stream) { resumeScan(); return; }
  if (settings.scanMode === 'photo' && !liveThisSession) { showPhotoMode(); return; }
  startCamera();
}
function showPhotoMode() {
  $('#camoffTitle').textContent = 'Scan a barcode';
  $('#camoffMsg').textContent = 'Take a photo of the barcode. It works from a little way off, and no permission is needed.';
  $('#startCam').hidden = false; $('#startCam').textContent = 'Scan barcode'; $('#startCam').dataset.mode = 'photo';
  $('#liveLink').hidden = false;
  $('#camoff').hidden = false; $('#hint').hidden = true; $('#finder').hidden = true;
}
async function loadImg(file) {
  const url = URL.createObjectURL(file);
  try { return await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); }
  finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
async function decodePhoto(file) {
  const det = await getDetector();
  const img = await loadImg(file);
  const W = img.naturalWidth, H = img.naturalHeight;
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  const tries = [
    { sx: 0, sy: 0, sw: W, sh: H, max: 1800, rot: 0 },
    { sx: W * 0.2, sy: H * 0.25, sw: W * 0.6, sh: H * 0.5, max: 1800, rot: 0 },
    { sx: W * 0.1, sy: H * 0.1, sw: W * 0.8, sh: H * 0.8, max: 2400, rot: 0 },
    { sx: 0, sy: 0, sw: W, sh: H, max: 1800, rot: 90 }
  ];
  for (const t of tries) {
    const k = Math.min(1, t.max / Math.max(t.sw, t.sh));
    const w = Math.round(t.sw * k), h = Math.round(t.sh * k);
    if (t.rot) { c.width = h; c.height = w; g.save(); g.translate(h, 0); g.rotate(Math.PI / 2); g.drawImage(img, t.sx, t.sy, t.sw, t.sh, 0, 0, w, h); g.restore(); }
    else { c.width = w; c.height = h; g.drawImage(img, t.sx, t.sy, t.sw, t.sh, 0, 0, w, h); }
    try { const r = await det.detect(c); const code = r.map(b => b.rawValue).find(validCode); if (code) return code; } catch (e) {}
  }
  return null;
}
$('#barcodeIn').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = '';
  if (!f) return;
  $('#startCam').disabled = true; $('#startCam').textContent = 'Reading…';
  try {
    const code = await decodePhoto(f);
    if (code) openCode(code);
    else toast("Couldn't read a barcode there. Try again a bit closer, or type the number.");
  } catch (err) { toast("Couldn't read that photo"); }
  $('#startCam').disabled = false; $('#startCam').textContent = 'Scan barcode';
});
$('#liveLink').addEventListener('click', () => { liveThisSession = true; $('#liveLink').hidden = true; startCamera(); });

async function startCamera() {
  if (DEMO) return;
  if (S.stream) { resumeScan(); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showCamOff('Camera unavailable', 'Open Trollie from its https address in Safari to scan. You can still type a barcode or search by name.', false); return;
  }
  try {
    S.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  } catch (e) {
    S.stream = null;
    if (e.name === 'NotAllowedError') showCamOff('Camera is off', 'Allow camera access for Trollie, then try again. In Safari: tap the aA button › Website Settings › Camera › Allow.');
    else showCamOff('Camera unavailable', "Couldn't start the camera. You can still type a barcode or search by name.");
    return;
  }
  video.srcObject = S.stream;
  try { await video.play(); } catch (e) {}
  S.track = S.stream.getVideoTracks()[0];
  try {
    const c = S.track.getCapabilities ? S.track.getCapabilities() : {};
    const adv = [];
    if (c.focusMode && c.focusMode.includes('continuous')) adv.push({ focusMode: 'continuous' });
    if (c.zoom && c.zoom.max >= 1.5) adv.push({ zoom: Math.min(1.6, c.zoom.max) });
    if (adv.length) S.track.applyConstraints({ advanced: adv }).catch(() => {});
    $('#torchBtn').hidden = !c.torch;
  } catch (e) {}
  $('#camfill').classList.add('off'); $('#camoff').hidden = true; $('#hint').hidden = false; $('#finder').hidden = false;
  if (currentTab === 'scan' && !productOpen()) resumeScan();
}
function stopCamera() {
  pauseScan();
  if (S.stream) S.stream.getTracks().forEach(t => t.stop());
  S.stream = null; S.track = null; S.torch = false; video.srcObject = null;
  $('#camfill').classList.remove('off'); $('#torchBtn').classList.remove('on');
}
function resumeScan() { if (S.on || !S.stream) return; S.on = true; $('#hint').textContent = 'Point at a barcode'; tick(); }
function pauseScan() { S.on = false; clearTimeout(S.timer); }
function validCode(c) {
  if (!/^\d+$/.test(c) || ![8, 12, 13].includes(c.length)) return false;
  const d = c.split('').map(Number), chk = d.pop();
  let s = 0; d.reverse().forEach((n, i) => { s += n * (i % 2 === 0 ? 3 : 1); });
  return (10 - (s % 10)) % 10 === chk;
}
async function tick() {
  if (!S.on) return;
  try {
    if (video.readyState >= 2 && video.videoWidth) {
      const det = await getDetector();
      const vw = video.videoWidth, vh = video.videoHeight;
      const full = (S.n++ % 4) === 3;
      const cw = full ? vw : Math.round(vw * 0.88), ch = full ? vh : Math.round(Math.min(vh * 0.55, cw * 0.7));
      const sx = (vw - cw) / 2, sy = Math.max(0, (vh - ch) / 2 - (full ? 0 : vh * 0.05));
      const k = Math.min(1, 1200 / cw);
      cv.width = Math.round(cw * k); cv.height = Math.round(ch * k);
      cx.drawImage(video, sx, sy, cw, ch, 0, 0, cv.width, cv.height);
      const res = await det.detect(cv);
      const code = res.map(b => b.rawValue).find(validCode);
      if (code && S.on) { found(code); return; }
    }
  } catch (e) { /* keep scanning */ }
  if (S.on) S.timer = setTimeout(tick, 100);
}
function found(code) {
  pauseScan();
  const f = $('#finder'); f.classList.add('hit'); setTimeout(() => f.classList.remove('hit'), 700);
  if (navigator.vibrate) navigator.vibrate(25);
  openCode(code);
}
$('#startCam').addEventListener('click', () => {
  if ($('#startCam').dataset.mode === 'photo') { $('#barcodeIn').click(); return; }
  S.stream = null; startCamera();
});
$('#torchBtn').addEventListener('click', () => {
  if (!S.track) return; S.torch = !S.torch;
  S.track.applyConstraints({ advanced: [{ torch: S.torch }] }).catch(() => {});
  $('#torchBtn').classList.toggle('on', S.torch);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pauseScan(); return; }
  if (S.track && S.track.readyState === 'ended') { S.stream = null; S.track = null; }
  if (currentTab === 'scan' && !productOpen() && $('#scrim').hidden) enterScan();
});

/* ---------- sheets ---------- */
let sheetClose = null;
function openSheet(html, onClose) {
  $('#sheetBody').innerHTML = html; $('#scrim').hidden = false; $('#sheet').scrollTop = 0;
  sheetClose = onClose || null;
  if (currentTab === 'scan') pauseScan();
}
function closeSheet() {
  $('#scrim').hidden = true; $('#sheetBody').innerHTML = '';
  const f = sheetClose; sheetClose = null; if (f) f();
  if (currentTab === 'scan' && !productOpen()) resumeScan();
}
$('#scrim').addEventListener('click', e => { if (e.target.id === 'scrim' || e.target.closest('.xbtn')) closeSheet(); });
const sheetHead = (title, sub) => `<div class="sheet-head"><div><h2 id="sheetTitle">${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div><button class="xbtn" type="button" aria-label="Close">${ICON_X}</button></div>`;

/* type a barcode */
$('#typeBtn').addEventListener('click', () => {
  openSheet(sheetHead('Type a barcode', 'The number under the bars, 8 to 13 digits') +
    `<form id="codeForm" class="stack"><input class="input" id="codeIn" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="5012345678900" aria-label="Barcode number"><button class="pill-btn full" type="submit">Look up</button></form>`);
  const inp = $('#codeIn'); setTimeout(() => inp.focus(), 250);
  $('#codeForm').addEventListener('submit', e => {
    e.preventDefault(); const v = inp.value.replace(/\D/g, '');
    if (v.length < 8 || v.length > 14) { toast('Barcodes are 8 to 13 digits'); return; }
    closeSheet(); openCode(v);
  });
});

/* search by name */
$('#searchBtn').addEventListener('click', openSearch);
function openSearch() {
  openSheet(sheetHead('Search') + `<form id="sForm" class="search-field">${ICON_SEARCH}<input id="sIn" type="search" enterkeyhint="search" placeholder="Product or brand" aria-label="Search products"></form><div id="sRes"></div>`);
  const inp = $('#sIn'); setTimeout(() => inp.focus(), 250);
  $('#sForm').addEventListener('submit', async e => {
    e.preventDefault(); const q = inp.value.trim(); if (!q) return; inp.blur();
    const out = $('#sRes'); out.innerHTML = `<div class="empty">${spinner}</div>`;
    try {
      const prods = (await searchProducts(q)).filter(p => p.product_name || p.product_name_en);
      if (!$('#sRes')) return;
      if (!prods.length) { out.innerHTML = `<div class="empty">No UK products found for “${esc(q)}”.</div>`; return; }
      const items = prods.map(p => { const P = LC.normalise(p); return { P, res: LC.analyse(P, settings.prefs) }; });
      out.innerHTML = `<div class="list">${items.map((it, i) => productRow(it.P, it.res, `data-sr="${i}"`)).join('')}</div>`;
      out.onclick = ev => { const b = ev.target.closest('[data-sr]'); if (!b) return; const it = items[+b.dataset.sr]; closeSheet(); openProduct(it.P); };
    } catch (err) { out.innerHTML = `<div class="empty">${esc(offErr(err))}</div>`; }
  });
}
const tileHTML = (b, style = '') => `<span class="tile ${b.ok ? 's' + b.g : ''}" style="${b.ok ? '' : 'background:var(--fill);color:var(--label2);'}${style}">${b.tile}</span>`;
function productRow(P, res, attrs) {
  const b = badge(P);
  return `<button class="row lead" type="button" ${attrs}>${tileHTML(b)}<span class="row-main"><span class="t">${esc(P.name)}</span><span class="s">${esc([P.brand, b.v].filter(Boolean).join(' · '))}</span></span><span class="chev"></span></button>`;
}

/* ---------- product view ---------- */
let stack = [];
const productOpen = () => !$('#product').hidden;
function showProductShell() {
  const pv = $('#product');
  if (pv.hidden) { pv.hidden = false; pv.classList.remove('leaving'); }
  document.body.classList.remove('on-scan');
  pauseScan(); syncChrome();
}
function closeProduct(instant) {
  const pv = $('#product'); stack = [];
  const done = () => { pv.hidden = true; pv.classList.remove('leaving'); $('#productBody').innerHTML = ''; document.body.classList.toggle('on-scan', currentTab === 'scan'); syncChrome(); if (currentTab === 'scan') { renderRecent(); resumeScan(); } applyUpdate(); };
  if (instant) done(); else { pv.classList.add('leaving'); setTimeout(done, 230); }
}
$('#back').addEventListener('click', () => {
  if (stack.length > 1) { stack.pop(); const top = stack[stack.length - 1]; renderProduct(top.P, top.at, true); }
  else closeProduct();
});
$('#product').addEventListener('scroll', () => { $('.push-bar').classList.toggle('scrolled', $('#product').scrollTop > 40); }, { passive: true });

async function openCode(code) {
  showProductShell();
  stack.push({ code });
  $('#pushTitle').textContent = '';
  $('#productBody').innerHTML = `<div class="empty" style="padding-top:120px">${spinner}<p style="margin-top:12px">Looking up ${esc(code)}…</p></div>`;
  $('#product').scrollTop = 0;
  try {
    const raw = await fetchProduct(code);
    if (!productOpen()) return;
    const type = raw && NIC.classify(raw, false);
    if (raw && !type) { openProduct(LC.normalise(raw), true); return; }
    const gen = raw ? null : await fetchGeneral(code);
    if (!productOpen() || !stack.length || stack[stack.length - 1].code !== code) return;
    const gtype = type || (gen && NIC.classify(gen, true));
    if (gtype) { openProduct(nicProduct(Object.assign(raw || gen, { src: raw ? 'off' : 'opf' }), gtype), true); return; }
    stack.pop(); renderNotFound(code, gen && (gen.product_name_en || gen.product_name));
  } catch (e) {
    if (!productOpen()) return;
    stack.pop();
    $('#productBody').innerHTML = `<div class="empty" style="padding-top:100px"><h2>Couldn't look that up</h2><p>${esc(offErr(e))}</p><div style="margin-top:18px;display:flex;justify-content:center"><button class="pill-btn" type="button" id="retry">Try again</button></div></div>`;
    $('#retry').onclick = () => openCode(code);
  }
}
function openProduct(P, replaceTop) {
  showProductShell();
  const at = Date.now();
  if (replaceTop && stack.length && stack[stack.length - 1].code && !stack[stack.length - 1].P) stack[stack.length - 1] = { P, at };
  else stack.push({ P, at });
  addHistory(P, at);
  renderProduct(P, at);
}
function addHistory(P, at) {
  if (DEMO) return;
  const key = P.code || P.name;
  history = history.filter(h => (h.P.code || h.P.name) !== key);
  history.unshift({ P, at });
  saveHistory();
}

function renderNotFound(code, other) {
  showProductShell();
  $('#pushTitle').textContent = 'Not found';
  $('#productBody').innerHTML = `
    <div class="empty" style="padding-top:60px">${ICON_TROLLEY.replace('<svg', '<svg style="color:var(--brass)"')}<h2>${other ? 'Not a food' : 'Not in the database yet'}</h2><p>${other ? `The database lists this as “${esc(other)}”, which isn't food. If that's wrong, use the label.` : `${esc(code)} isn't listed. You can still check it from the label.`}</p></div>
    <div class="list">
      <button class="row lead" type="button" id="nfPhoto"><span class="tile" style="background:var(--tint)"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/></svg></span><span class="row-main"><span class="t">Photograph the label</span><span class="s">Food, vapes, pouches or tobacco</span></span><span class="chev"></span></button>
      <button class="row lead" type="button" id="nfType"><span class="tile" style="background:var(--fill);color:var(--label)"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></span><span class="row-main"><span class="t">Type the ingredients</span><span class="s">Scored right here on your phone</span></span><span class="chev"></span></button>
      <button class="row lead" type="button" id="nfNic"><span class="tile" style="background:var(--fill);color:var(--label)">!</span><span class="row-main"><span class="t">It's a vape, pouch or tobacco</span><span class="s">Pick the type and strength</span></span><span class="chev"></span></button>
    </div>
    <p class="prod-foot">Help everyone else: <a href="https://world.openfoodfacts.org/cgi/product.pl?type=add&code=${encodeURIComponent(code)}" target="_blank" rel="noopener">add this product to Open Food Facts</a>.</p>`;
  $('#nfPhoto').onclick = () => startPhoto(code);
  $('#nfType').onclick = () => typeIngredients(code);
  $('#nfNic').onclick = () => pickNicotine(code);
}

function renderProduct(P, at, fromStack) {
  if (P.nic) { renderNicotine(P, at); return; }
  const res = LC.analyse(P, settings.prefs);
  const g = gradeOf(res.score);
  const scored = res.judged;
  $('#pushTitle').textContent = P.name;
  if (!fromStack) $('#product').scrollTop = 0; else $('#product').scrollTop = 0;
  const hits = res.hits, top = hits.slice(0, 5), rest = hits.slice(5);
  const restPts = rest.reduce((s, h) => s + h.p, 0);
  const line = (h, i) => {
    const tap = !!(h.add || h.lib);
    const tag = tap ? 'button' : 'div';
    return `<${tag} class="line" ${tap ? `type="button" data-hit="${i}"` : ''}><span>${esc(h.short || h.label)}</span>${tap ? '<i class="tap"></i>' : ''}<span class="pts ${h.p >= 6 ? 'bad' : ''}">${h.p ? '−' + h.p : '0'}</span></${tag}>`;
  };
  const goods = res.goods.filter(x => x.p > 0).map(x => `<div class="line"><span>${esc(x.label)}</span><span class="pts good">+${x.p}</span></div>`).join('');
  const caps = [
    ...res.warn.map(w => `<span class="cap bad">${esc(w)}</span>`),
    res.proc ? `<span class="cap ${res.ultra ? 'bad' : res.proc === 'Processed' ? 'warn' : /source|Traditionally/.test(res.proc) ? 'good' : ''}">${esc(res.proc)}</span>` : '',
    res.seed ? '<span class="cap bad">Seed oil</span>' : '',
    res.fatWaived ? '<span class="cap good">Natural animal fat</span>' : '',
    res.prov.british ? '<span class="cap good">British</span>' : '',
    P.ns ? `<span class="cap">Nutri-Score ${P.ns.toUpperCase()}</span>` : ''
  ].join('');

  const slip = `
  <div class="slip-wrap"><div class="slip">
    <div class="slip-top"><span>${ICON_TROLLEY}TROLLIE</span><span>${esc(stamp(at || Date.now()))}</span></div>
    <div class="slip-id">
      <div style="flex:1;min-width:0"><h1 class="slip-name">${esc(P.name)}</h1><p class="slip-meta">${esc([P.brand, P.qty].filter(Boolean).join(' · ') || (P.src === 'off' ? 'Open Food Facts' : 'From your label'))}</p></div>
      ${P.img ? `<img src="${esc(P.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
    </div>
    ${scored ? `<div class="dash"></div>
    <div class="lines">
      ${top.map(line).join('') || '<div class="line"><span>Nothing to flag</span><span class="pts good">0</span></div>'}
      ${rest.length ? `<button class="line more" type="button" id="moreLines"><span>${rest.length} more item${rest.length > 1 ? 's' : ''}</span><span class="pts">−${restPts}</span></button><div id="restLines" hidden>${rest.map((h, i) => line(h, i + 5)).join('')}</div>` : ''}
      ${res.fatWaived ? `<div class="line"><span>Fat ${esc(LC.fmt(res.fatWaived.v))}g, natural animal source</span><span class="pts good">0</span></div>` : ''}
      ${goods}
    </div>
    <div class="dash"></div>
    <div class="total"><div class="num"><b class="c${g.g}">${res.score}</b><span>/100</span></div><span class="verdict s${g.g}">${esc(g.v)}</span></div>
    <p class="sub-verdict">${esc(g.sub)}</p>
    ${caps ? `<div class="caps">${caps}</div>` : ''}`
    : `<div class="dash"></div><p class="sub-verdict" style="margin:0">There are no ingredients listed for this yet, so there's no telling how processed it is.</p>
    <div class="stack"><button class="pill-btn full" type="button" id="noPhoto">Photograph the label</button><button class="pill-btn full grey" type="button" id="noType">Type the ingredients</button></div>`}
  </div></div>`;

  const nutRows = res.nut.map(n => {
    const lvl = n.lv === 2 ? ['High', 's4'] : n.lv === 1 ? ['Medium', 's2'] : n.lv === 0 ? ['Low', 's0'] : null;
    return `<div class="row"><span class="row-main">${esc(n.label)}</span><span class="row-detail" style="font-variant-numeric:tabular-nums">${esc(LC.fmt(n.v))}${esc(n.unit)}</span>${lvl ? `<span class="lvl ${lvl[1]}">${lvl[0]}</span>` : '<span class="lvl"></span>'}</div>`;
  }).join('');

  const ingRows = res.rows.map((r, i) => {
    let sev = 0;
    r.d.codes.forEach(c => { const a = LC.ADD[c]; sev = Math.max(sev, a ? a.tier + 1 : 2); });
    r.d.lib.forEach(k => { sev = Math.max(sev, LC.LIB[k].tier + 1); });
    if (r.d.sugar) sev = Math.max(sev, 2);
    return `<button class="row" type="button" data-ing="${i}"><span class="row-main"><span class="t" style="white-space:normal">${esc(r.text)}</span></span>${sev >= 2 ? `<span class="dot s${Math.min(4, sev)}"></span>` : ''}<span class="chev"></span></button>`;
  }).join('');

  const addRows = res.adds.map((a, i) => {
    const risk = a.tier < 0 ? ['Not rated', 's2'] : [['Harmless', 's0'], ['Low concern', 's1'], ['Moderate concern', 's3'], ['High concern', 's4']][a.tier];
    return `<button class="row" type="button" data-add="${i}"><span class="dot ${risk[1]}"></span><span class="row-main"><span class="t">${esc(a.code)}${a.name ? ' · ' + esc(cap(a.name)) : ''}</span><span class="s">${risk[0]}</span></span><span class="chev"></span></button>`;
  }).join('');

  const pv = res.prov;
  const NATURE = {
    source: ['Straight from source', 'A whole food as it comes, with nothing done to it beyond cleaning, cutting, chilling or drying.', 's0'],
    natural: ['Natural', 'Whole foods, lightly prepared, with nothing industrial added.', 's0'],
    traditional: ['Traditionally made', 'Made the old way from a few real ingredients, like cheese, butter or proper bread.', 's1'],
    processed: ['Processed', 'Whole foods with added salt, sugar, oil or preservatives.', 's2'],
    ultra: ['Ultra-processed', 'Made with industrial ingredients or additives rather than just whole foods.', 's4']
  }[res.nature];
  const fromRow = (t, s, v) => `<div class="row"><span class="row-main"><span class="t">${esc(t)}</span>${s ? `<span class="s" style="white-space:normal">${esc(s)}</span>` : ''}</span>${v ? `<span class="row-detail">${esc(v)}</span>` : ''}</div>`;
  const originRows = !scored ? '' : [
    NATURE ? `<div class="row"><span class="dot ${NATURE[2]}"></span><span class="row-main"><span class="t">${esc(NATURE[0])}</span><span class="s" style="white-space:normal">${esc(NATURE[1])}</span></span></div>` : '',
    res.animal ? fromRow(res.naturalFat ? 'Fat from natural animal sources' : 'Animal fat, but not untouched', res.naturalFat ? (res.fatWaived ? 'Not marked down for its fat.' : 'Meat, fish, eggs or dairy, left as they are.') : 'Its fat counts against it because of what else has been added or done to it.') : '',
    pv.from.length ? fromRow('Ingredients from', '', pv.from.join(', ')) : '',
    pv.said.length ? fromRow('Label says', '', pv.said.map(cap).join(', ')) : '',
    pv.british && !pv.from.length && !pv.said.length ? fromRow('British', 'From its labels, like Red Tractor or British eggs.') : '',
    pv.made ? fromRow('Made in', '', pv.made) : '',
    pv.packed ? fromRow('Packed in', pv.packCode ? 'Packer code ' + pv.packCode : '', pv.packed) : '',
    pv.farming.length ? fromRow('Farming', '', pv.farming.join(', ')) : '',
    !pv.known ? fromRow('Origin not listed', 'Open Food Facts has no origin for this yet. The pack may say under "Origin", or in the oval packer code.') : ''
  ].join('');
  const tk = takeCache[takeKey(P)];
  $('#productBody').innerHTML = `
    ${slip}
    ${originRows ? `<h2 class="sh">Where it's from</h2><div class="list">${originRows}</div>` : ''}
    ${scored ? `<h2 class="sh">Claude's take</h2><div id="takeBox">${tk ? takeHTML(tk) : takeButton()}</div>
    <h2 class="sh">Better options</h2><div id="betterBox"><div class="list"><button class="row" type="button" id="betterBtn">${ICON_SPARK}<span class="row-main tint">Find better options</span></button></div></div>` : ''}
    ${nutRows ? `<h2 class="sh">Per 100${res.drink ? 'ml' : 'g'}</h2><div class="list">${nutRows}</div>` : ''}
    ${ingRows ? `<h2 class="sh">Ingredients</h2><div class="list">${ingRows}</div>` : ''}
    ${addRows ? `<h2 class="sh">Additives</h2><div class="list">${addRows}</div>` : ''}
    <p class="prod-foot">${P.src === 'off' && P.code ? `Data from <a href="https://world.openfoodfacts.org/product/${encodeURIComponent(P.code)}" target="_blank" rel="noopener">Open Food Facts</a>. Something wrong or missing? You can fix it there.` : 'Scored from your label.'} Scores are a guide, not medical advice.</p>`;

  // wire up
  const body = $('#productBody');
  body.onclick = e => {
    const h = e.target.closest('[data-hit]'); if (h) { openHit(res.hits[+h.dataset.hit], P); return; }
    const ig = e.target.closest('[data-ing]'); if (ig) { openRow(res.rows[+ig.dataset.ing], P); return; }
    const ad = e.target.closest('[data-add]'); if (ad) { const a = res.adds[+ad.dataset.add]; openAdditive(a, res.hits.find(x => x.add === a.code), P); return; }
    const bo = e.target.closest('[data-bo]'); if (bo) { const it = betterItems[+bo.dataset.bo]; if (it) openProduct(it.P); return; }
  };
  const more = $('#moreLines'); if (more) more.onclick = () => { $('#restLines').hidden = false; more.remove(); };
  const tb = $('#takeBtn'); if (tb) tb.onclick = () => loadTake(P, res);
  const bb = $('#betterBtn'); if (bb) bb.onclick = () => loadBetter(P, res);
  const np = $('#noPhoto'); if (np) np.onclick = () => startPhoto(P.code, P);
  const nt = $('#noType'); if (nt) nt.onclick = () => typeIngredients(P.code, P);
  if (scored && settings.autoBetter && P.src === 'off' && P.cats.length) loadBetter(P, res);
}

/* ---------- vapes, pouches, snus and tobacco ---------- */
function renderNicotine(P, at) {
  const A = NIC.assess(P), T = A.T;
  $('#pushTitle').textContent = P.name; $('#product').scrollTop = 0;
  const own = P.ing ? LC.splitTop(LC.cleanIngredients(P.ing)) : [];
  const parts = own.length ? own : T.typical;
  const card = (lbl, txt) => `<div class="card"><span class="lbl">${lbl}</span><p>${esc(txt)}</p></div>`;
  const tk = takeCache[nicTakeKey(P)];
  $('#productBody').innerHTML = `
  <div class="slip-wrap"><div class="slip">
    <div class="slip-top"><span>${ICON_TROLLEY}TROLLIE</span><span>${esc(stamp(at || Date.now()))}</span></div>
    <div class="slip-id">
      <div style="flex:1;min-width:0"><h1 class="slip-name">${esc(P.name)}</h1><p class="slip-meta">${esc([P.brand, P.qty].filter(Boolean).join(' · ') || T.name)}</p></div>
      ${P.img ? `<img src="${esc(P.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
    </div>
    <div class="dash"></div>
    <div class="lines">${A.lines.map(l => `<div class="line"><span>${esc(l[0])}</span><span class="val ${l[2] ? 'bad' : ''}">${esc(l[1])}</span></div>`).join('')}</div>
    <div class="dash"></div>
    <div class="total"><b class="risk c${A.lv.g}">${esc(A.lv.v)}</b></div>
    <div class="meter" role="img" aria-label="${esc(A.lv.v)}">${[1, 2, 3, 4].map(k => `<i class="${k <= A.lv.g ? 's' + A.lv.g : ''}"></i>`).join('')}</div>
    <p class="sub-verdict" style="margin-top:0">${esc(A.sub)}</p>
    <div class="caps">${A.caps.map(c => `<span class="cap ${c[1]}">${esc(c[0])}</span>`).join('')}</div>
  </div></div>
  <h2 class="sh">Claude's take</h2><div id="takeBox">${tk ? takeHTML(tk) : nicTakeButton()}</div>
  <h2 class="sh">${own.length ? "What's in it" : 'What these usually contain'}</h2>
  <div class="list">${parts.map((x, i) => { const e = NIC.part(x); return `<button class="row" type="button" data-part="${i}"><span class="row-main"><span class="t" style="white-space:normal">${esc(x)}</span></span>${e && e.tier ? `<span class="dot s${e.tier + 1}"></span>` : ''}<span class="chev"></span></button>`; }).join('')}</div>
  <h2 class="sh">About ${T.name.toLowerCase().replace(/^(vape|nicotine pouch)$/, m => m === 'vape' ? 'vapes' : 'nicotine pouches')}</h2>
  ${card("How it's made", T.how)}${card('Known effects', T.effects)}${card('UK law', [...A.notes, T.law].filter((x, i, a) => !a.slice(0, i).includes(x)).join(' '))}
  <div class="list" style="margin-top:10px">
    ${P.nic.type === 'vape' ? `<a class="row" href="https://cms.mhra.gov.uk/ecig-new" target="_blank" rel="noopener"><span class="row-main wrap"><span class="t">Check it's registered</span><span class="s">Search the brand on the official MHRA list</span></span><span class="chev"></span></a>` : ''}
    <a class="row" href="https://www.nhs.uk/better-health/quit-smoking/" target="_blank" rel="noopener"><span class="row-main">NHS help to quit</span><span class="chev"></span></a>
    <button class="row" type="button" id="nicFix"><span class="row-main tint">Change the type or strength</span></button>
  </div>
  <p class="prod-foot">${P.src === 'opf' || P.src === 'off' ? `Product details from <a href="${P.src === 'opf' ? OPF : OFF}/product/${encodeURIComponent(P.code)}" target="_blank" rel="noopener">Open ${P.src === 'opf' ? 'Products' : 'Food'} Facts</a>. ` : ''}Risk levels compare these products with each other, using NHS and published evidence. They aren't food scores or medical advice.</p>`;
  $('#productBody').onclick = e => {
    const b = e.target.closest('[data-part]'); if (!b) return;
    const x = parts[+b.dataset.part], k = NIC.part(x);
    openExplain({ key: 'n:' + P.nic.type + ':' + (k ? k.title : x).toLowerCase(), title: k ? k.title : cap(x), sub: `In ${T.name.toLowerCase()}`, nic: T.name, full: x, points: 0,
      tierLabel: k ? [['Harmless', 'good'], ['Low concern', ''], ['Moderate concern', 'warn'], ['High concern', 'bad']][k.tier] : null, cards: k ? { what: k.what, how: k.how, effects: k.effects } : {}, ctx: P.name });
  };
  $('#nicFix').onclick = () => pickNicotine(P.code, P);
  const tb = $('#takeBtn'); if (tb) tb.onclick = () => loadNicTake(P);
}
const nicTakeKey = P => 'nic:' + [P.code || P.name, P.nic.type, P.nic.mg].join(':');
const nicTakeButton = () => takeButton().replace("How it's made, what to watch and a better pick", "What's in it, how strong it is and what to watch");
async function loadNicTake(P) {
  if (!settings.key) { showTab('settings'); toast('Add your Anthropic API key first'); return; }
  const box = $('#takeBox'); if (!box) return;
  box.innerHTML = `<div class="list"><div class="row">${spinner}<span class="row-main" style="color:var(--label2)">Claude is looking at it…</span></div></div>`;
  const A = NIC.assess(P), key = nicTakeKey(P);
  try {
    const text = await claude({ max: 900, system: NIC_SYSTEM, messages: [{ role: 'user', content:
      `Here is a product an adult just scanned, as JSON:\n${JSON.stringify({ name: P.name, brand: P.brand, details: Object.fromEntries(A.lines.map(l => [l[0], l[1]])), ingredients: P.ing.slice(0, 1500), flags: A.caps.map(c => c[0]), risk_level: A.lv.v, uk_law: A.T.law })}\n\nReply with ONLY this JSON:\n{"summary":"two sentences: what this is and how risky it is compared with smoking and with using nothing","processing":"two sentences on how it's made","concerns":[{"title":"short","detail":"one or two sentences, saying how strong the evidence is"}],"who":"who should avoid it, one sentence"}\nUse at most 4 concerns. If the strength is known, say how it compares with similar products. Use the uk_law text as given rather than your own knowledge of the law. Base it on the data given and don't invent ingredients.` }] });
    const t = parseJSON(text);
    if (!t || !t.summary) throw new Error("Claude's answer couldn't be read. Try again.");
    takeCache[key] = t; pruneCache(takeCache, 60); store.set('take', takeCache);
    const top = stack[stack.length - 1];
    if ($('#takeBox') && top && top.P === P) $('#takeBox').innerHTML = takeHTML(t);
  } catch (e) {
    const top = stack[stack.length - 1];
    if ($('#takeBox') && top && top.P === P) { $('#takeBox').innerHTML = nicTakeButton() + `<p class="foot" style="color:var(--ox)">${esc(claudeErr(e))}</p>`; $('#takeBtn').onclick = () => loadNicTake(P); }
  }
}
/* pick the type by hand: no API key needed */
function pickNicotine(code, P0) {
  openSheet(sheetHead('What is it?', 'Most "snus" sold in the UK is really a nicotine pouch') +
    `<div class="list">${NIC.ORDER.map(k => `<button class="row" type="button" data-nt="${k}"><span class="row-main">${esc(NIC.TYPES[k].name)}</span><span class="chev"></span></button>`).join('')}</div>`);
  $('#sheetBody').onclick = e => { const b = e.target.closest('[data-nt]'); if (b) { $('#sheetBody').onclick = null; nicDetails(code, b.dataset.nt, P0); } };
}
function nicDetails(code, type, P0) {
  const T = NIC.TYPES[type], ask = ['vape', 'pouch', 'nrt'].includes(type);
  const mg0 = P0 && P0.nic && P0.nic.type === type && P0.nic.mg != null ? P0.nic.mg : '';
  openSheet(sheetHead(T.name, ask ? 'Both are optional' : 'Optional') +
    `<form id="nicForm" class="stack"><input class="input" id="nicName" placeholder="Name or brand" aria-label="Name or brand" value="${esc(P0 ? P0.name : '')}" autocomplete="off">${ask ? `<input class="input" id="nicMg" inputmode="decimal" placeholder="Nicotine, ${esc(T.unit)}" aria-label="Nicotine, ${esc(T.unit)}" value="${esc(mg0)}" autocomplete="off">` : ''}<button class="pill-btn full" type="submit">Show result</button></form>`);
  $('#nicForm').addEventListener('submit', e => {
    e.preventDefault();
    const d = { mg: ask ? $('#nicMg').value.trim() : null };
    if (d.mg && !isFinite(parseFloat(d.mg.replace(',', '.')))) { toast('Type the strength as a number'); return; }
    const keep = P0 && P0.nic && P0.nic.type === type ? P0.nic : {};
    const P = NIC.make(LC.normalise({ code: code || '', product_name: $('#nicName').value.trim() || T.name, brands: P0 ? P0.brand : '', quantity: P0 ? P0.qty : '', image_front_small_url: P0 ? P0.img : '', ingredients_text: P0 ? P0.ing : '', src: P0 ? P0.src : 'manual' }), type, Object.assign({}, keep, d.mg ? { mg: d.mg, perGram: false } : ask ? { mg: null } : {}));
    closeSheet(); if (P0) stack.pop(); openProduct(P);
  });
}

/* Claude's take */
const takeKey = P => P.code || ('n:' + P.name + ':' + P.ing.length);
const takeButton = () => `<div class="list"><button class="row" type="button" id="takeBtn">${ICON_SPARK}<span class="row-main"><span class="t tint">Get Claude's take</span><span class="s">${settings.key ? 'How it\'s made, what to watch and a better pick' : 'Add your API key in Settings first'}</span></span></button></div>`;
function takeHTML(t) {
  const list = arr => `<ul>${arr.map(x => `<li>${typeof x === 'string' ? esc(x) : `<b>${esc(x.title)}</b>: ${esc(x.detail)}`}</li>`).join('')}</ul>`;
  return `<div class="take">
    <p>${esc(t.summary)}</p>
    ${t.origin ? `<p class="lbl">Where it's from</p><p>${esc(t.origin)}</p>` : ''}
    ${t.processing ? `<p class="lbl">How it's made</p><p>${esc(t.processing)}</p>` : ''}
    ${t.concerns && t.concerns.length ? `<p class="lbl">Worth knowing</p>${list(t.concerns)}` : ''}
    ${t.positives && t.positives.length ? `<p class="lbl">In its favour</p>${list(t.positives)}` : ''}
    ${t.who ? `<p class="lbl">Who should go easy</p><p>${esc(t.who)}</p>` : ''}
    ${t.swap ? `<p class="lbl">Look for instead</p><p>${esc(t.swap)}</p>` : ''}
    <p class="src">Written by Claude from this product's listed ingredients and nutrition. Not medical advice.</p>
  </div>`;
}
function brief(P, res) {
  return {
    name: P.name, brand: P.brand, quantity: P.qty,
    ingredients: LC.cleanIngredients(P.ing).slice(0, 1800),
    additives: res.adds.map(a => a.code + (a.name ? ' ' + a.name : '')),
    nova_group: P.nova || null, nutri_score: P.ns || null,
    per_100: Object.fromEntries(res.nut.map(n => [n.label, LC.fmt(n.v) + n.unit.trim()])),
    categories: P.cats.slice(-3).map(c => c.replace(/^\w\w:/, '')),
    origin: [...res.prov.from, ...res.prov.said].join(', ') || null, made_in: res.prov.made || null, packed_in: res.prov.packed || null, farming: res.prov.farming,
    how_natural: res.proc || null, fat_from_natural_animal_source: res.naturalFat,
    trollie_score: res.score, flagged: res.hits.slice(0, 10).map(h => h.label)
  };
}
async function loadTake(P, res) {
  if (!settings.key) { showTab('settings'); toast('Add your Anthropic API key first'); return; }
  const box = $('#takeBox'); if (!box) return;
  box.innerHTML = `<div class="list"><div class="row">${spinner}<span class="row-main" style="color:var(--label2)">Claude is reading the label…</span></div></div>`;
  try {
    const text = await claude({ max: 900, messages: [{ role: 'user', content:
      `Here is a product a shopper just scanned, as JSON:\n${JSON.stringify(brief(P, res))}\n\nWrite Trollie's take on it. Reply with ONLY this JSON:\n{"summary":"two sentences: what this is and an honest verdict","origin":"one sentence on where it or its main ingredients come from and how direct from the source it is, from the data given; say if the origin isn't listed","processing":"two or three sentences on how a product like this is typically made in a factory","concerns":[{"title":"short","detail":"one or two sentences, saying how strong the evidence is"}],"positives":["short point"],"who":"who should limit or avoid it, one sentence, or empty","swap":"what to look for in a better version of this kind of product, one sentence"}\nUse at most 4 concerns and 3 positives. Base everything on the data given; don't invent ingredients.` }] });
    const t = parseJSON(text);
    if (!t || !t.summary) throw new Error("Claude's answer couldn't be read. Try again.");
    takeCache[takeKey(P)] = t; pruneCache(takeCache, 60); store.set('take', takeCache);
    if ($('#takeBox')) $('#takeBox').innerHTML = takeHTML(t);
  } catch (e) {
    if ($('#takeBox')) { $('#takeBox').innerHTML = takeButton() + `<p class="foot" style="color:var(--ox)">${esc(claudeErr(e))}</p>`; $('#takeBtn').onclick = () => loadTake(P, res); }
  }
}
function pruneCache(obj, max) { const k = Object.keys(obj); if (k.length > max) k.slice(0, k.length - max).forEach(x => delete obj[x]); }

/* better options */
let betterItems = [];
const betterMem = {};
async function loadBetter(P, res) {
  const box = $('#betterBox'); if (!box) return;
  if (P.src !== 'off' || !P.cats.length) { box.innerHTML = `<p class="foot" style="margin-top:0">Better options need a product from the database with a category.</p>`; return; }
  box.innerHTML = `<div class="list"><div class="row">${spinner}<span class="row-main" style="color:var(--label2)">Comparing similar products…</span></div></div>`;
  const cats = P.cats.filter(c => /^en:/.test(c));
  let picks = [];
  try {
    for (let i = cats.length - 1; i >= Math.max(0, cats.length - 3); i--) {
      const cat = cats[i];
      let prods = betterMem[cat];
      if (!prods) { prods = await categoryProducts(cat); betterMem[cat] = prods; }
      const seen = new Set();
      const full = p => p.nutriments && p.nutriments['sugars_100g'] != null && p.nutriments['saturated-fat_100g'] != null;
      const scored = prods.filter(p => p.code !== P.code && (p.ingredients_text || p.ingredients_text_en) && (p.product_name || p.product_name_en) && (full(p) || !(P.n && P.n['sugars_100g'] != null)))
        .map(p => { const Q = LC.normalise(p); return { P: Q, res: LC.analyse(Q, settings.prefs) }; })
        .filter(x => x.res.judged && !x.res.ultra && !x.res.seed && x.res.score >= Math.max(50, res.score + 8) && !seen.has(x.P.name + x.P.brand) && seen.add(x.P.name + x.P.brand))
        .sort((a, b) => b.res.score - a.res.score);
      picks = scored.slice(0, 5);
      if (picks.length >= 3) break;
    }
  } catch (e) {
    if ($('#betterBox')) { $('#betterBox').innerHTML = `<div class="list"><button class="row" type="button" id="betterBtn">${ICON_SPARK}<span class="row-main"><span class="t tint">Find better options</span><span class="s">${esc(offErr(e))}</span></span></button></div>`; $('#betterBtn').onclick = () => loadBetter(P, res); }
    return;
  }
  if (!$('#betterBox')) return;
  betterItems = picks;
  $('#betterBox').innerHTML = picks.length
    ? `<div class="list">${picks.map((it, i) => productRow(it.P, it.res, `data-bo="${i}"`)).join('')}</div>`
    : `<p class="foot" style="margin-top:0">${res.score >= 80 ? 'This is already one of the best in its category.' : 'Nothing in this category avoids ultra-processing and seed oils and scores clearly better.'}</p>`;
}

/* ingredient & additive sheets */
function openHit(h, P) {
  if (h.add) openAdditive(LC.ADD[h.add] || { code: h.add, tier: -1, name: '', why: h.why }, h, P);
  else if (h.lib) openLib(h.lib, h, P);
}
function openRow(r, P) {
  const codes = [...r.d.codes];
  if (codes.length) {
    codes.sort((a, b) => ((LC.ADD[b] || { tier: 1.5 }).tier) - ((LC.ADD[a] || { tier: 1.5 }).tier));
    const a = LC.ADD[codes[0]] || { code: codes[0], tier: -1, name: '', why: '' };
    openAdditive(a, null, P); return;
  }
  const libs = [...r.d.lib].map(k => LC.LIB[k]).sort((a, b) => b.tier - a.tier);
  if (libs.length) { openLib(libs[0], null, P); return; }
  const name = r.text.replace(/\(.*$/, '').replace(/\d+(\.\d+)?\s*%/g, '').trim() || r.text;
  openExplain({ key: 'i:' + name.toLowerCase(), title: cap(name), sub: 'Ingredient', tierLabel: null, points: 0, cards: {}, ctx: P.name, full: r.text });
}
function openAdditive(a, hit, P) {
  const risk = a.tier < 0 ? ['Not rated', ''] : [['Harmless', 'good'], ['Low concern', ''], ['Moderate concern', 'warn'], ['High concern', 'bad']][a.tier];
  openExplain({ key: 'a:' + a.code, title: a.code, sub: a.name ? cap(a.name) : 'Food additive', tierLabel: risk, points: hit ? hit.p : 0, cards: { effects: a.why }, ctx: P.name, code: a.code, name: a.name });
}
function openLib(l, hit, P) {
  const risk = [['Worth knowing', ''], ['Low concern', ''], ['Moderate concern', 'warn'], ['High concern', 'bad']][l.tier];
  openExplain({ key: 'l:' + l.title.toLowerCase(), title: l.title, sub: 'Ingredient', tierLabel: risk, points: hit ? hit.p : 0, cards: { how: l.how, effects: l.concern }, ctx: P.name, name: l.title });
}
function openExplain(o) {
  const cached = explainCache[o.key];
  const c = Object.assign({}, o.cards, cached || {});
  const card = (lbl, txt) => txt ? `<div class="card"><span class="lbl">${lbl}</span><p>${esc(txt)}</p></div>` : '';
  const caps = [o.tierLabel ? `<span class="cap ${o.tierLabel[1]}">${esc(o.tierLabel[0])}</span>` : '', o.points ? `<span class="cap">−${o.points} points</span>` : '', cached && cached.verdict ? `<span class="cap ${{ fine: 'good', limit: 'warn', avoid: 'bad' }[cached.verdict] || ''}">${esc({ fine: o.nic ? 'Low concern' : 'Fine to eat', limit: 'Best limited', avoid: 'Worth avoiding' }[cached.verdict] || '')}</span>` : ''].join('');
  openSheet(sheetHead(o.title, o.sub) +
    (caps ? `<div class="caps" style="padding:0 4px 4px">${caps}</div>` : '') +
    `<div id="exCards">${card('What it is', c.what)}${card("How it's made", c.how)}${card('Possible effects', c.effects)}</div>` +
    (!c.what && !c.how && !c.effects ? `<p class="foot" style="margin:4px 4px 0">Tap below for what it is, how it's made and whether it's worth avoiding.</p>` : '') +
    (cached ? `<p class="foot" style="margin:10px 4px 0">Explained by Claude. Not medical advice.</p>` : `<div style="margin-top:16px"><button class="pill-btn full" type="button" id="exBtn">${ICON_SPARK.replace('class="sparkle"', 'class="sparkle" style="color:currentColor"')}Ask Claude about ${esc(o.title.length > 28 ? 'this' : o.title)}</button><p class="foot" id="exErr" style="margin:8px 4px 0"></p></div>`));
  const btn = $('#exBtn');
  if (btn) btn.onclick = async () => {
    if (!settings.key) { closeSheet(); showTab('settings'); toast('Add your Anthropic API key first'); return; }
    btn.disabled = true; btn.innerHTML = spinner.replace('class="spin"', 'class="spin" style="border-color:rgba(255,255,255,.4);border-top-color:#fff"') + 'Asking Claude…';
    try {
      const what = o.nic ? `"${o.full || o.title}"` : o.code ? `the food additive ${o.code}${o.name ? ' (' + o.name + ')' : ''}` : `the food ingredient "${o.full || o.name || o.title}"`;
      const where = o.nic ? `as used in this kind of product: ${o.nic}. Judge it by how it is taken in there (inhaled, smoked or held in the mouth), not by eating it` : `as found in UK food${o.ctx ? ', for example in ' + o.ctx : ''}`;
      const text = await claude({ max: 600, system: o.nic ? NIC_SYSTEM : SYSTEM, messages: [{ role: 'user', content: `Explain ${what} ${where}. Reply with ONLY this JSON:\n{"what":"what it is and why it's added, one or two sentences","how":"how it's made industrially, one or two sentences","effects":"possible side effects or health concerns and how strong the evidence is, one or two sentences; say so plainly if it's harmless","verdict":"fine|limit|avoid"}` }] });
      const j = parseJSON(text);
      if (!j || !(j.what || j.how || j.effects)) throw new Error("Claude's answer couldn't be read. Try again.");
      explainCache[o.key] = j; pruneCache(explainCache, 300); store.set('explain', explainCache);
      if ($('#exCards')) openExplain(o);
    } catch (e) {
      if ($('#exBtn')) { btn.disabled = false; btn.textContent = 'Try again'; $('#exErr').textContent = claudeErr(e); $('#exErr').style.color = 'var(--ox)'; }
    }
  };
}

/* manual & photo entry */
function typeIngredients(code, P0) {
  openSheet(sheetHead('Type the ingredients', 'Copy them from the back of the pack') +
    `<form id="tiForm" class="stack"><input class="input" id="tiName" placeholder="Product name" value="${esc(P0 ? P0.name : '')}" autocomplete="off"><textarea class="input" id="tiIng" placeholder="Wheat flour, sugar, palm oil, emulsifier (E471)…"></textarea><button class="pill-btn full" type="submit">Score it</button></form>`);
  $('#tiForm').addEventListener('submit', e => {
    e.preventDefault(); const ing = $('#tiIng').value.trim();
    if (!ing) { toast('Type the ingredients first'); return; }
    const P = LC.normalise({ code: code || '', product_name: $('#tiName').value.trim() || 'Your product', ingredients_text: ing, src: 'manual' });
    closeSheet(); openProduct(P);
  });
}
let shots = [], photoCode = '', photoBase = null;
function startPhoto(code, P0) {
  if (!settings.key) { showTab('settings'); toast('Add your Anthropic API key to read labels'); return; }
  shots = []; photoCode = code || ''; photoBase = P0 || null;
  $('#photoIn').value = ''; $('#photoIn').click();
}
$('#photoIn').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { shots.push(await shrink(f)); } catch (err) { toast("Couldn't read that photo"); return; }
  photoSheet();
});
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}
function photoSheet() {
  openSheet(sheetHead('Label photos', 'Ingredients and nutrition, or the strength and warnings on a vape, pouch or tobacco pack') +
    `<div class="shots">${shots.map((s, i) => `<img src="${s}" alt="Photo ${i + 1}">`).join('')}</div>
     <div class="stack">${shots.length < 3 ? `<button class="pill-btn full grey" type="button" id="phAdd">Add another photo</button>` : ''}<button class="pill-btn full" type="button" id="phGo">Read the label</button></div><p class="foot" id="phErr" style="margin:8px 4px 0"></p>`, () => {});
  const add = $('#phAdd'); if (add) add.onclick = () => { $('#photoIn').click(); };
  $('#phGo').onclick = readLabel;
}
async function readLabel() {
  const btn = $('#phGo'); btn.disabled = true; btn.innerHTML = spinner.replace('class="spin"', 'class="spin" style="border-color:rgba(255,255,255,.4);border-top-color:#fff"') + 'Reading…';
  try {
    const content = shots.map(s => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: s.split(',')[1] } }));
    content.push({ type: 'text', text: `These are photos of a product's packaging. First decide what it is: "food" (or drink), "nicotine" (vape, e-liquid, nicotine pouch, snus, tobacco, stop-smoking product) or "other". Transcribe the ingredients list exactly as printed (translate into English if needed) and read the nutrition table if one is shown. Reply with ONLY this JSON:\n{"kind":"food","product":"product name","brand":"brand or empty","quantity":"pack size or empty","ingredients":"the full ingredients list as one string keeping brackets and percentages, or empty if none is readable","origin":"origin of the product or its main ingredients as printed, e.g. British pork, Produced in Ireland, or empty","drink":false,"per100":{"energy-kcal_100g":null,"fat_100g":null,"saturated-fat_100g":null,"sugars_100g":null,"fiber_100g":null,"proteins_100g":null,"salt_100g":null}}\nUse numbers per 100g or 100ml, or null when not shown. Only if kind is "nicotine", also add "nicotine":{"type":"vape|pouch|snus|cigarettes|smoking|heated|smokeless|nrt","mg":null,"per_gram":false,"ml":null,"tank_ml":null,"count":null,"flavour":"","disposable":false}. There, "smoking" means rolling tobacco, cigars, pipe or shisha; "snus" only if it contains tobacco, otherwise "pouch"; mg is mg/ml for a vape (2% is 20) and mg per pouch for pouches, or mg/g with per_gram true if only that is printed; ml is the total liquid; count is how many are in the pack; disposable is true only for a single-use vape that can't be refilled or recharged. Use null for anything not printed on the pack.` });
    const text = await claude({ max: 1500, messages: [{ role: 'user', content }] });
    const j = parseJSON(text);
    if (j && j.kind === 'nicotine') {
      const d = j.nicotine || {};
      if (!NIC.TYPES[d.type]) throw new Error("Couldn't tell what kind of product that is. Try a photo of the front of the pack.");
      const P = NIC.make(LC.normalise({ code: photoCode, product_name: j.product || (photoBase && photoBase.name) || NIC.TYPES[d.type].name, brands: j.brand || '', quantity: j.quantity || '', ingredients_text: j.ingredients || '', src: 'photo' }), d.type, { mg: d.mg, perGram: d.per_gram, ml: d.ml, tank: d.tank_ml, count: d.count, flavour: d.flavour, disposable: d.disposable });
      closeSheet(); openProduct(P); return;
    }
    if (j && j.kind === 'other') throw new Error("That doesn't look like food, a vape, a pouch or tobacco.");
    if (!j || (!j.ingredients && !Object.values(j.per100 || {}).some(v => v != null))) throw new Error("Couldn't find an ingredients list. Try a closer, flatter photo.");
    const n = {}; Object.entries(j.per100 || {}).forEach(([k, v]) => { if (v != null && isFinite(+v)) n[k] = +v; });
    const P = LC.normalise({ code: photoCode, product_name: j.product || (photoBase && photoBase.name) || 'Your product', brands: j.brand || (photoBase && photoBase.brand) || '', quantity: j.quantity || '', ingredients_text: j.ingredients || '', origins: j.origin || '', nutriments: n, categories_hierarchy: j.drink ? ['en:beverages'] : [], src: 'photo' });
    closeSheet(); openProduct(P);
  } catch (e) {
    if ($('#phGo')) { btn.disabled = false; btn.textContent = 'Try again'; $('#phErr').textContent = e.message && !/^[a-z]+$/.test(e.message) ? e.message : claudeErr(e); $('#phErr').style.color = 'var(--ox)'; }
  }
}

/* share */
$('#share').addEventListener('click', async () => {
  const top = stack[stack.length - 1]; if (!top || !top.P) return;
  const res = LC.analyse(top.P, settings.prefs), g = gradeOf(res.score), b = badge(top.P);
  const text = top.P.nic || !b.ok ? `${top.P.name}: ${b.v.toLowerCase()}, on Trollie.` : `${top.P.name}${top.P.brand ? ' (' + top.P.brand + ')' : ''}: ${res.score}/100, ${g.v.toLowerCase()}, on Trollie.`;
  try { if (navigator.share) await navigator.share({ title: 'Trollie', text }); else { await navigator.clipboard.writeText(text); toast('Copied'); } } catch (e) {}
});

/* ---------- recent & history ---------- */
function renderRecent() {
  const items = history.slice(0, 3);
  $('#recentCard').hidden = !items.length;
  $('#recentList').innerHTML = items.map((h, i) => {
    const b = badge(h.P);
    return `<button class="row" type="button" data-rec="${i}">${tileHTML(b, 'width:44px;height:44px;border-radius:12px;font-size:18px')}<span class="row-main"><span class="t" style="font-weight:600">${esc(h.P.name)}</span><span class="s">${esc(b.v)} · ${esc(when(h.at))}</span></span></button>`;
  }).join('');
}
$('#recentList').addEventListener('click', e => { const b = e.target.closest('[data-rec]'); if (b) { const h = history[+b.dataset.rec]; stack = []; showProductShell(); stack.push({ P: h.P, at: h.at }); renderProduct(h.P, h.at); } });
let histEditing = false;
function renderHistory() {
  const body = $('#histBody');
  $('#histEdit').hidden = !history.length;
  $('#histEdit').textContent = histEditing ? 'Done' : 'Edit';
  if (!history.length) { body.innerHTML = `<div class="empty" style="padding-top:80px">${ICON_TROLLEY.replace('<svg', '<svg style="color:var(--label3)"')}<h2>Nothing scanned yet</h2><p>Everything you scan shows up here, newest first.</p></div>`; return; }
  body.innerHTML = `<div class="list">${history.map((h, i) => {
    const b = badge(h.P);
    return `<div class="hrow">${histEditing ? `<button type="button" data-del="${i}" aria-label="Delete ${esc(h.P.name)}" style="width:44px;height:44px;margin-left:8px;display:grid;place-items:center;flex:none"><span style="width:22px;height:22px;border-radius:11px;background:#FF3B30;display:grid;place-items:center"><span style="width:10px;height:2px;background:#fff;border-radius:1px"></span></span></button>` : ''}<button class="row lead" type="button" data-hist="${i}" style="flex:1">${tileHTML(b)}<span class="row-main"><span class="t">${esc(h.P.name)}</span><span class="s">${esc([h.P.brand, b.v].filter(Boolean).join(' · '))}</span></span><span class="row-detail" style="font-size:15px">${esc(when(h.at))}</span></button></div>`;
  }).join('')}</div>`;
}
$('#histEdit').addEventListener('click', () => { histEditing = !histEditing; renderHistory(); });
$('#histBody').addEventListener('click', e => {
  const d = e.target.closest('[data-del]'); if (d) { history.splice(+d.dataset.del, 1); saveHistory(); if (!history.length) histEditing = false; renderHistory(); return; }
  const b = e.target.closest('[data-hist]'); if (b && !histEditing) { const h = history[+b.dataset.hist]; stack = []; showProductShell(); stack.push({ P: h.P, at: h.at }); renderProduct(h.P, h.at); }
});

/* ---------- ask ---------- */
let thread = DEMO ? [] : store.get('ask', []);
const SUGG = ['How is margarine actually made?', 'Are seed oils really bad for you?', "What's the least processed sliced bread in UK supermarkets?", 'Is aspartame safe to drink every day?'];
function md(t) {
  const inline = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>');
  let html = '', list = null;
  const close = () => { if (list) { html += `</${list}>`; list = null; } };
  for (const raw of esc(t).split('\n')) {
    const l = raw.trim(); let m;
    if (!l) { close(); continue; }
    if ((m = l.match(/^[-•*]\s+(.*)/))) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += `<li>${inline(m[1])}</li>`; continue; }
    if ((m = l.match(/^\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += `<li>${inline(m[1])}</li>`; continue; }
    close();
    if ((m = l.match(/^#{1,4}\s+(.*)/))) { html += `<h4>${inline(m[1])}</h4>`; continue; }
    html += `<p>${inline(l)}</p>`;
  }
  close(); return html;
}
function renderAsk(pending) {
  $('#askClear').hidden = !thread.length;
  const box = $('#askThread');
  if (!thread.length && !pending) {
    box.innerHTML = `<p class="foot" style="margin:0 4px 6px;font-size:15px;line-height:20px">How something's made, whether an ingredient is worth avoiding, what to buy instead.</p><div class="sugg">${SUGG.map(s => `<button type="button" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>`;
    return;
  }
  box.innerHTML = thread.map(m => m.role === 'user' ? `<div class="q">${esc(m.content)}</div>` : `<div class="a">${md(m.content)}</div>`).join('') +
    (pending ? `<div class="a" style="display:flex;gap:10px;align-items:center;color:var(--label2)">${spinner}Thinking…</div>` : '');
  requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
}
$('#askThread').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) { $('#askIn').value = b.dataset.q; sendAsk(); } });
$('#askForm').addEventListener('submit', e => { e.preventDefault(); sendAsk(); });
$('#askIn').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); sendAsk(); } });
$('#askIn').addEventListener('input', () => { const t = $('#askIn'); t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; });
$('#askClear').addEventListener('click', () => { thread = []; store.set('ask', thread); renderAsk(); });
async function sendAsk() {
  const t = $('#askIn'), q = t.value.trim(); if (!q) return;
  if (!settings.key) { showTab('settings'); toast('Add your Anthropic API key first'); return; }
  t.value = ''; t.style.height = 'auto'; t.blur();
  thread.push({ role: 'user', content: q }); renderAsk(true);
  $('#askSend').disabled = true;
  try {
    const a = await claude({ max: 1000, system: SYSTEM + ' Answer in under 200 words unless asked for more. Use short paragraphs or a short list. Recommend kinds of products rather than inventing specific brands or prices.', messages: thread.slice(-12) });
    thread.push({ role: 'assistant', content: a.trim() || '(No answer)' });
  } catch (e) {
    thread.pop(); t.value = q;
    toast(claudeErr(e));
  }
  $('#askSend').disabled = false;
  thread = thread.slice(-30); if (!DEMO) store.set('ask', thread);
  renderAsk();
}

/* ---------- settings ---------- */
function renderSettings() {
  $('#keyIn').value = settings.key;
  $('#copyKey').hidden = !settings.key;
  $$('#modelSeg button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.model === settings.model)));
  $('#keyStatus').textContent = '';
  $('#prefList').innerHTML = Object.entries(LC.PREF_LABELS).map(([k, label]) =>
    `<label class="row"><span class="row-main">${esc(label)}</span><input class="switch" type="checkbox" data-pref="${k}" ${settings.prefs[k] ? 'checked' : ''}></label>`).join('');
  $('#autoBetter').checked = !!settings.autoBetter;
  $('#liveScan').checked = settings.scanMode === 'live';
}
$('#keyIn').addEventListener('change', () => { settings.key = $('#keyIn').value.trim(); saveSettings(); $('#keyStatus').textContent = settings.key ? 'Saved' : ''; });
$('#modelSeg').addEventListener('click', e => { const b = e.target.closest('[data-model]'); if (!b) return; settings.model = b.dataset.model; saveSettings(); renderSettings(); });
$('#prefList').addEventListener('change', e => { const c = e.target.closest('[data-pref]'); if (!c) return; settings.prefs[c.dataset.pref] = c.checked; saveSettings(); });
$('#autoBetter').addEventListener('change', e => { settings.autoBetter = e.target.checked; saveSettings(); });
$('#liveScan').addEventListener('change', e => { settings.scanMode = e.target.checked ? 'live' : 'photo'; saveSettings(); if (!e.target.checked) { liveThisSession = false; stopCamera(); } });
$('#copyKey').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(settings.key); toast('Key copied. Now open Trollie and tap Paste key.'); }
  catch (e) { toast("Couldn't copy. Tap and hold the key field instead."); }
});
$('#pasteKey').addEventListener('click', async () => {
  let t = '';
  try { t = (await navigator.clipboard.readText()).trim(); } catch (e) { toast('Tap and hold the key field, then Paste'); $('#keyIn').focus(); return; }
  if (!/^sk-ant-/.test(t)) { toast("That doesn't look like an Anthropic key"); return; }
  settings.key = t; saveSettings(); $('#keyIn').value = t; $('#testKey').click();
});
$('#testKey').addEventListener('click', async () => {
  settings.key = $('#keyIn').value.trim(); saveSettings();
  const st = $('#keyStatus'); st.innerHTML = spinner;
  try { await claude({ max: 5, messages: [{ role: 'user', content: 'Reply with OK.' }] }); st.textContent = 'Working'; st.style.color = 'var(--tint)'; }
  catch (e) { st.textContent = e.message === 'nokey' ? 'No key yet' : e.message === 'badkey' ? 'Not accepted' : 'Error'; st.style.color = 'var(--ox)'; toast(claudeErr(e)); }
});
$('#clearHist').addEventListener('click', () => {
  openSheet(sheetHead('Clear history?', 'This removes every scan from this phone.') + `<div class="stack"><button class="pill-btn full" type="button" id="doClear" style="background:#D7372B">Clear history</button></div>`);
  $('#doClear').onclick = () => { history = []; saveHistory(); closeSheet(); toast('History cleared'); };
});
$('#howScore').addEventListener('click', () => {
  openSheet(sheetHead('How scores work', 'Every food starts at 100') + `
    <div class="card"><span class="lbl">Processing</span><p>Ultra-processed −60, processed −25. If the ingredients give away ultra-processing, it counts even when the database disagrees.</p></div>
    <div class="card"><span class="lbl">Seed oils</span><p>−60 as the main ingredient, −40 in the top three, −30 anywhere else. "Vegetable oil" that doesn't say which counts too. Palm oil −15.</p></div>
    <div class="card"><span class="lbl">Additives</span><p>High concern −25, moderate −12, low −5, harmless 0. Ratings follow regulators' decisions and published research.</p></div>
    <div class="card"><span class="lbl">Made in odd ways</span><p>Hydrogenated fat, mechanically separated meat and smoke flavouring −25; glucose-fructose syrup and maltodextrin −10; flavourings and modified starch −4.</p></div>
    <div class="card"><span class="lbl">Nutrition</span><p>UK traffic-light limits per 100g. High sugar −14, high saturated fat −10, high salt −10, high fat −6; medium levels lose less. Drinks use the drink limits.</p></div>
    <div class="card"><span class="lbl">Bonuses</span><p>High fibre +5, organic +4, but never for ultra-processed food or anything with seed oil.</p></div>
    <div class="card"><span class="lbl">Grades</span><p>80 and up Clean · 60 Decent · 40 Mixed · 20 Poor · below 20 Avoid. With no ingredients listed, there's no score.</p></div>
    <div class="card"><span class="lbl">Vapes, pouches and tobacco</span><p>These get a risk level instead of a score, comparing them with each other. Pouches over 6 mg are marked strong and over 12 mg very strong. Those two cut-offs are Trollie's own, as the UK has no official ones.</p></div>`);
});

/* ---------- start ---------- */
/* Updates: an installed iPhone app resumes instead of reloading, so check for a new version whenever it comes back to the front
   and reload into it. Bump VERSION here and in version.json together on every release. */
const VERSION = '1.2';
$('#appVersion').textContent = VERSION;
let updateReady = false;
// reload at most once every two minutes for the same new version, so a slow server can never cause a reload loop
const applyUpdate = () => {
  if (!updateReady || productOpen() || !$('#scrim').hidden) return;
  const last = store.get('reloadFor', {});
  if (last.v === updateReady && Date.now() - last.at < 120000) return;
  store.set('reloadFor', { v: updateReady, at: Date.now() });
  location.reload();
};
async function checkUpdate() {
  if (DEMO || location.protocol !== 'https:') return;
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const j = await r.json();
    if (j.version && j.version !== VERSION) {
      updateReady = j.version;
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update().catch(() => {});
      applyUpdate();
    }
  } catch (e) {}
}
if ('serviceWorker' in navigator && location.protocol === 'https:' && !DEMO) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
checkUpdate();
window.addEventListener('pageshow', () => { if (currentTab === 'scan' && !productOpen() && !document.hidden) enterScan(); });

/* demo screens (only with #demo… in the address, for previews) */
function demo() {
  const P = LC.normalise({ code: '5012345678900', product_name: 'Milk chocolate digestives', brands: 'Sample', quantity: '300 g',
    ingredients_text_en: 'Flour (Wheat Flour, Calcium Carbonate, Iron, Niacin, Thiamin), Milk Chocolate (30%) [Sugar, Cocoa Butter, Cocoa Mass, Dried Skimmed Milk, Dried Whey (Milk), Butter Oil (Milk), Vegetable Fat (Palm, Shea), Emulsifiers (Soya Lecithin, E476), Natural Flavouring], Vegetable Oil (Palm), Wholemeal Wheat Flour (12%), Sugar, Glucose-Fructose Syrup, Raising Agents (Sodium Bicarbonate, Malic Acid, Ammonium Bicarbonate), Salt',
    additives_tags: ['en:e322', 'en:e476', 'en:e500', 'en:e296', 'en:e503'], nova_group: 4, nutriscore_grade: 'e',
    nutriments: { 'sugars_100g': 28.5, 'saturated-fat_100g': 12.4, 'salt_100g': 0.9, 'fat_100g': 24, 'energy-kcal_100g': 488, 'fiber_100g': 2.8, 'proteins_100g': 6.6 },
    categories_hierarchy: ['en:snacks', 'en:biscuits'], allergens_tags: ['en:gluten', 'en:milk', 'en:soybeans'], ingredients_analysis_tags: ['en:palm-oil', 'en:non-vegan'] });
  const Y = LC.normalise({ code: '5000000000001', product_name: 'Greek yoghurt', brands: 'Sample', ingredients_text: 'Milk, Cream, Live cultures', nutriments: { sugars_100g: 3.8, 'saturated-fat_100g': 6.5, salt_100g: 0.1, fat_100g: 10 } });
  settings.prefs = { vegan: true, palm: true };
  history = [{ P, at: Date.now() - 120000 }, { P: Y, at: Date.now() - 26 * 3600e3 }];
  settings.autoBetter = false;
  const V = NIC.make(LC.normalise({ code: '5000000000002', product_name: 'Berry ice pod kit', brands: 'Sample', ingredients_text: 'Propylene glycol, Vegetable glycerine, Nicotine, Benzoic acid, Flavourings, Sucralose', src: 'photo' }), 'vape', { mg: 20, ml: 2, flavour: 'Berry ice' });
  const N = NIC.make(LC.normalise({ code: '5000000000003', product_name: 'Cool mint pouches', brands: 'Sample', src: 'manual' }), 'pouch', { mg: 14, count: 20, flavour: 'Cool mint' });
  history.splice(1, 0, { P: V, at: Date.now() - 3600e3 });
  if (DEMO === 'demo-vape' || DEMO === 'demo-pouch') { const Q = DEMO === 'demo-vape' ? V : N; showTab('scan'); stack = [{ P: Q, at: Date.now() }]; showProductShell(); renderProduct(Q, Date.now()); return; }
  if (DEMO === 'demo-natural') { const C = LC.normalise({ code: '5000000000004', product_name: 'Mature cheddar', brands: 'Sample', quantity: '350 g', ingredients_text: "Pasteurised British cows' milk, salt, starter cultures, vegetarian rennet", nova_group: 3, origins_tags: ['en:united-kingdom'], emb_codes: 'UK DY001 EC', labels_tags: ['en:red-tractor'], nutriments: { fat_100g: 34.9, 'saturated-fat_100g': 21.7, salt_100g: 1.8, sugars_100g: 0.1, proteins_100g: 25.4, 'energy-kcal_100g': 416 }, categories_hierarchy: ['en:dairies', 'en:cheeses'] }); showTab('scan'); stack = [{ P: C, at: Date.now() }]; showProductShell(); renderProduct(C, Date.now()); return; }
  if (DEMO === 'demo-notfound') { showTab('scan'); renderNotFound('5012345678900'); return; }
  if (DEMO === 'demo-scan') { showTab('scan'); return; }
  if (DEMO === 'demo-photo') { showTab('scan'); showPhotoMode(); return; }
  if (DEMO === 'demo-history') { showTab('history'); return; }
  if (DEMO === 'demo-settings') { showTab('settings'); return; }
  if (DEMO === 'demo-ask') { thread = [{ role: 'user', content: 'Are seed oils really bad for you?' }, { role: 'assistant', content: 'Probably not, for most people.\n\n- **The worry**: they are high in omega-6 fats and are refined with heat and solvents.\n- **The evidence**: large trials find that swapping butter for them tends to *lower* heart risk.\n\nThe real issue is that they turn up mostly in ultra-processed food.' }]; showTab('ask'); return; }
  showTab('scan'); stack = [{ P, at: Date.now() }]; showProductShell(); renderProduct(P, Date.now());
  if (DEMO === 'demo-ingredient') openAdditive(LC.ADD.E476, { p: 9 }, P);
}
if (DEMO) demo(); else showTab('scan');
})();
