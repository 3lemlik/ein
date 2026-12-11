/* عين ستوديو · المحرر — تايم لاين، موشن، تعديل فيديو، ترجمة تلقائية
   تصميم وبرمجة علي مالك */
'use strict';
(function () {
const ASPECTS = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '16:9': [1920, 1080] };
const FONTS = { h: ['800', 'Alexandria'], l: ['300', 'Alexandria'], m: ['500', 'Alexandria'], q: ['400', '"Scheherazade New"'], b: ['600', '"IBM Plex Sans Arabic"'] };
const FONT_NAMES = { h: 'عريض', l: 'خفيف', m: 'متوسط', q: 'آيات (شهرزاد)', b: 'شرح' };
const ANIMS = { none: 'بدون', fade: 'ظهور ناعم', up: 'يطلع لفوگ', down: 'ينزل', right: 'من اليمين', left: 'من اليسار', pop: 'يكبر', zoom: 'زوم', blur: 'ضباب', type: 'كتابة حرف حرف', draw: 'رسم (للشعار)' };
const LOOPS = { none: 'بدون', pulse: 'نبض', float: 'طفو', spin: 'دوران', shake: 'اهتزاز' };
const TRANS = { none: 'بدون', fade: 'دمج', black: 'عبر الأسود', slide: 'سحب', up: 'لفوگ', zoom: 'زوم', blur: 'ضباب', wipe: 'مسح' };
const PRESETS = { none: ['بدون', {}], warm: ['دافئ', { sat: 115, hue: -8, bright: 104 }], cold: ['بارد', { sat: 90, hue: 12, bright: 100 }], bw: ['أبيض وأسود', { sat: 0, contrast: 115 }], cine: ['سينمائي', { contrast: 118, sat: 85, bright: 94 }], fade: ['باهت', { contrast: 85, bright: 108, sat: 80 }], vivid: ['حيوي', { sat: 140, contrast: 110 }] };
const KCOL = { scene: '#3E5C8A', video: '#1F6F55', image: '#2B5C7A', text: '#6B4E9B', shape: '#7A5A2B', logo: '#1DB57E', audio: '#8A3B55' };

const E = { proj: null, assets: {}, media: {}, sel: null, t: 0, playing: false, pps: 60, undo: [], redo: [], actx: null, master: null, dest: null, exporting: false };
let cv, ctx, raf = 0, saveT = 0, needDraw = true;
const $e = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const easeIO = x => { x = clamp(x, 0, 1); return x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
const easeOut = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const escH = s => String(s ?? '').replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

/* ---------------- storage ---------------- */
const IDB = {
  db: null,
  open() { return new Promise((res, rej) => { if (this.db) return res(this.db); const r = indexedDB.open('ein-editor', 1); r.onupgradeneeded = () => { r.result.createObjectStore('projects', { keyPath: 'id' }); r.result.createObjectStore('assets', { keyPath: 'id' }); }; r.onsuccess = () => { this.db = r.result; res(this.db); }; r.onerror = () => rej(r.error); }); },
  async op(store, mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction(store, mode), s = t.objectStore(store); const q = fn(s); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); },
  put(st, o) { return this.op(st, 'readwrite', s => s.put(o)); }, get(st, id) { return this.op(st, 'readonly', s => s.get(id)); },
  del(st, id) { return this.op(st, 'readwrite', s => s.delete(id)); }, all(st) { return this.op(st, 'readonly', s => s.getAll()); }
};
function newProject(aspect = '9:16') { const [w, h] = ASPECTS[aspect]; return { id: uid(), name: 'مشروع ' + new Date().toLocaleDateString('ar-IQ'), aspect, w, h, bg: '#0A0C0B', clips: [], updated: Date.now() }; }
function scheduleSave() { clearTimeout(saveT); const st = $e('#edSaved'); if (st) st.textContent = 'دا يحفظ...'; saveT = setTimeout(async () => { if (!E.proj) return; E.proj.updated = Date.now();
  try { await IDB.put('projects', JSON.parse(JSON.stringify(E.proj))); await IDB.put('projects', { id: 'hist_' + E.proj.id, hist: E.undo.slice(-40), redo: E.redo.slice(-40), updated: 0 }); localStorage.setItem('ein_lastproj', E.proj.id);
    if (st) st.textContent = 'انحفظ ' + new Date().toLocaleTimeString('ar-IQ', { hour: 'numeric', minute: '2-digit' }); } catch (e) { if (st) st.textContent = 'ما انحفظ!'; } if (binTab() === 'hist') renderBin(); }, 600); }
let actLabel = '';
const lbl = l => { actLabel = l; };
function commit(label) { E.undo.push({ s: snapP(), l: label || actLabel || 'تعديل', t: Date.now() }); actLabel = ''; if (E.undo.length > 60) E.undo.shift(); E.redo = []; }
const stOf = x => typeof x === 'string' ? x : x.s;
const snapP = () => JSON.stringify(Object.assign({}, E.proj, { versions: undefined }));
function restoreP(str) { const vs = E.proj && E.proj.versions; E.proj = JSON.parse(str); if (vs) E.proj.versions = vs; }
function changed() { layoutMain(); renderTimeline(); renderProps(); needDraw = true; scheduleSave(); }
function undo() { if (!E.undo.length) return; const u = E.undo.pop(); E.redo.push({ s: snapP(), l: u.l, t: Date.now() }); restoreP(stOf(u)); afterLoad(); scheduleSave(); }
function redo() { if (!E.redo.length) return; const r = E.redo.pop(); E.undo.push({ s: snapP(), l: r.l, t: Date.now() }); restoreP(stOf(r)); afterLoad(); scheduleSave(); }

/* ---------------- assets & media ---------------- */
async function addAsset(blob, name) {
  const type = blob.type.startsWith('video') ? 'video' : blob.type.startsWith('audio') ? 'audio' : 'image';
  const a = { id: uid(), type, name: name || type, blob, mime: blob.type };
  await IDB.put('assets', a).catch(() => { });
  await loadAsset(a); if (E.proj) { (E.proj.assets = E.proj.assets || []).push(a.id); scheduleSave(); } setTimeout(renderBin, 50); return E.assets[a.id];
}
function loadAsset(a) {
  return new Promise(res => {
    const url = URL.createObjectURL(a.blob); const o = { ...a, url, dur: 5, w: 0, h: 0 }; E.assets[a.id] = o;
    if (a.type === 'image') { const im = new Image(); im.onload = () => { o.w = im.naturalWidth; o.h = im.naturalHeight; o.img = im; res(o); }; im.onerror = () => res(o); im.src = url; }
    else { const el = document.createElement(a.type === 'video' ? 'video' : 'audio'); el.preload = 'metadata'; el.muted = true; el.playsInline = true; el.onloadedmetadata = () => { o.dur = el.duration || 5; o.w = el.videoWidth || 0; o.h = el.videoHeight || 0; res(o); }; el.onerror = () => res(o); el.src = url; }
  });
}
function ensureAudio() {
  if (E.actx) return; const AC = window.AudioContext || window.webkitAudioContext; E.actx = new AC();
  E.master = E.actx.createGain(); E.dest = E.actx.createMediaStreamDestination(); E.master.connect(E.actx.destination); E.master.connect(E.dest);
}
function clipMedia(c) { // one media element per clip
  let m = E.media[c.id]; const a = E.assets[c.src]; if (!a || (a.type !== 'video' && a.type !== 'audio')) return null;
  if (m && m.src === a.url) return m;
  const el = document.createElement(a.type); el.src = a.url; el.preload = 'auto'; el.playsInline = true; el.crossOrigin = 'anonymous';
  el.addEventListener('seeked', () => { needDraw = true; }); el.addEventListener('loadeddata', () => { needDraw = true; });
  m = E.media[c.id] = { el, src: a.url, gain: null };
  if (E.actx) attachGain(m); else el.muted = true;
  return m;
}
function attachGain(m) { if (m.gain || !E.actx) return; try { const s = E.actx.createMediaElementSource(m.el); m.gain = E.actx.createGain(); s.connect(m.gain).connect(E.master); m.el.muted = false; } catch (e) { m.el.muted = false; } }

/* ---------------- model helpers ---------------- */
const isVis = c => c.kind !== 'audio';
const mainClips = () => E.proj.clips.filter(c => c.track === 0).sort((a, b) => a.order - b.order);
function layoutMain() { let t = 0; mainClips().forEach((c, i) => { const td = i ? Math.min(c.trans?.dur || 0, c.dur * .5) : 0; c.start = Math.max(0, t - (c.trans && c.trans.type !== 'none' ? td : 0)); t = c.start + c.dur; }); }
function projDur() { return Math.max(1, ...E.proj.clips.map(c => c.start + c.dur)); }
function baseClip(kind, extra) {
  return Object.assign({ id: uid(), kind, track: 1, order: 0, start: E.t, dur: 4, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0, muted: false, name: '',
    tf: { x: 0, y: 0, scale: 1, rot: 0, opacity: 1 }, kf: [], anim: { in: 'fade', out: 'fade', dur: .5, loop: 'none' }, filter: { preset: 'none', bright: 100, contrast: 100, sat: 100, hue: 0, blur: 0 },
    fit: 'cover', zoom: { type: 'none', amt: .15 }, trans: { type: 'none', dur: .5 } }, extra);
}
function freeTrack(start, dur, audio) {
  const base = audio ? 100 : 1; for (let tr = base; tr < base + 30; tr++) { const busy = E.proj.clips.some(c => c.track === tr && c.start < start + dur && start < c.start + c.dur); if (!busy) return tr; } return base;
}
function addClip(c) { commit('إضافة ' + ({ scene: 'مشهد', video: 'فيديو', image: 'صورة', text: 'نص', shape: 'شكل', logo: 'شعار', audio: 'صوت' }[c.kind] || '')); if (c.track === 0) { c.order = (Math.max(-1, ...mainClips().map(x => x.order)) + 1); } else if (c.track !== -1) { c.track = freeTrack(c.start, c.dur, c.kind === 'audio'); } E.proj.clips.push(c); E.sel = c.id; changed(); }
const selClip = () => E.proj && E.proj.clips.find(c => c.id === E.sel);

/* ---------------- transform / animation ---------------- */
function kfValue(c, key, lt) {
  const ks = c.kf.filter(k => key in k.v).sort((a, b) => a.t - b.t); if (!ks.length) return c.tf[key];
  if (lt <= ks[0].t) return ks[0].v[key]; const last = ks[ks.length - 1]; if (lt >= last.t) return last.v[key];
  for (let i = 0; i < ks.length - 1; i++) { const a = ks[i], b = ks[i + 1]; if (lt >= a.t && lt <= b.t) { const k = easeIO((lt - a.t) / (b.t - a.t || 1)); return a.v[key] + (b.v[key] - a.v[key]) * k; } }
  return c.tf[key];
}
function stateAt(c, lt) {
  const s = { x: kfValue(c, 'x', lt), y: kfValue(c, 'y', lt), scale: kfValue(c, 'scale', lt), rot: kfValue(c, 'rot', lt), opacity: kfValue(c, 'opacity', lt), blur: 0, reveal: 1, draw: 1 };
  const D = Math.min(c.anim.dur || .5, c.dur / 2), W = E.proj.w, H = E.proj.h;
  const apply = (type, p) => { // p: 0 hidden → 1 shown
    const e = easeOut(p), r = 1 - e;
    if (type === 'fade') s.opacity *= p; else if (type === 'up') { s.y += r * H * .08; s.opacity *= p; } else if (type === 'down') { s.y -= r * H * .08; s.opacity *= p; }
    else if (type === 'right') { s.x += r * W * .25; s.opacity *= p; } else if (type === 'left') { s.x -= r * W * .25; s.opacity *= p; }
    else if (type === 'pop') { s.scale *= .6 + .4 * e + Math.sin(e * Math.PI) * .08; s.opacity *= Math.min(1, p * 2); } else if (type === 'zoom') { s.scale *= 1.35 - .35 * e; s.opacity *= p; }
    else if (type === 'blur') { s.blur += r * 24; s.opacity *= p; } else if (type === 'type') { s.reveal = Math.min(s.reveal, p); } else if (type === 'draw') { s.draw = Math.min(s.draw, p); }
  };
  if (c.anim.in !== 'none' && lt < D) apply(c.anim.in, lt / D);
  if (c.anim.out !== 'none' && lt > c.dur - D) apply(c.anim.out === 'type' || c.anim.out === 'draw' ? 'fade' : c.anim.out, (c.dur - lt) / D);
  const L = c.anim.loop; if (L === 'pulse') s.scale *= 1 + .04 * Math.sin(lt * 4); else if (L === 'float') s.y += Math.sin(lt * 2) * 14; else if (L === 'spin') s.rot += lt * 45; else if (L === 'shake') { s.x += Math.sin(lt * 50) * 5; s.y += Math.cos(lt * 43) * 4; }
  return s;
}
function filterStr(c, extraBlur) {
  const f = Object.assign({ bright: 100, contrast: 100, sat: 100, hue: 0, blur: 0 }, PRESETS[c.filter.preset]?.[1] || {}, c.filter.preset === 'none' ? {} : {});
  const ff = c.filter; const b = ff.bright * (f.bright / 100), co = ff.contrast * (f.contrast / 100), sa = ff.sat * (f.sat / 100), hu = (ff.hue || 0) + (f.hue || 0), bl = (ff.blur || 0) + (extraBlur || 0);
  let s = ''; if (b !== 100) s += `brightness(${b}%) `; if (co !== 100) s += `contrast(${co}%) `; if (sa !== 100) s += `saturate(${sa}%) `; if (hu) s += `hue-rotate(${hu}deg) `; if (bl > .3) s += `blur(${bl}px)`;
  return s.trim() || 'none';
}

/* ---------------- theme & sfx ---------------- */
function theme() { const S = window.EIN_SCENES; const base = Object.assign({}, S.THEMES[E.proj.theme || 'ein'] || S.THEMES.ein); if (E.proj.acc) { base.acc = E.proj.acc; base.acc2 = E.proj.acc2 || base.acc2; } return base; }
let sfxLast = -1;
function sfx(type) { if (!E.actx || E.proj.sfx === false) return; const a = E.actx, t0 = a.currentTime, g = a.createGain(); g.connect(E.master);
  if (type === 'pop' || type === 'click') { const o = a.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(type === 'pop' ? 880 : 1400, t0); o.frequency.exponentialRampToValueAtTime(type === 'pop' ? 420 : 900, t0 + .09); g.gain.setValueAtTime(type === 'pop' ? .05 : .035, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + .12); o.connect(g); o.start(t0); o.stop(t0 + .14); return; }
  const len = type === 'swell' ? 1.4 : .6, b = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = a.createBufferSource(); n.buffer = b; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(type === 'swell' ? 300 : 500, t0); f.frequency.exponentialRampToValueAtTime(type === 'swell' ? 1800 : 2600, t0 + len * .7);
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(type === 'swell' ? .05 : .06, t0 + len * .45); g.gain.exponentialRampToValueAtTime(.0001, t0 + len); n.connect(f).connect(g); n.start(t0); n.stop(t0 + len); }
function cueList() { const out = []; const S = window.EIN_SCENES; mainClips().forEach((c, i) => { if (i && c.trans.type !== 'none') out.push([c.start, 'whoosh']); if (c.kind === 'scene') (S.TYPES[c.scene.type]?.cues || []).forEach(([dt, k]) => out.push([c.start + dt, k])); }); return out; }
function runCues(t) { if (sfxLast < 0 || t < sfxLast || t - sfxLast > .5) { sfxLast = t; return; } cueList().forEach(([ct, k]) => { if (ct > sfxLast && ct <= t) sfx(k); }); sfxLast = t; }

/* ---------------- drawing ---------------- */
function drawClip(c, t, tr) {
  const lt = t - c.start; if (lt < 0 || lt > c.dur) return; const W = E.proj.w, H = E.proj.h; const s = stateAt(c, lt);
  if (tr) { s.opacity *= tr.a ?? 1; s.x += tr.dx || 0; s.y += tr.dy || 0; s.scale *= tr.sc || 1; s.blur += tr.bl || 0; }
  if (s.opacity <= .002) return;
  ctx.save(); ctx.globalAlpha = clamp(s.opacity, 0, 1); ctx.translate(W / 2 + s.x, H / 2 + s.y); ctx.rotate(s.rot * Math.PI / 180); ctx.scale(s.scale, s.scale);
  if (tr && tr.clip != null) { ctx.beginPath(); ctx.rect(-W / 2, -H / 2, W * tr.clip, H); ctx.clip(); }
  if (c.kind === 'scene') { ctx.translate(-W / 2, -H / 2); ctx.filter = s.blur > .3 ? `blur(${s.blur}px)` : 'none'; window.EIN_SCENES && EIN_SCENES.draw(ctx, c.scene, lt, c.dur, W, H, theme(), E.assets); }
  else if (c.kind === 'video' || c.kind === 'image') {
    const a = E.assets[c.src]; const src = c.kind === 'video' ? clipMedia(c)?.el : a?.img; const sw = a?.w || src?.videoWidth || 1, sh = a?.h || src?.videoHeight || 1;
    let r = c.fit === 'cover' ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh);
    if (c.zoom.type !== 'none') { const p = lt / c.dur, amt = c.zoom.amt; r *= c.zoom.type === 'in' ? 1 + amt * p : c.zoom.type === 'out' ? 1 + amt * (1 - p) : 1 + amt * .5; if (c.zoom.type === 'pan') ctx.translate((p - .5) * W * amt, 0); }
    const dw = sw * r, dh = sh * r;
    if (c.fit === 'contain' && c.track === 0 && src && (src.readyState >= 2 || src.complete)) { ctx.save(); ctx.filter = 'blur(40px) brightness(.45)'; const rb = Math.max(W / sw, H / sh) * 1.1; try { ctx.drawImage(src, -sw * rb / 2, -sh * rb / 2, sw * rb, sh * rb); } catch (e) { } ctx.restore(); }
    ctx.filter = filterStr(c, s.blur);
    if (src && (src.readyState >= 2 || (src.complete && src.naturalWidth))) { try { ctx.drawImage(src, -dw / 2, -dh / 2, dw, dh); } catch (e) { } }
    else { ctx.fillStyle = '#16201C'; ctx.fillRect(-dw / 2, -dh / 2, dw, dh); }
  } else if (c.kind === 'text') { ctx.filter = s.blur > .3 ? `blur(${s.blur}px)` : 'none'; drawText(c, s.reveal); }
  else if (c.kind === 'shape') { ctx.filter = s.blur > .3 ? `blur(${s.blur}px)` : 'none'; const sp = c.shape; ctx.fillStyle = sp.color; ctx.strokeStyle = sp.color;
    if (sp.type === 'rect') { rr(-sp.w / 2, -sp.h / 2, sp.w, sp.h, sp.r || 0); ctx.fill(); } else if (sp.type === 'circle') { ctx.beginPath(); ctx.arc(0, 0, sp.w / 2, 0, 7); ctx.fill(); }
    else { ctx.lineWidth = sp.h; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-sp.w / 2, 0); ctx.lineTo(sp.w / 2, 0); ctx.stroke(); } }
  else if (c.kind === 'logo') { ctx.filter = s.blur > .3 ? `blur(${s.blur}px)` : 'none'; window.drawLogo && drawLogo(ctx, 0, 0, c.size || 300, c.color || BRAND.em, s.draw); }
  ctx.restore();
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function visibleText(txt, k) { if (k >= 1) return txt; const plain = txt.replace(/\*/g, ''); let n = Math.round(plain.length * k), out = '', open = false; for (const ch of txt) { if (ch === '*') { out += ch; open = !open; continue; } if (n <= 0) break; out += ch; n--; } if (open) out += '*'; return out; }
function drawText(c, reveal) {
  const T = c.text; const [wgt, fam] = FONTS[T.font] || FONTS.h; const font = `${wgt} ${T.size}px ${fam}`; const lh = T.size * (T.font === 'q' ? 1.55 : 1.35); const maxW = T.width || E.proj.w * .82;
  ctx.font = font; ctx.direction = 'rtl'; ctx.textAlign = 'right'; const txt = visibleText(T.value || '', reveal);
  const full = layoutRich(ctx, T.value || ' ', maxW); const { lines, sp } = layoutRich(ctx, txt || ' ', maxW);
  const H = full.lines.length * lh, Wd = Math.max(...full.lines.map(l => l.w), 10);
  if (T.box) { ctx.save(); ctx.globalAlpha *= T.boxOp ?? .8; ctx.fillStyle = T.boxColor || '#0A0C0B'; rr(-Wd / 2 - T.size * .5, -H / 2 - T.size * .3, Wd + T.size, H + T.size * .6, T.size * .35); ctx.fill(); ctx.restore(); }
  if (T.shadow) { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = T.size * .25; ctx.shadowOffsetY = T.size * .06; }
  lines.forEach((ln, i) => { const by = -H / 2 + lh * (i + .72); const fw = full.lines[i] ? full.lines[i].w : ln.w; let x = T.align === 'right' ? Wd / 2 : T.align === 'left' ? -Wd / 2 + fw : fw / 2;
    for (const wd of ln.words) { if (T.stroke > 0) { ctx.lineWidth = T.stroke; ctx.strokeStyle = T.strokeColor || '#000'; ctx.lineJoin = 'round'; ctx.strokeText(wd.w, x, by); } ctx.fillStyle = wd.hi ? (T.hi || BRAND.em) : T.color; ctx.fillText(wd.w, x, by); x -= wd._w + sp; } });
  ctx.shadowColor = 'transparent';
}
function transFx(type, p, W, H) { // p 0..1 progress of incoming clip
  const e = easeIO(p); switch (type) {
    case 'fade': return [{ a: 1 }, { a: e }]; case 'black': return [{ a: p < .5 ? 1 - p * 2 : 0 }, { a: p < .5 ? 0 : (p - .5) * 2 }];
    case 'slide': return [{ dx: -e * W }, { dx: (1 - e) * W }]; case 'up': return [{ dy: -e * H }, { dy: (1 - e) * H }];
    case 'zoom': return [{ sc: 1 + e * .5, a: 1 - e }, { sc: .8 + .2 * e, a: e }]; case 'blur': return [{ bl: e * 30, a: 1 - e }, { bl: (1 - e) * 30, a: e }];
    case 'wipe': return [{}, { clip: e }]; default: return [{}, {}];
  }
}
function draw(t) {
  if (!E.proj) return; const W = E.proj.w, H = E.proj.h; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.fillStyle = E.proj.bg; ctx.fillRect(0, 0, W, H);
  const mc = mainClips(); let blackFill = false;
  mc.forEach((c, i) => { if (t < c.start || t > c.start + c.dur) return; const nx = mc[i + 1]; const pv = mc[i - 1];
    let tr = null; if (nx && nx.trans.type !== 'none' && t >= nx.start) { const p = (t - nx.start) / Math.max(.01, c.start + c.dur - nx.start); tr = transFx(nx.trans.type, p, W, H)[0]; }
    if (pv && c.trans.type !== 'none' && t <= pv.start + pv.dur) { const p = (t - c.start) / Math.max(.01, pv.start + pv.dur - c.start); tr = Object.assign(tr || {}, transFx(c.trans.type, p, W, H)[1]); }
    if (!(E.proj.tstate && E.proj.tstate[0] && E.proj.tstate[0].hide)) drawClip(c, t, tr); });
  if (!E.proj.clips.length) { ctx.save(); ctx.globalAlpha = .3; window.drawLogo && drawLogo(ctx, W / 2, H * .42, Math.min(W, H) * .28, BRAND.em); ctx.restore(); ctx.font = `300 ${Math.round(W * .045)}px Alexandria`; ctx.fillStyle = '#7D8783'; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText('ضيف وسائط أو مشهد حتى تبدي', W / 2, H * .58); }
  const others = E.proj.clips.filter(c => c.track > 0 && c.track < 100 && isVis(c)).sort((a, b) => a.track - b.track || a.start - b.start);
  others.forEach(c => { if (!(E.proj.tstate && E.proj.tstate[c.track] && E.proj.tstate[c.track].hide)) drawClip(c, t); });
  ctx.restore();
}

/* ---------------- media sync & playback ---------------- */
function syncMedia(t, playing) {
  for (const c of E.proj.clips) { if (c.kind !== 'video' && c.kind !== 'audio') continue; const m = clipMedia(c); if (!m) continue; const el = m.el;
    const active = t >= c.start && t < c.start + c.dur; const local = c.in + (t - c.start) * c.speed;
    if (!active) { if (!el.paused) el.pause(); if (!playing && Math.abs(el.currentTime - c.in) > .05 && t < c.start) el.currentTime = c.in; continue; }
    el.playbackRate = clamp(c.speed, .25, 4);
    if (m.gain) { const lt = t - c.start; let v = c.muted || (E.proj.tstate && E.proj.tstate[c.track] && E.proj.tstate[c.track].mute) ? 0 : c.volume; if (c.fadeIn > 0 && lt < c.fadeIn) v *= lt / c.fadeIn; if (c.fadeOut > 0 && lt > c.dur - c.fadeOut) v *= (c.dur - lt) / c.fadeOut; m.gain.gain.value = clamp(v, 0, 2); }
    if (playing) { if (el.paused) { el.currentTime = local; el.play().catch(() => { }); } else if (Math.abs(el.currentTime - local) > .3) el.currentTime = local; }
    else { if (!el.paused) el.pause(); if (Math.abs(el.currentTime - local) > .04) el.currentTime = local; }
  }
}
let playT0 = 0, playS = 0;
function play() { if (!E.proj) return; sfxLast = -1; ensureAudio(); E.actx.resume(); Object.values(E.media).forEach(attachGain); if (E.t >= projDur() - .05) E.t = 0; E.playing = true; playT0 = performance.now(); playS = E.t; updPlayBtn(); }
function pause() { E.playing = false; if (E.proj) syncMedia(E.t, false); updPlayBtn(); }
function updPlayBtn() { const b = $e('#edPlay'); if (b) b.innerHTML = E.playing ? '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>'; }
function seek(t) { E.t = clamp(t, 0, projDur()); if (E.playing) { playT0 = performance.now(); playS = E.t; } syncMedia(E.t, E.playing); needDraw = true; updTime(); }
function loop() {
  raf = requestAnimationFrame(loop); if (!E.proj || !document.getElementById('p-edit')?.classList.contains('on')) return;
  if (E.playing && !E.exporting) { E.t = playS + (performance.now() - playT0) / 1000; if (E.t >= projDur()) { E.t = projDur(); pause(); } syncMedia(E.t, true); runCues(E.t); needDraw = true; updTime(); followPlayhead(); }
  if (needDraw && !E.exporting) { draw(E.t); needDraw = E.playing; drawOverlay(); }
}
function updTime() { const el = $e('#edTime'); if (el) el.textContent = tcode(E.t); const d = $e('#edDur'); if (d) d.textContent = tcode(projDur()); const ph = $e('#edPh'); if (ph) ph.style.left = (E.t * E.pps + OFF) + 'px'; }
const fmt = s => { const m = Math.floor(s / 60), x = Math.floor(s % 60), f = Math.floor((s % 1) * 10); return m + ':' + String(x).padStart(2, '0') + '.' + f; };
function followPlayhead() { const sc = $e('#edTl'); if (!sc) return; const x = E.t * E.pps + OFF; if (x > sc.scrollLeft + sc.clientWidth - 60 || x < sc.scrollLeft + OFF) sc.scrollLeft = x - OFF - 60; }
function drawOverlay() { // selection outline (preview only)
  const c = selClip(); if (!c || !isVis(c) || E.t < c.start || E.t > c.start + c.dur || c.track === 0) return; const b = boundsOf(c); if (!b) return;
  ctx.save(); ctx.strokeStyle = 'rgba(34,200,138,.9)'; ctx.setLineDash([14, 10]); ctx.lineWidth = 4; ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.restore();
}
function boundsOf(c) {
  const s = stateAt(c, E.t - c.start), W = E.proj.w, H = E.proj.h; let w = 200, h = 200;
  if (c.kind === 'text') { ctx.save(); const [wg, fa] = FONTS[c.text.font] || FONTS.h; ctx.font = `${wg} ${c.text.size}px ${fa}`; const { lines } = layoutRich(ctx, c.text.value || ' ', c.text.width || W * .82); ctx.restore(); w = Math.max(...lines.map(l => l.w), 10) + c.text.size; h = lines.length * c.text.size * 1.4 + c.text.size * .6; }
  else if (c.kind === 'shape') { w = c.shape.w; h = c.shape.type === 'line' ? c.shape.h + 20 : c.shape.h; if (c.shape.type === 'circle') h = w; }
  else if (c.kind === 'logo') { w = h = c.size || 300; } else { const a = E.assets[c.src]; if (a && a.w) { const r = c.fit === 'cover' ? Math.max(W / a.w, H / a.h) : Math.min(W / a.w, H / a.h); w = a.w * r; h = a.h * r; } }
  w *= s.scale; h *= s.scale; return { x: W / 2 + s.x - w / 2, y: H / 2 + s.y - h / 2, w, h };
}

/* ---------------- UI ---------------- */
const ICON = {
  add: '<path d="M12 5v14M5 12h14"/>', text: '<path d="M5 6h14M12 6v13M9 19h6"/>', title: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 10h8M9 14h6"/>', logo: '<path d="M13 4c2 3 3 4.5 3 6.5a3.5 3.5 0 0 1-7 0C9 8.5 10.5 7 13 4z"/><path d="M9.5 12C6 13 5 16 7 18s5 1 7 .5"/>', shape: '<rect x="4" y="4" width="9" height="9" rx="1"/><circle cx="16" cy="16" r="4"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="16" r="2"/>', cap: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 12h4M13 12h4M7 15h10"/>', split: '<path d="M12 3v18M7 8l-3 4 3 4M17 8l3 4-3 4"/>', del: '<path d="M5 7h14M10 11v6M14 11v6M7 7l1 12h8l1-12M9 7V4h6v3"/>', dup: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V5h10"/>',
  undo: '<path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-3"/>', redo: '<path d="M15 7l5 5-5 5M20 12H9a5 5 0 0 0 0 10h3"/>', zin: '<circle cx="11" cy="11" r="6"/><path d="M11 8v6M8 11h6M16 16l4 4"/>', zout: '<circle cx="11" cy="11" r="6"/><path d="M8 11h6M16 16l4 4"/>', folder: '<path d="M3 7h7l2 2h9v10H3z"/>', dl: '<path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14"/>', img: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M20 16l-5-5-8 8"/>'
};
const ic = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
function injectCSS() {
  const s = document.createElement('style'); s.textContent = `
#edWs{position:fixed;inset:0;z-index:45;background:#1B1D1C;color:#D9DEDB;font:13px 'IBM Plex Sans Arabic',sans-serif;display:grid;
 --l:260px;--r:330px;--top:58%;grid-template-rows:40px minmax(120px,var(--top)) 5px minmax(120px,1fr);grid-template-columns:var(--l) 5px minmax(0,1fr) 5px var(--r);
 grid-template-areas:"bar bar bar bar bar" "bin s1 mon s2 ins" "h h h h h" "tl tl tl tl tl";--pn:#232625;--pn2:#2A2E2C;--pn3:#323735;--bd:#3A3F3D;--tx:#D9DEDB;--mut:#8D9893;--ac:#22C88A;--acs:rgba(34,200,138,.16)}
#edWs.nobin{--l:0px}#edWs.nobin .pbin,#edWs.nobin .s1{display:none}#edWs.noins{--r:0px}#edWs.noins .pins,#edWs.noins .s2{display:none}
#edWs *{scrollbar-width:thin;scrollbar-color:#4a504d transparent}
#edWs button{font:inherit;color:inherit}
.ebar{grid-area:bar;display:flex;align-items:center;gap:4px;padding:0 10px;background:#141615;border-bottom:1px solid var(--bd);min-width:0}
.ebar .lg{display:flex;align-items:center;gap:6px;margin-left:10px;font:800 15px Alexandria,sans-serif;color:#fff}.ebar .lg svg{width:22px;height:22px;color:var(--ac)}
.mnu{position:relative}.mnu>button{background:none;border:0;padding:7px 10px;border-radius:6px;cursor:pointer;color:var(--tx)}.mnu>button:hover,.mnu.on>button{background:var(--pn3)}
.mnu .dd{display:none;position:absolute;top:36px;right:0;min-width:210px;background:#2A2E2C;border:1px solid var(--bd);border-radius:8px;padding:5px;z-index:70;box-shadow:0 14px 40px rgba(0,0,0,.5)}
.mnu.on .dd{display:block}.mnu .dd button{display:flex;width:100%;justify-content:space-between;gap:12px;background:none;border:0;padding:8px 10px;border-radius:6px;cursor:pointer;text-align:right;color:var(--tx)}
.mnu .dd button:hover{background:var(--acs)}.mnu .dd hr{border:0;border-top:1px solid var(--bd);margin:4px 0}.mnu .dd .k{color:var(--mut);font-size:11px}
.ebar .pn{flex:1;min-width:60px;background:transparent;border:1px solid transparent;border-radius:6px;padding:5px 8px;color:#fff;font:500 13px Alexandria,sans-serif;text-align:center}
.ebar .pn:hover,.ebar .pn:focus{border-color:var(--bd);outline:none}
.ebtn{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 12px;border-radius:6px;border:1px solid var(--bd);background:var(--pn2);cursor:pointer;color:var(--tx);white-space:nowrap}
.ebtn svg{width:15px;height:15px}.ebtn.p{background:var(--ac);border-color:var(--ac);color:#04140D;font-weight:600}.ebtn:hover{filter:brightness(1.12)}
.epanel{background:var(--pn);display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden}
.phd{display:flex;align-items:center;gap:2px;height:32px;padding:0 6px;background:var(--pn2);border-bottom:1px solid var(--bd);flex:none}
.phd .pt{background:none;border:0;padding:6px 10px;border-radius:5px;cursor:pointer;color:var(--mut);font-size:12px}.phd .pt.on{color:#fff;background:var(--pn3)}
.phd .sp{flex:1}.phd .ix{background:none;border:0;width:24px;height:24px;border-radius:5px;cursor:pointer;color:var(--mut);display:flex;align-items:center;justify-content:center}.phd .ix:hover{background:var(--pn3);color:#fff}.phd .ix svg{width:14px;height:14px}
.pbd{flex:1;overflow:auto;min-height:0}
.pbin{grid-area:bin}.pins{grid-area:ins}.pmon{grid-area:mon;background:#151716}.ptl{grid-area:tl}
.split{background:#141615;cursor:col-resize;position:relative;z-index:5}.split:hover,.split.drag{background:var(--ac)}.split.h{grid-area:h;cursor:row-resize}.s1{grid-area:s1}.s2{grid-area:s2}
.mon{flex:1;display:flex;align-items:center;justify-content:center;min-height:0;padding:10px;position:relative}
#edCv{background:#000;touch-action:none;box-shadow:0 0 0 1px #000,0 10px 40px rgba(0,0,0,.5);display:block}
.tport{direction:ltr;display:flex;align-items:center;gap:6px;justify-content:center;height:44px;flex:none;border-top:1px solid var(--bd);background:var(--pn);padding:0 10px}
.tport button{width:32px;height:32px;border-radius:6px;border:0;background:none;cursor:pointer;color:var(--tx);display:flex;align-items:center;justify-content:center}.tport button:hover{background:var(--pn3)}
.tport button svg{width:18px;height:18px}.tport #edPlay{width:38px;height:38px;border-radius:50%;background:var(--ac);color:#04140D}.tport #edPlay svg{width:20px;height:20px}
.tc{font:600 13px 'JetBrains Mono',monospace;color:var(--ac);direction:ltr;min-width:96px;text-align:center}.tc2{font:12px 'JetBrains Mono',monospace;color:var(--mut);direction:ltr}
.exb{height:3px;background:var(--pn3);flex:none;display:none}.exb i{display:block;height:100%;width:0;background:var(--ac)}#edExHint{font-size:11px;color:var(--mut);text-align:center;padding:0 8px 4px;flex:none}
.bingrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;padding:10px}
.bit{background:var(--pn2);border:1px solid var(--bd);border-radius:8px;overflow:hidden;cursor:grab;position:relative}.bit:hover{border-color:var(--ac)}
.bit .th{aspect-ratio:16/10;background:#111 center/cover no-repeat;display:flex;align-items:center;justify-content:center;color:var(--ac)}.bit .th svg{width:26px;height:26px}
.bit .nm{padding:5px 7px;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bit .du{position:absolute;top:4px;left:4px;font:10px 'JetBrains Mono',monospace;background:rgba(0,0,0,.65);padding:1px 5px;border-radius:4px;direction:ltr}
.bdrop{margin:10px;border:1.5px dashed var(--bd);border-radius:10px;padding:16px;text-align:center;color:var(--mut);cursor:pointer;font-size:12px}.bdrop:hover,.bdrop.ov{border-color:var(--ac);color:var(--tx)}
.ellist{display:flex;flex-direction:column;gap:6px;padding:10px}.ellist button{display:flex;align-items:center;gap:10px;padding:10px;border-radius:8px;border:1px solid var(--bd);background:var(--pn2);cursor:grab;text-align:right;color:var(--tx)}
.ellist button:hover{border-color:var(--ac)}.ellist button svg{width:18px;height:18px;color:var(--ac);flex:none}.ellist .big{background:var(--acs);border-color:var(--ac);font-weight:600}
.tlbar{display:flex;align-items:center;gap:6px;height:34px;padding:0 8px;background:var(--pn2);border-bottom:1px solid var(--bd);flex:none}
.tlbar .tb{width:28px;height:26px;border-radius:5px;border:0;background:none;cursor:pointer;color:var(--mut);display:flex;align-items:center;justify-content:center}.tlbar .tb svg{width:16px;height:16px}.tlbar .tb:hover{color:#fff;background:var(--pn3)}.tlbar .tb.on{color:var(--ac);background:var(--acs)}
.tlbar .sep{width:1px;height:18px;background:var(--bd);margin:0 4px}.tlbar input[type=range]{width:120px;accent-color:var(--ac)}
.edtl{flex:1;position:relative;overflow:auto;direction:ltr;background:#1E201F;min-height:0}
.edtl .in{position:relative;min-height:100%}
.ruler{position:sticky;top:0;height:24px;background:#252826;z-index:6;cursor:pointer;border-bottom:1px solid var(--bd)}
.ruler span{position:absolute;top:4px;font:10px 'JetBrains Mono',monospace;color:var(--mut);transform:translateX(-50%)}.ruler i{position:absolute;bottom:0;width:1px;height:6px;background:#4a504d}
.ruler .corner{position:sticky;left:0;display:block;width:${HEADW}px;height:24px;background:#252826;border-right:1px solid var(--bd);z-index:2}
.row{position:relative;height:42px;border-bottom:1px solid #262928}.row.main{height:54px;background:rgba(34,200,138,.03)}
.row .trh{position:sticky;left:0;top:0;z-index:5;width:${HEADW}px;height:100%;background:#262928;border-right:1px solid var(--bd);display:flex;align-items:center;gap:2px;padding:0 6px;direction:rtl}
.row .trh b{font:600 11px 'JetBrains Mono',monospace;color:var(--mut);width:26px;direction:ltr;text-align:center}.row .trh button{width:24px;height:24px;border:0;background:none;border-radius:5px;cursor:pointer;color:var(--mut);display:flex;align-items:center;justify-content:center}
.row .trh button svg{width:14px;height:14px}.row .trh button.off{color:#E5484D}.row .trh button:hover{background:var(--pn3)}
.row.hid .blk{opacity:.35}.row.lck .blk{cursor:not-allowed}
.blk{position:absolute;top:3px;bottom:3px;border-radius:6px;color:#fff;font-size:11px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:0 12px;display:flex;align-items:center;cursor:grab;box-sizing:border-box;border:1px solid rgba(255,255,255,.12);user-select:none;-webkit-user-select:none;direction:rtl}
.blk.sel{border:2px solid #fff;box-shadow:0 0 0 1px var(--ac)}.blk .h{position:absolute;top:0;bottom:0;width:9px;background:rgba(255,255,255,.18);cursor:ew-resize}.blk .h.l{left:0}.blk .h.r{right:0}.blk .h:hover{background:rgba(255,255,255,.45)}
.blk .tr{position:absolute;left:0;top:0;bottom:0;width:5px;background:repeating-linear-gradient(45deg,#fff 0 3px,transparent 3px 6px);opacity:.6}
.edtl.razor .blk{cursor:crosshair}
#edPh{position:absolute;top:0;bottom:0;width:1px;background:#FF5A5F;z-index:7;pointer-events:none}#edPh::before{content:"";position:absolute;top:0;left:-6px;border:6px solid transparent;border-top:9px solid #FF5A5F}
.snapl{position:absolute;top:0;bottom:0;width:1px;background:#FFD43B;z-index:8;pointer-events:none;display:none}
.pins .pbd{padding:12px}.pins h2{font:500 14px Alexandria,sans-serif;margin:0 0 10px;color:#fff}
#edWs .f label{font-size:11px;color:var(--mut)}#edWs .f input[type=text],#edWs .f textarea,#edWs .f select{background:#1B1D1C;border:1px solid var(--bd);border-radius:6px;padding:8px;font-size:13px;color:var(--tx);width:100%}
#edWs .hint{color:var(--mut);font-size:11px}#edWs .btn{min-height:32px;padding:6px 12px;font-size:12px;border-radius:6px}#edWs .btn.g{background:var(--pn2);border-color:var(--bd);color:var(--tx)}#edWs .btn.t{background:var(--acs);color:var(--ac)}
.etabs{display:flex;gap:2px;overflow-x:auto;margin:-12px -12px 12px;padding:6px;background:var(--pn2);border-bottom:1px solid var(--bd);scrollbar-width:none}.etabs button{flex:none;padding:6px 10px;border-radius:5px;border:0;background:none;cursor:pointer;font-size:12px;color:var(--mut)}.etabs button.on{background:var(--pn3);color:#fff}
.prow{display:grid;grid-template-columns:84px minmax(0,1fr) 48px;gap:8px;align-items:center;margin-bottom:8px;font-size:12px;color:var(--mut)}
.prow input[type=number]{width:100%;background:#1B1D1C;border:1px solid var(--bd);border-radius:6px;padding:5px;font-size:12px;color:var(--tx)}.prow input[type=range]{accent-color:var(--ac)}
.prow output{font:11px 'JetBrains Mono',monospace;color:var(--tx);text-align:left}.prow input[type=color]{width:100%;height:26px;border:1px solid var(--bd);border-radius:6px;background:none;padding:1px}
.pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:4px;margin-bottom:10px}.pgrid button{padding:7px 4px;border-radius:6px;border:1px solid var(--bd);background:var(--pn2);cursor:pointer;font-size:11px;color:var(--tx)}.pgrid button.on{border-color:var(--ac);background:var(--acs);color:#fff}
.kfl{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0}.kfl button{padding:5px 8px;border-radius:6px;border:1px solid var(--bd);background:var(--pn2);font:11px 'JetBrains Mono',monospace;cursor:pointer;color:var(--tx)}
.sheet{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:80;display:none;align-items:center;justify-content:center}.sheet.on{display:flex}
.sheet .box{background:#232625;color:var(--tx);border:1px solid #3A3F3D;border-radius:12px;padding:18px;width:min(520px,94vw);max-height:84vh;overflow:auto}.sheet h2{color:#fff}
.plist{display:flex;flex-direction:column;gap:6px;margin:12px 0}.plist .pi{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;background:#2A2E2C;border:1px solid #3A3F3D}.plist .pi b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.empty{color:var(--mut)}
.mtabs,.mtools,.shx{display:none}
@media (max-width:900px){
 #edWs{grid-template-columns:minmax(0,1fr);grid-template-rows:44px minmax(200px,1fr) 5px minmax(150px,var(--mtl,30vh)) calc(66px + var(--sab));grid-template-areas:"bar" "mon" "h" "tl" "mt"}
 #edWs .s1,#edWs .s2,.ebar .mnu,.ebar .lg,#edSaved,#edProjects{display:none}
 .ebar{gap:6px;padding:0 8px}.ebar .pn{font-size:14px;text-align:right}.ebtn .tx{display:inline}
 .pbin,.pins{position:fixed;left:0;right:0;bottom:0;height:min(64vh,560px);z-index:60;border-radius:16px 16px 0 0;box-shadow:0 -16px 40px rgba(0,0,0,.5);transform:translateY(105%);transition:transform .28s ease;display:flex!important;padding-bottom:var(--sab)}
 #edWs.sh-bin .pbin,#edWs.sh-ins .pins{transform:none}
 .pbin .phd,.pins .phd{height:44px}.phd .pt{font-size:13px;padding:8px 12px}.shx{display:flex!important;width:34px!important;height:34px!important}.phd .ix[data-c=tbin],.phd .ix[data-c=tins]{display:none}
 .shade{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:59;display:none}#edWs.sh-bin .shade,#edWs.sh-ins .shade{display:block}
 .mtools{grid-area:mt;display:flex;gap:2px;overflow-x:auto;background:#141615;border-top:1px solid var(--bd);padding:6px 6px calc(6px + var(--sab));scrollbar-width:none}.mtools::-webkit-scrollbar{display:none}
 .mtools button{flex:none;min-width:64px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;border:0;background:none;color:var(--tx);font-size:11px;border-radius:10px;padding:4px 6px}
 .mtools button svg{width:22px;height:22px;color:var(--ac)}.mtools button:active{background:var(--pn3)}.mtools .bk svg{color:var(--mut)}
 .tport{height:50px}.tport #edPlay{width:44px;height:44px}#edFirst,#edLast,#edDur,#edUndo,#edRedo{display:none}.tc{font-size:12px;min-width:0}
 .tlbar{height:40px;overflow-x:auto}.tlbar input[type=range]{width:80px}.tlbar .tb{width:34px;height:32px}
 .row{height:48px}.row.main{height:58px}.row .trh{padding:0 2px;gap:0}.row .trh button[data-tg=lock]{display:none}.row .trh b{width:22px}
 .blk .h{width:16px}.blk{font-size:12px}
 #edWs .f input[type=text],#edWs .f textarea{font-size:16px}.prow{grid-template-columns:76px minmax(0,1fr) 44px}.prow input[type=range]{height:30px}
 .pgrid button{padding:10px 4px;font-size:12px}
}}`;
  document.head.appendChild(s);
}
let HEADW = innerWidth <= 900 ? 58 : 112, OFF = HEADW + 8;
let curTool = 'sel', snapOn = true;
const MORE_ICONS = { eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l4 6M21 9l-4 6"/>', vol: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 8a5 5 0 0 1 0 8"/>',
  sel: '<path d="M5 3l14 8-6 2-2 6z"/>', razor: '<circle cx="6" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><path d="M8.5 8.5L20 18M8.5 15.5L20 6"/>', magnet: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z"/>', back: '<path d="M15 6l-6 6 6 6"/>', panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>', first: '<path d="M6 5v14M18 6l-8 6 8 6z"/>', last: '<path d="M18 5v14M6 6l8 6-8 6z"/>', prev: '<path d="M14 6l-6 6 6 6"/>', next: '<path d="M10 6l6 6-6 6"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>' };
Object.assign(ICON, MORE_ICONS);
const LS2 = { get: (k, d) => { try { const v = localStorage.getItem('ein_ed_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('ein_ed_' + k, JSON.stringify(v)); } catch (e) { } } };
function buildUI() {
  const sec = document.getElementById('p-edit');
  sec.innerHTML = `<div id="edWs" data-mt="bin">
 <div class="ebar">
  <button class="ebtn" id="edBack" title="رجوع للستوديو">${ic('back')}<span class="tx">الستوديو</span></button>
  <div class="lg"><svg><use href="#i-logo"/></svg><span>المحرر</span></div>
  <div class="mnu" data-m="file"><button>ملف</button><div class="dd">
   <button data-c="new">مشروع جديد</button><button data-c="projects">مشاريعي</button><hr><button data-c="media">استيراد وسائط</button><button data-c="snap">صورة من الإطار الحالي</button><hr><button data-c="export">تصدير الفيديو</button></div></div>
  <div class="mnu" data-m="edit"><button>تعديل</button><div class="dd">
   <button data-c="undo">تراجع</button><button data-c="redo">إعادة</button><hr><button data-c="split">قص عند المؤشر <span class="k">S</span></button><button data-c="dup">نسخ المقطع</button><button data-c="del">حذف <span class="k">Del</span></button></div></div>
  <div class="mnu" data-m="ins"><button>إدراج</button><div class="dd">
   <button data-c="scenes">مشاهد إعلان</button><button data-c="text">نص</button><button data-c="title">عناوين جاهزة</button><button data-c="logo">شعار عين</button><button data-c="shape">شكل</button><button data-c="music">صوت أو موسيقى</button><hr><button data-c="cap">ترجمة تلقائية</button></div></div>
  <div class="mnu" data-m="view"><button>عرض</button><div class="dd">
   <button data-c="tbin">إظهار أو إخفاء المكتبة</button><button data-c="tins">إظهار أو إخفاء الخصائص</button><hr><button data-c="layout">رجّع ترتيب اللوحات</button></div></div>
  <input class="pn" id="edName" aria-label="اسم المشروع"><span id="edSaved" style="font-size:11px;color:#8D9893;white-space:nowrap">انحفظ</span>
  <button class="ebtn" id="edProjects">${ic('folder')}<span class="tx">مشاريعي</span></button>
  <button class="ebtn p" id="edExport">${ic('dl')}<span class="tx">تصدير</span></button>
 </div>
 <section class="epanel pbin"><div class="phd"><button class="pt on" data-bt="media">الوسائط</button><button class="pt" data-bt="el">العناصر</button><button class="pt" data-bt="scn">مشاهد</button><button class="pt" data-bt="hist">السجل</button><span class="sp"></span><button class="ix shx" data-sh="close" title="سد">${ic('del').replace('M5 7h14M10 11v6M14 11v6M7 7l1 12h8l1-12M9 7V4h6v3','M6 6l12 12M18 6L6 18')}</button><button class="ix" data-c="tbin" title="إخفاء">${ic('panel')}</button></div><div class="pbd" id="edBin"></div></section>
 <div class="split s1" data-sp="l"></div>
 <section class="epanel pmon"><div class="mon" id="edMon"><canvas id="edCv"></canvas></div><div class="exb" id="edExBar"><i></i></div><div id="edExHint"></div>
  <div class="tport"><span class="tc2" id="edDur">00:00:00</span><span style="flex:1"></span>
   <button id="edUndo" title="تراجع">${ic('undo')}</button><button id="edFirst" title="البداية">${ic('first')}</button><button id="edPrevF" title="إطار لورا">${ic('prev')}</button><button id="edPlay" title="تشغيل"></button><button id="edNextF" title="إطار لگدام">${ic('next')}</button><button id="edLast" title="النهاية">${ic('last')}</button><button id="edRedo" title="إعادة">${ic('redo')}</button>
   <span style="flex:1"></span><span class="tc" id="edTime">00:00:00:00</span></div></section>
 <div class="split s2" data-sp="r"></div>
 <section class="epanel pins"><div class="phd"><span class="pt on">الخصائص</span><span class="sp"></span><button class="ix shx" data-sh="close" title="سد">${ic('del').replace('M5 7h14M10 11v6M14 11v6M7 7l1 12h8l1-12M9 7V4h6v3','M6 6l12 12M18 6L6 18')}</button><button class="ix" data-c="tins" title="إخفاء">${ic('panel')}</button></div><div class="pbd" id="edProps"></div></section>
 <div class="split h" data-sp="t"></div>
 <section class="epanel ptl"><div class="tlbar">
   <button class="tb on" data-tool="sel" title="تحديد">${ic('sel')}</button><button class="tb" data-tool="razor" title="قص بالضغط على المقطع">${ic('razor')}</button><span class="sep"></span>
   <button class="tb on" id="edSnap" title="المغناطيس">${ic('magnet')}</button><span class="sep"></span>
   <button class="tb" data-c="split" title="قص عند المؤشر">${ic('split')}</button><button class="tb" data-c="dup" title="نسخ">${ic('dup')}</button><button class="tb" data-c="del" title="حذف">${ic('del')}</button>
   <span style="flex:1"></span><button class="tb" data-c="zfit" title="التايم لاين كله">${ic('fit')}</button><button class="tb" data-c="zout">${ic('zout')}</button><input type="range" id="edZoom" min="8" max="400" value="60" aria-label="تكبير التايم لاين"><button class="tb" data-c="zin">${ic('zin')}</button></div>
  <div class="edtl" id="edTl"><div class="in" id="edTlIn"></div></div></section>
 <div class="shade" id="edShade"></div><nav class="mtools" id="edMT"></nav>
</div>
<input type="file" id="edFile" accept="video/*,image/*,audio/*" multiple hidden><input type="file" id="edAudio" accept="audio/*,video/*" hidden>
<div class="sheet" id="edSheet"><div class="box" id="edSheetBox"></div></div>`;
  cv = $e('#edCv'); ctx = cv.getContext('2d'); const ws = $e('#edWs');
  // layout memory
  const L = LS2.get('layout', {}); if (L.l != null) ws.style.setProperty('--l', L.l + 'px'); if (L.r != null) ws.style.setProperty('--r', L.r + 'px'); if (L.t != null) ws.style.setProperty('--top', L.t + 'px'); if (L.nobin) ws.classList.add('nobin'); if (L.noins) ws.classList.add('noins');
  const saveL = () => LS2.set('layout', { l: parseInt(ws.style.getPropertyValue('--l')) || undefined, r: parseInt(ws.style.getPropertyValue('--r')) || undefined, t: parseInt(ws.style.getPropertyValue('--top')) || undefined, nobin: ws.classList.contains('nobin'), noins: ws.classList.contains('noins') });
  ws.querySelectorAll('.split').forEach(sp => sp.addEventListener('pointerdown', e => { e.preventDefault(); sp.setPointerCapture(e.pointerId); sp.classList.add('drag'); const k = sp.dataset.sp, r = ws.getBoundingClientRect();
    const mv = ev => { if (k === 'l') ws.style.setProperty('--l', Math.round(Math.min(560, Math.max(160, r.right - ev.clientX))) + 'px'); else if (k === 'r') ws.style.setProperty('--r', Math.round(Math.min(620, Math.max(220, ev.clientX - r.left))) + 'px'); else ws.style.setProperty('--top', Math.round(Math.min(r.height - 170, Math.max(160, ev.clientY - r.top - 40))) + 'px'); fitMonitor(); };
    const up = () => { sp.classList.remove('drag'); sp.removeEventListener('pointermove', mv); sp.removeEventListener('pointerup', up); saveL(); renderTimeline(); }; sp.addEventListener('pointermove', mv); sp.addEventListener('pointerup', up); }));
  const cmd = c => { ws.querySelectorAll('.mnu').forEach(m => m.classList.remove('on'));
    if (c === 'tbin') { ws.classList.toggle('nobin'); saveL(); setTimeout(fitMonitor, 30); } else if (c === 'tins') { ws.classList.toggle('noins'); saveL(); setTimeout(fitMonitor, 30); }
    else if (c === 'layout') { ['--l', '--r', '--top'].forEach(v => ws.style.removeProperty(v)); ws.classList.remove('nobin', 'noins'); LS2.set('layout', {}); setTimeout(() => { fitMonitor(); renderTimeline(); }, 30); }
    else if (c === 'new') openProject(newProject(E.proj?.aspect || '9:16')); else if (c === 'projects') openProjects(); else if (c === 'export') openExport(); else if (c === 'undo') undo(); else if (c === 'redo') redo();
    else if (c === 'zfit') { const w = $e('#edTl').clientWidth - OFF - 30; E.pps = clamp(w / projDur(), 8, 400); $e('#edZoom').value = E.pps; renderTimeline(); } else tool(c); };
  ws.addEventListener('click', e => { const m = e.target.closest('.mnu>button'); if (m) { const mn = m.parentElement, on = mn.classList.contains('on'); ws.querySelectorAll('.mnu').forEach(x => x.classList.remove('on')); if (!on) mn.classList.add('on'); return; }
    const c = e.target.closest('[data-c]'); if (c && !c.closest('#edProps')) { cmd(c.dataset.c); return; } if (!e.target.closest('.mnu')) ws.querySelectorAll('.mnu').forEach(x => x.classList.remove('on'));
    const t = e.target.closest('[data-tool]'); if (t) { curTool = t.dataset.tool; ws.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b === t)); $e('#edTl').classList.toggle('razor', curTool === 'razor'); }
    const bt = e.target.closest('[data-bt]'); if (bt) { ws.querySelectorAll('[data-bt]').forEach(b => b.classList.toggle('on', b === bt)); renderBin(); }
    const mt = e.target.closest('[data-mt]'); if (mt && mt.tagName === 'BUTTON') { ws.dataset.mt = mt.dataset.mt; ws.querySelectorAll('.mtabs button').forEach(b => b.classList.toggle('on', b === mt)); } });
  $e('#edSnap').onclick = () => { snapOn = !snapOn; $e('#edSnap').classList.toggle('on', snapOn); };
  $e('#edZoom').oninput = e => { E.pps = +e.target.value; renderTimeline(); };
  $e('#edBack').onclick = () => go('posts');
  $e('#edPlay').onclick = () => E.playing ? pause() : play(); $e('#edUndo').onclick = undo; $e('#edRedo').onclick = redo;
  $e('#edFirst').onclick = () => seek(0); $e('#edLast').onclick = () => seek(projDur()); $e('#edPrevF').onclick = () => seek(E.t - 1 / 30); $e('#edNextF').onclick = () => seek(E.t + 1 / 30);
  $e('#edName').oninput = e => { E.proj.name = e.target.value; scheduleSave(); };
  $e('#edProjects').onclick = openProjects; $e('#edExport').onclick = openExport;
  $e('#edFile').onchange = async e => { const fs = [...e.target.files]; e.target.value = ''; for (const f of fs) await importFile(f); };
  $e('#edAudio').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await importFile(f, true); };
  new ResizeObserver(fitMonitor).observe($e('#edMon'));
  $e('#edMT').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; const [k, v] = b.dataset.m.split(':');
    if (k === 'desel') { E.sel = null; renderTimeline(); renderProps(); renderMTools(); needDraw = true; } else if (k === 't') openSheet('ins', v); else if (k === 'b') openSheet('bin', v); else if (k === 'c') tool(v); else if (k === 'u') (v === 'undo' ? undo() : redo()); else if (v === 'proj') openProjects(); else if (v === 'set') { E.sel = null; renderProps(); openSheet('ins'); } });
  ws.addEventListener('click', e => { if (e.target.closest('[data-sh=close]') || e.target.id === 'edShade') openSheet(null); });
  addEventListener('resize', () => { const m = innerWidth <= 900 ? 58 : 112; if (m !== HEADW) { HEADW = m; OFF = HEADW + 8; renderTimeline(); } });
  bindCanvas(); bindTimeline(); bindBin(); updPlayBtn();
  document.addEventListener('keydown', e => { if (!document.getElementById('p-edit').classList.contains('on') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); E.playing ? pause() : play(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') tool('del'); else if (e.key === 's' || e.key === 'س') tool('split'); else if (e.key === 'c' || e.key === 'ؤ') ws.querySelector('[data-tool=razor]').click(); else if (e.key === 'v' || e.key === 'ر') ws.querySelector('[data-tool=sel]').click();
    else if (e.key === 'ArrowLeft') seek(E.t - (e.shiftKey ? 1 : 1 / 30)); else if (e.key === 'ArrowRight') seek(E.t + (e.shiftKey ? 1 : 1 / 30)); else if (e.key === 'Home') seek(0); else if (e.key === 'End') seek(projDur()); });
}
const isMob = () => innerWidth <= 900;
function openSheet(k, tab) { const ws = $e('#edWs'); ws.classList.remove('sh-bin', 'sh-ins'); if (k) ws.classList.add('sh-' + k); if (k === 'bin' && tab) { ws.querySelectorAll('[data-bt]').forEach(b => b.classList.toggle('on', b.dataset.bt === tab)); renderBin(); } if (k === 'ins' && tab) { ptab = tab; renderProps(); } }
function renderMTools() { const M = $e('#edMT'); if (!M || !E.proj) return; const c = selClip(); const B = (k, i, l, cls = '') => `<button data-m="${k}" class="${cls}">${ic(i)}<span>${l}</span></button>`;
  M.innerHTML = c ? B('desel', 'back', 'رجوع', 'bk') + (c.kind === 'scene' ? B('t:scene', 'title', 'المشهد') : '') + (c.kind === 'text' ? B('t:text', 'text', 'النص') : '') + B('t:edit', 'fit', 'تعديل') + B('t:motion', 'logo', 'حركة') + ((c.kind === 'video' || c.kind === 'image') ? B('t:filter', 'img', 'فلاتر') : '') + ((c.kind === 'video' || c.kind === 'audio') ? B('t:audio', 'vol', 'صوت وسرعة') + B('c:cap', 'cap', 'ترجمة') : '') + (c.track === 0 && mainClips()[0]?.id !== c.id ? B('t:trans', 'split', 'انتقال') : '') + B('c:split', 'razor', 'قص') + B('c:dup', 'dup', 'نسخ') + B('c:del', 'del', 'حذف')
    : B('b:media', 'add', 'وسائط') + B('b:scn', 'title', 'مشاهد') + B('b:el', 'text', 'نص وعناوين') + B('c:music', 'music', 'صوت') + B('c:logo', 'logo', 'الشعار') + B('c:cap', 'cap', 'ترجمة') + B('b:hist', 'undo', 'السجل') + B('u:undo', 'undo', 'تراجع') + B('u:redo', 'redo', 'إعادة') + B('p:proj', 'folder', 'مشاريعي') + B('p:set', 'fit', 'المشروع'); }
function fitMonitor() { const m = $e('#edMon'); if (!m || !E.proj) return; const W = m.clientWidth - 20, H = m.clientHeight - 20, r = Math.min(W / E.proj.w, H / E.proj.h); cv.style.width = Math.max(40, E.proj.w * r) + 'px'; cv.style.height = Math.max(40, E.proj.h * r) + 'px'; }
const tcode = s => { s = Math.max(0, s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = Math.floor(s % 60), f = Math.floor((s % 1) * 30); return [h, m, x, f].map(v => String(v).padStart(2, '0')).join(':'); };
/* ---------- media bin ---------- */
function binTab() { return $e('#edWs [data-bt].on')?.dataset.bt || 'media'; }
function projAssets() { const ids = new Set([...(E.proj.assets || []), ...E.proj.clips.map(c => c.src).filter(Boolean)]); return [...ids].map(id => E.assets[id]).filter(Boolean); }
function thumbOf(a) { if (a.thumb || a._thb) return a.thumb; if (a.type === 'image') return a.thumb = a.url; if (a.type !== 'video') return '';
  a._thb = true; const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = a.url; v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 3); }; v.onseeked = () => { const c = document.createElement('canvas'); c.width = 200; c.height = 125; const g = c.getContext('2d'), r = Math.max(200 / v.videoWidth, 125 / v.videoHeight); g.drawImage(v, (200 - v.videoWidth * r) / 2, (125 - v.videoHeight * r) / 2, v.videoWidth * r, v.videoHeight * r); a.thumb = c.toDataURL('image/jpeg', .7); renderBin(); }; return ''; }
function renderBin() { const B = $e('#edBin'); if (!B || !E.proj) return; const tab = binTab(); const S = window.EIN_SCENES;
  if (tab === 'media') { const as = projAssets(); B.innerHTML = `<div class="bdrop" id="edDrop">اسحب ملفات هنا أو دوس حتى تختار فيديو أو صورة أو صوت</div><div class="bingrid">${as.map(a => { const th = thumbOf(a); return `<div class="bit" draggable="true" data-asset="${a.id}" title="دبل كلك حتى تضيفه"><div class="th" style="${th ? `background-image:url('${th}')` : ''}">${th ? '' : ic(a.type === 'audio' ? 'music' : a.type === 'video' ? 'play' : 'img')}</div>${a.type !== 'image' ? `<span class="du">${fmt(a.dur).replace(/\.\d$/, '')}</span>` : ''}<div class="nm">${escH(a.name)}</div></div>`; }).join('')}</div>${as.length ? '' : '<div class="empty" style="padding:0 12px;font-size:12px">لحد الآن ماكو وسائط بهذا المشروع.</div>'}`; }
  else if (tab === 'el') B.innerHTML = `<div class="ellist">${[['text', 'text', 'نص'], ['t0', 'title', 'عنوان رئيسي'], ['t1', 'title', 'آية'], ['t2', 'title', 'كتابة حرف حرف'], ['t3', 'title', 'اسم وتعريف'], ['t4', 'title', 'ترجمة'], ['t5', 'title', 'تابع عين'], ['logo', 'logo', 'شعار عين'], ['shape', 'shape', 'شكل'], ['music', 'music', 'صوت أو موسيقى'], ['cap', 'cap', 'ترجمة تلقائية بالذكاء']].map(([k, i, n]) => `<button data-el="${k}" draggable="true">${ic(i)}${n}</button>`).join('')}</div>`;
  else if (tab === 'hist') { const tm = t => new Date(t).toLocaleTimeString('ar-IQ', { hour: 'numeric', minute: '2-digit' }); const V = E.proj.versions || [];
    B.innerHTML = `<div class="ellist"><button class="big" data-hv="save">${ic('dl')}احفظ نسخة من الشغل هسه</button>${V.map((v, i) => `<button data-hv="v${i}"><span style="flex:1">${escH(v.name)}</span><span class="tc2">${tm(v.t)}</span></button>`).join('')}</div>
    <div style="padding:0 12px 4px;font-size:11px;color:var(--mut)">الخطوات، دوس على أي خطوة حتى ترجع لقبلها. تبقى محفوظة حتى لو سديت الموقع.</div><div class="ellist">${E.undo.map((u, i) => [u, i]).reverse().map(([u, i]) => `<button data-hs="${i}"><span style="flex:1">${escH(u.l || 'تعديل')}</span><span class="tc2">${u.t ? tm(u.t) : ''}</span></button>`).join('') || '<div class="empty" style="font-size:12px">ماكو خطوات لحد الآن.</div>'}</div>`; }
  else B.innerHTML = `<div class="ellist"><button class="big" data-el="promo">${ic('title')}إعلان كامل بخطوة وحدة</button>${S ? Object.entries(S.TYPES).map(([k, v]) => `<button data-el="sc:${k}" draggable="true">${ic('title')}${v.n}</button>`).join('') : ''}</div>`;
}
const TITLE_MAKERS = () => [() => textClip('عنوان *قوي*', { name: 'عنوان', tf: { x: 0, y: -E.proj.h * .12, scale: 1, rot: 0, opacity: 1 }, anim: { in: 'pop', out: 'fade', dur: .6, loop: 'none' }, text: { size: 120 } }), () => textClip('ألا بذكر الله تطمئن القلوب', { name: 'آية', dur: 6, anim: { in: 'blur', out: 'fade', dur: 1, loop: 'none' }, text: { font: 'q', size: 96 } }), () => textClip('الحياة اختيار', { name: 'كتابة', anim: { in: 'type', out: 'fade', dur: 1.6, loop: 'none' }, text: { size: 100 } }), () => textClip('اسم الضيف\nتعريف قصير', { name: 'اسم', tf: { x: 0, y: E.proj.h * .3, scale: 1, rot: 0, opacity: 1 }, anim: { in: 'right', out: 'left', dur: .5, loop: 'none' }, text: { size: 56, box: true, font: 'm' } }), () => textClip('سطر ترجمة', { name: 'ترجمة', cap: true, tf: { x: 0, y: E.proj.h * .25, scale: 1, rot: 0, opacity: 1 }, anim: { in: 'none', out: 'none', dur: .2, loop: 'none' }, text: { size: 64, box: true } }), () => textClip('تابع *عين*\nحتى توصلك الفكرة الجاية', { name: 'تابع', dur: 3, anim: { in: 'up', out: 'fade', dur: .6, loop: 'pulse' }, text: { size: 80 } })];
function makeEl(k, at, track) { // returns clip or runs action
  let c = null; if (k === 'text') c = textClip('اكتب هنا'); else if (/^t\d$/.test(k)) c = TITLE_MAKERS()[+k[1]](); else if (k === 'logo') c = baseClip('logo', { name: 'شعار عين', size: 300, color: BRAND.em, tf: { x: 0, y: -E.proj.h * .28, scale: 1, rot: 0, opacity: 1 }, anim: { in: 'draw', out: 'fade', dur: 1.2, loop: 'none' } });
  else if (k.startsWith('sc:')) c = sceneClip({ type: k.slice(3), logo: E.proj.theme === 'am' ? 'am' : 'ein' }); else { tool(k === 'promo' ? 'scenes' : k); if (k === 'promo') setTimeout(openPromo, 0); return; }
  if (at != null) c.start = at; if (track != null && c.track !== 0) c.track = track; addClip(c); if (track != null && c.track !== 0 && track > 0 && track < 100) { const busy = E.proj.clips.some(x => x !== c && x.track === track && x.start < c.start + c.dur && c.start < x.start + x.dur); if (!busy) { c.track = track; changed(); } } }
function bindBin() { const B = $e('#edBin');
  B.addEventListener('click', e => { if (isMob() && e.target.closest('[data-el],[data-asset]')) setTimeout(() => { if (!$e('#edSheet').classList.contains('on')) openSheet(null); }, 50); if (e.target.closest('#edDrop')) return $e('#edFile').click();
    const hs = e.target.closest('[data-hs]'); if (hs) { const i = +hs.dataset.hs; const target = E.undo[i]; const cur = { s: snapP(), l: 'رجوع لـ: ' + (target.l || ''), t: Date.now() }; E.redo = []; E.undo = E.undo.slice(0, i); E.undo.push(cur); restoreP(stOf(target)); afterLoad(); scheduleSave(); toast('رجعت لقبل: ' + (target.l || 'الخطوة')); return; }
    const hv = e.target.closest('[data-hv]'); if (hv) { if (hv.dataset.hv === 'save') { const nm = prompt('اسم النسخة', 'نسخة ' + ((E.proj.versions || []).length + 1)); if (!nm) return; const snap = JSON.parse(JSON.stringify(E.proj)); delete snap.versions; (E.proj.versions = E.proj.versions || []).unshift({ name: nm, t: Date.now(), s: JSON.stringify(snap) }); E.proj.versions = E.proj.versions.slice(0, 20); scheduleSave(); renderBin(); toast('انحفظت النسخة'); }
      else { const v = (E.proj.versions || [])[+hv.dataset.hv.slice(1)]; if (v && confirm('ترجع لنسخة «' + v.name + '»؟ الشغل الحالي يبقى بالسجل.')) { commit('قبل الرجوع لنسخة'); const vs = E.proj.versions; E.proj = JSON.parse(v.s); E.proj.versions = vs; afterLoad(); scheduleSave(); } } return; } const el = e.target.closest('[data-el]'); if (el) makeEl(el.dataset.el); });
  B.addEventListener('click', e => { if (!isMob()) return; const a = e.target.closest('[data-asset]'); if (a) addAssetClip(E.assets[a.dataset.asset]); });
  B.addEventListener('dblclick', e => { const a = e.target.closest('[data-asset]'); if (a) addAssetClip(E.assets[a.dataset.asset]); });
  B.addEventListener('dragstart', e => { const a = e.target.closest('[data-asset]'), el = e.target.closest('[data-el]'); if (a) e.dataTransfer.setData('text/plain', 'asset:' + a.dataset.asset); else if (el) e.dataTransfer.setData('text/plain', 'el:' + el.dataset.el); });
  B.addEventListener('dragover', e => { const d = e.target.closest('#edDrop'); if (d) { e.preventDefault(); d.classList.add('ov'); } }); B.addEventListener('dragleave', e => e.target.closest('#edDrop')?.classList.remove('ov'));
  B.addEventListener('drop', async e => { const d = e.target.closest('#edDrop'); if (!d) return; e.preventDefault(); d.classList.remove('ov'); for (const f of e.dataTransfer.files) { const a = await addAsset(f, f.name); } renderBin(); });
  const tl = $e('#edTl'); tl.addEventListener('dragover', e => e.preventDefault());
  tl.addEventListener('drop', async e => { e.preventDefault(); const x = e.clientX - tl.getBoundingClientRect().left + tl.scrollLeft, at = Math.max(0, (x - OFF) / E.pps); const row = e.target.closest('.row'); const tr = row ? +row.dataset.tr : null;
    if (e.dataTransfer.files.length) { for (const f of e.dataTransfer.files) { E.t = at; await importFile(f); } return; }
    const d = e.dataTransfer.getData('text/plain'); if (d.startsWith('asset:')) addAssetClip(E.assets[d.slice(6)], at, tr); else if (d.startsWith('el:')) makeEl(d.slice(3), at, tr); });
}
function addAssetClip(a, at, tr) { if (!a) return; const t0 = at != null ? at : E.t;
  if (a.type === 'audio') addClip(baseClip('audio', { src: a.id, name: a.name, start: t0, dur: a.dur, track: 100, anim: { in: 'none', out: 'none', dur: .5, loop: 'none' } }));
  else if (a.type === 'video' && (tr == null || tr === 0)) addClip(baseClip('video', { src: a.id, name: a.name, track: 0, dur: a.dur, anim: { in: 'none', out: 'none', dur: .5, loop: 'none' } }));
  else { const main = tr === 0 || (tr == null && a.type === 'image' && !mainClips().length); addClip(baseClip(a.type, { src: a.id, name: a.name, start: t0, track: main ? 0 : 1, dur: a.type === 'video' ? a.dur : 4, fit: main ? 'cover' : 'contain', anim: main ? { in: 'none', out: 'none', dur: .5, loop: 'none' } : { in: 'pop', out: 'fade', dur: .5, loop: 'none' }, tf: { x: 0, y: 0, scale: main ? 1 : .55, rot: 0, opacity: 1 } })); }
  seek(E.t); }
async function importFile(f, asAudio) {
  toast('دا يضيف ' + f.name); const a = await addAsset(f, f.name); const W = E.proj.w;
  if (a.type === 'audio' || asAudio) addClip(baseClip('audio', { src: a.id, name: f.name, start: E.t, dur: a.dur, track: 100, anim: { in: 'none', out: 'none', dur: .5, loop: 'none' } }));
  else if (a.type === 'video') addClip(baseClip('video', { src: a.id, name: f.name, track: 0, dur: a.dur, anim: { in: 'none', out: 'none', dur: .5, loop: 'none' } }));
  else { const toMain = !mainClips().length || confirm('تريد الصورة بالمسار الرئيسي؟ (لا = فوگ الفيديو)'); addClip(baseClip('image', { src: a.id, name: f.name, track: toMain ? 0 : 1, dur: 4, anim: toMain ? { in: 'none', out: 'none', dur: .5, loop: 'none' } : { in: 'pop', out: 'fade', dur: .5, loop: 'none' }, fit: toMain ? 'cover' : 'contain', tf: { x: 0, y: 0, scale: toMain ? 1 : .55, rot: 0, opacity: 1 } })); }
  seek(E.t);
}
function textClip(v, o = {}) { return baseClip('text', Object.assign({ name: 'نص', dur: 4, text: Object.assign({ value: v, font: 'h', size: 90, color: '#FFFFFF', hi: BRAND.em, align: 'center', box: false, boxColor: '#0A0C0B', boxOp: .75, stroke: 0, strokeColor: '#000000', shadow: true, width: 0 }, o.text || {}) }, o, { text: Object.assign({ value: v, font: 'h', size: 90, color: '#FFFFFF', hi: BRAND.em, align: 'center', box: false, boxColor: '#0A0C0B', boxOp: .75, stroke: 0, strokeColor: '#000000', shadow: true, width: 0 }, o.text || {}) })); }
function tool(a) {
  const c = selClip(); const H = E.proj.h;
  if (a === 'scenes') { const b = $e('#edWs [data-bt=scn]'); if (b && !$e('#edWs').classList.contains('nobin') && innerWidth > 900) { b.click(); return; } }
  if (a === 'media') $e('#edFile').click(); else if (a === 'music') $e('#edAudio').click();
  else if (a === 'text') addClip(textClip('اكتب هنا'));
  else if (a === 'title') openTitles();
  else if (a === 'scenes') openScenes();
  else if (a === 'logo') addClip(baseClip('logo', { name: 'شعار عين', size: 300, color: BRAND.em, tf: { x: 0, y: -H * .28, scale: 1, rot: 0, opacity: 1 }, anim: { in: 'draw', out: 'fade', dur: 1.2, loop: 'none' } }));
  else if (a === 'shape') openShapes();
  else if (a === 'cap') autoCaptions();
  else if (a === 'split') { if (!c) return toast('اختار مقطع أول'); splitClip(c); }
  else if (a === 'dup') { if (!c) return toast('اختار مقطع أول'); const n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.start = c.start + c.dur; if (n.track !== 0) n.track = freeTrack(n.start, n.dur, n.kind === 'audio'); else n.order = c.order + .5; commit('نسخ مقطع'); E.proj.clips.push(n); normOrder(); E.sel = n.id; changed(); }
  else if (a === 'del') { if (!c) return; commit('حذف ' + (c.name || '')); E.proj.clips = E.proj.clips.filter(x => x.id !== c.id); const m = E.media[c.id]; if (m) { m.el.pause(); delete E.media[c.id]; } E.sel = null; normOrder(); changed(); }
  else if (a === 'zin') { E.pps = Math.min(400, E.pps * 1.5); renderTimeline(); } else if (a === 'zout') { E.pps = Math.max(8, E.pps / 1.5); renderTimeline(); }
  else if (a === 'snap') { draw(E.t); cv.toBlob(b => saveFile(b, 'ein-frame-' + Date.now() + '.png'), 'image/png'); }
}
function normOrder() { mainClips().forEach((c, i) => c.order = i); }
function splitClip(c) {
  const t = E.t; if (t <= c.start + .05 || t >= c.start + c.dur - .05) return toast('حط المؤشر جوه المقطع');
  commit('قص مقطع'); const d1 = t - c.start, n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.dur = c.dur - d1; n.in = c.in + d1 * c.speed; n.kf = c.kf.filter(k => k.t >= d1).map(k => ({ ...k, t: k.t - d1 }));
  n.anim = { ...c.anim, in: 'none' }; n.trans = { type: 'none', dur: .5 }; c.dur = d1; c.kf = c.kf.filter(k => k.t <= d1); c.anim = { ...c.anim, out: 'none' };
  if (c.track === 0) { n.order = c.order + .5; } else n.start = t; E.proj.clips.push(n); normOrder(); E.sel = n.id; changed();
}
function openTitles() {
  const T = [['عنوان رئيسي', () => textClip('عنوان *قوي*', { name: 'عنوان', tf: { x: 0, y: -E.proj.h * .12, scale: 1, rot: 0, opacity: 1 }, anim: { in: 'pop', out: 'fade', dur: .6, loop: 'none' }, text: { size: 120 } })],
    ['آية', () => textClip('ألا بذكر الله تطمئن القلوب', { name: 'آية', dur: 6, anim: { in: 'blur', out: 'fade', dur: 1, loop: 'none' }, text: { font: 'q', size: 96 } })],
    ['كتابة حرف حرف', () => textClip('الحياة اختيار', { name: 'كتابة', anim: { in: 'type', out: 'fade', dur: 1.6, loop: 'none' }, text: { size: 100 } })],
    ['اسم وتعريف', () => textClip('اسم الضيف\nتعريف قصير', { name: 'اسم', tf: { x: 0, y: E.proj.h * .3, scale: 1, rot: 0, opacity: 1 }, anim: { in: 'right', out: 'left', dur: .5, loop: 'none' }, text: { size: 56, box: true, font: 'm' } })],
    ['ترجمة', () => textClip('سطر ترجمة', { name: 'ترجمة', cap: true, tf: { x: 0, y: E.proj.h * .25, scale: 1, rot: 0, opacity: 1 }, anim: { in: 'none', out: 'none', dur: .2, loop: 'none' }, text: { size: 64, box: true } })],
    ['تابع عين', () => textClip('تابع *عين*\nحتى توصلك الفكرة الجاية', { name: 'تابع', dur: 3, anim: { in: 'up', out: 'fade', dur: .6, loop: 'pulse' }, text: { size: 80 } })]];
  sheet(`<h2>عناوين جاهزة</h2><div class="pgrid">${T.map((x, i) => `<button data-i="${i}">${x[0]}</button>`).join('')}</div><button class="btn g" data-x>سد</button>`, e => { const b = e.target.closest('[data-i]'); if (b) { addClip(T[+b.dataset.i][1]()); closeSheet(); } });
}
function sceneClip(sc) { const S = window.EIN_SCENES, T = S.TYPES[sc.type]; return baseClip('scene', { name: T.n, track: 0, dur: T.dur, scene: Object.assign({}, T.def, sc), anim: { in: 'none', out: 'none', dur: .5, loop: 'none' }, trans: { type: 'fade', dur: .4 } }); }
function openScenes() {
  const S = window.EIN_SCENES; if (!S) return toast('ملف المشاهد ما انحمل، حدّث الصفحة');
  sheet(`<h2>مشاهد إعلان احترافية</h2><div class="hint" style="margin-bottom:10px">نفس طريقة إعلان صدى الوتد: مقدمة شعار، عنوان كبير، موبايل يعرض كل ميزة، شبكة، وخاتمة. كل مشهد تعدله من «المشهد».</div>
  <button class="btn p" data-promo style="width:100%;margin-bottom:12px">سوّي إعلان كامل بخطوة وحدة</button>
  <div class="pgrid">${Object.entries(S.TYPES).map(([k, v]) => `<button data-st="${k}">${v.n}</button>`).join('')}</div><button class="btn g" data-x>سد</button>`, e => {
    const b = e.target.closest('[data-st]'); if (b) { addClip(sceneClip({ type: b.dataset.st, logo: E.proj.theme === 'am' ? 'am' : 'ein' })); closeSheet(); return; }
    if (e.target.closest('[data-promo]')) openPromo(); });
}
function openPromo() {
  sheet(`<h2>إعلان كامل</h2>
  <div class="f"><label>الاسم (التطبيق أو الصفحة)</label><input type="text" id="prName" value="عين"></div>
  <div class="f"><label>سطر تعريفي</label><input type="text" id="prTag" value="الدين بعين العصر"></div>
  <div class="f"><label>العنوان قبل الاسم (سطرين)</label><input type="text" id="prL1" value="أطلقنا"><input type="text" id="prL2" value="صفحة جديدة" style="margin-top:6px"></div>
  <div class="f"><label>المزايا: كل سطر ميزة، العنوان | الشرح</label><textarea id="prFeat" rows="4">آيات | آية وتطبيقها على حياتك
أحاديث | كلام أهل البيت بأسلوب قريب
أسئلة | سؤال كل يوم وجوابه</textarea><div class="hint">كل ميزة تطلع بشاشة موبايل، وتگدر بعدين تحط صورة شاشة حقيقية لكل وحدة.</div></div>
  <div class="f"><label>الجملة الأخيرة</label><input type="text" id="prCta" value="تابعنا حتى توصلك الفكرة الجاية"></div>
  <div class="f"><label>اليوزر</label><input type="text" id="prHandle" value="@ein" dir="ltr"></div>
  <div class="f"><label>الهوية</label><div class="pgrid" id="prTheme">${Object.entries(window.EIN_SCENES.THEMES).map(([k, v]) => `<button data-v="${k}" class="${(E.proj.theme || 'ein') === k ? 'on' : ''}">${v.name}</button>`).join('')}</div></div>
  <div class="row" style="height:auto;display:flex;gap:8px"><button class="btn p" data-mk>سوّي الإعلان</button><button class="btn g" data-x>إلغاء</button></div>`, e => {
    const th = e.target.closest('#prTheme button'); if (th) { th.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === th)); return; }
    if (!e.target.closest('[data-mk]')) return; const v = id => $e('#' + id).value.trim(); const thk = $e('#prTheme .on')?.dataset.v || 'ein'; const logoK = thk === 'am' ? 'am' : 'ein';
    const modes = ['list', 'button', 'chart'], icons = ['check', 'bell', 'star'];
    const feats = v('prFeat').split('\n').map(x => x.split('|').map(y => y.trim())).filter(x => x[0]).slice(0, 5).map((f, i) => ({ title: f[0], sub: f[1] || '', screen: f[0], mode: modes[i % 3], icon: icons[i % 3], card: i % 2 ? '' : 'وصلك جديد', cardSub: f[0], items: modes[i % 3] === 'chart' ? 'هذا الأسبوع | 80\nالأسبوع اللي فات | 55\nقبله | 35' : modes[i % 3] === 'button' ? 'اضغط هنا\nتم' : 'العنصر الأول | 1\nالعنصر الثاني | 2\nالعنصر الثالث | 3' }));
    const grid = feats.slice(0, 4).map((f, i) => f.title + ' | ' + ['book', 'chat', 'heart', 'play'][i]).join('\n');
    const list = window.EIN_SCENES.promo({ logo: logoK, name: v('prName'), tagline: v('prTag'), l1: v('prL1'), l2: v('prL2'), features: feats, grid, g1: 'كلشي', g2: 'بمكان واحد', cta: v('prCta'), handle: v('prHandle') });
    commit('إعلان كامل'); E.proj.theme = thk; let ord = Math.max(-1, ...mainClips().map(x => x.order)) + 1; list.forEach(sc => { const c = sceneClip(sc); c.order = ord++; E.proj.clips.push(c); }); E.sel = null; closeSheet(); changed(); seek(0); toast('انسوى الإعلان، شغله وعدل أي مشهد');
  });
}
function openShapes() {
  const W = E.proj.w; const S = [['مستطيل', { type: 'rect', w: W * .8, h: 220, r: 28, color: '#0A0C0B' }], ['خط', { type: 'line', w: W * .5, h: 8, r: 0, color: BRAND.em }], ['دائرة', { type: 'circle', w: 260, h: 260, r: 0, color: BRAND.em }], ['شريط', { type: 'rect', w: W, h: 140, r: 0, color: BRAND.emD }]];
  sheet(`<h2>شكل</h2><div class="pgrid">${S.map((x, i) => `<button data-i="${i}">${x[0]}</button>`).join('')}</div><button class="btn g" data-x>سد</button>`, e => { const b = e.target.closest('[data-i]'); if (b) { addClip(baseClip('shape', { name: S[+b.dataset.i][0], shape: { ...S[+b.dataset.i][1] }, anim: { in: 'fade', out: 'fade', dur: .4, loop: 'none' } })); closeSheet(); } });
}
let sheetFn = null;
function sheet(html, fn) { $e('#edSheetBox').innerHTML = html; sheetFn = fn; $e('#edSheet').classList.add('on'); }
function closeSheet() { $e('#edSheet').classList.remove('on'); }
document.addEventListener('click', e => { const sh = e.target.closest('#edSheet'); if (!sh) return; if (e.target === sh || e.target.closest('[data-x]')) return closeSheet(); sheetFn && sheetFn(e); });

/* ---------------- timeline ---------------- */
function trState(tr) { E.proj.tstate = E.proj.tstate || {}; return E.proj.tstate[tr] || (E.proj.tstate[tr] = {}); }
function renderTimeline() {
  const box = $e('#edTlIn'); if (!box || !E.proj) return; const D = projDur() + 8, pps = E.pps, width = D * pps + OFF + 60; box.style.width = width + 'px'; const z = $e('#edZoom'); if (z) z.value = pps;
  const step = pps > 160 ? .5 : pps > 80 ? 1 : pps > 40 ? 2 : pps > 16 ? 5 : 10; let rul = `<b class="corner" style="width:${HEADW}px"></b>`; for (let s = 0; s <= D; s += step) rul += `<span style="left:${s * pps + OFF}px">${tcode(s).slice(3, 8)}</span>`; for (let s = 0; s <= D; s += step / 4) rul += `<i style="left:${s * pps + OFF}px;height:${Math.abs(s / step - Math.round(s / step)) < .01 ? 9 : 4}px"></i>`;
  const tracks = [...new Set(E.proj.clips.map(c => c.track))].filter(t => t !== 0); const vis = tracks.filter(t => t < 100).sort((a, b) => b - a); if (!vis.length) vis.push(1); const aud = tracks.filter(t => t >= 100).sort((a, b) => a - b); if (!aud.length) aud.push(100);
  const row = tr => { const st = trState(tr), au = tr >= 100; const name = tr === 0 ? 'V1' : au ? 'A' + (tr - 99) : 'V' + (tr + 1);
    return `<div class="row ${tr === 0 ? 'main' : ''} ${st.hide || st.mute ? 'hid' : ''} ${st.lock ? 'lck' : ''}" data-tr="${tr}"><div class="trh" style="width:${HEADW}px"><b>${name}</b><button data-tg="${au ? 'mute' : 'hide'}" class="${(au ? st.mute : st.hide) ? 'off' : ''}" title="${au ? 'كتم المسار' : 'إخفاء المسار'}">${ic(au ? (st.mute ? 'mute' : 'vol') : 'eye')}</button><button data-tg="lock" class="${st.lock ? 'off' : ''}" title="قفل المسار">${ic('lock')}</button></div>${E.proj.clips.filter(c => c.track === tr).map(blk).join('')}</div>`; };
  box.innerHTML = `<div class="ruler" id="edRuler">${rul}</div>${vis.map(row).join('')}${row(0)}${aud.map(row).join('')}<div id="edPh"></div><div class="snapl" id="edSnapL"></div>`; updTime();
}
function blk(c) { const lbl = c.kind === 'scene' ? (c.name + (c.scene.title ? ': ' + c.scene.title : '')) : c.kind === 'text' ? (c.text.value || '').replace(/\*/g, '').replace(/\n/g, ' ') : c.name || c.kind;
  const a = E.assets[c.src], th = c.track === 0 && a ? (a.thumb || '') : ''; return `<div class="blk ${c.id === E.sel ? 'sel' : ''}" data-id="${c.id}" style="left:${c.start * E.pps + OFF}px;width:${Math.max(12, c.dur * E.pps)}px;background:${th ? `linear-gradient(90deg,${KCOL[c.kind]}cc,${KCOL[c.kind]}66),url('${th}') left/auto 100% repeat-x` : KCOL[c.kind]}">${c.track === 0 && c.trans.type !== 'none' ? '<span class="tr"></span>' : ''}<span class="h l"></span>${escH(lbl)}<span class="h r"></span></div>`; }
function bindTimeline() {
  const tl = $e('#edTl'); let drag = null; const xAt = e => e.clientX - tl.getBoundingClientRect().left + tl.scrollLeft;
  const snapT = (t, self) => { if (!snapOn) return [t, null]; const th = 8 / E.pps; let best = null, bd = th; const pts = [E.t, 0]; E.proj.clips.forEach(k => { if (k !== self) pts.push(k.start, k.start + k.dur); }); pts.forEach(p => { const d = Math.abs(p - t); if (d < bd) { bd = d; best = p; } }); return best == null ? [t, null] : [best, best]; };
  const showSnap = p => { const l = $e('#edSnapL'); if (!l) return; if (p == null) l.style.display = 'none'; else { l.style.display = 'block'; l.style.left = (p * E.pps + OFF) + 'px'; } };
  tl.addEventListener('pointerdown', e => {
    const tg = e.target.closest('[data-tg]'); if (tg) { const tr = +tg.closest('.row').dataset.tr, st = trState(tr); st[tg.dataset.tg] = !st[tg.dataset.tg]; renderTimeline(); needDraw = true; scheduleSave(); return; }
    if (e.target.closest('.trh')) return; const x = xAt(e); const b = e.target.closest('.blk');
    if (!b) { seek((x - OFF) / E.pps); drag = { mode: 'seek' }; tl.setPointerCapture(e.pointerId); if (!e.target.closest('#edRuler')) { E.sel = null; renderTimeline(); renderProps(); } return; }
    const c = E.proj.clips.find(k => k.id === b.dataset.id); if (!c) return;
    if (curTool === 'razor') { E.t = (x - OFF) / E.pps; splitClip(c); seek(E.t); return; }
    if (E.sel !== c.id) { E.sel = c.id; renderProps(); tl.querySelectorAll('.blk.sel').forEach(z => z.classList.remove('sel')); b.classList.add('sel'); needDraw = true; }
    if (trState(c.track).lock) return;
    const mode = e.target.classList.contains('l') ? 'l' : e.target.classList.contains('r') ? 'r' : 'move';
    drag = { mode, c, x0: e.clientX, s0: c.start, d0: c.dur, i0: c.in, moved: false, el: b, y0: e.clientY }; tl.setPointerCapture(e.pointerId);
  });
  tl.addEventListener('pointermove', e => {
    if (!drag) return; if (drag.mode === 'seek') { seek((xAt(e) - OFF) / E.pps); return; }
    const dx = (e.clientX - drag.x0) / E.pps; if (!drag.moved && Math.abs(e.clientX - drag.x0) < 4 && Math.abs(e.clientY - drag.y0) < 4) return; if (!drag.moved) { commit(drag.mode === 'move' ? 'تحريك مقطع' : 'تعديل طول مقطع'); drag.moved = true; }
    const c = drag.c, a = E.assets[c.src], maxSrc = a && (a.type === 'video' || a.type === 'audio') ? a.dur : Infinity; let sp = null;
    if (drag.mode === 'move' && c.track !== 0) { let st = Math.max(0, drag.s0 + dx); const [s1, p1] = snapT(st, c), [e1, p2] = snapT(st + c.dur, c); if (p1 != null) { st = s1; sp = p1; } else if (p2 != null) { st = e1 - c.dur; sp = p2; } c.start = Math.max(0, st);
      const r = [...tl.querySelectorAll('.row')].find(rw => { const bb = rw.getBoundingClientRect(); return e.clientY >= bb.top && e.clientY <= bb.bottom; }); if (r) { const tr = +r.dataset.tr; if (tr !== 0 && (tr >= 100) === (c.kind === 'audio') && !trState(tr).lock) c.track = tr; } }
    else if (drag.mode === 'l') { let d = Math.min(dx, drag.d0 - .2); if (c.track !== 0) { const [s1, p] = snapT(drag.s0 + d, c); if (p != null) { d = s1 - drag.s0; sp = p; } } if (maxSrc !== Infinity) d = Math.max(d, -drag.i0 / c.speed); if (c.track !== 0) d = Math.max(d, -drag.s0); c.dur = drag.d0 - d; c.in = drag.i0 + d * c.speed; if (c.track !== 0) c.start = drag.s0 + d; }
    else if (drag.mode === 'r') { let nd = drag.d0 + dx; const [e1, p] = snapT(c.start + nd, c); if (p != null) { nd = e1 - c.start; sp = p; } c.dur = clamp(nd, .2, (maxSrc - c.in) / c.speed); }
    showSnap(sp); layoutMain(); drag.el.style.left = (c.start * E.pps + OFF) + 'px'; drag.el.style.width = Math.max(12, c.dur * E.pps) + 'px'; needDraw = true; syncMedia(E.t, false);
  });
  const end = () => { showSnap(null); if (drag && drag.moved) { renderTimeline(); renderProps(); scheduleSave(); } drag = null; };
  tl.addEventListener('pointerup', end); tl.addEventListener('pointercancel', end);
  tl.addEventListener('wheel', e => { if (e.ctrlKey || e.altKey) { e.preventDefault(); E.pps = clamp(E.pps * (e.deltaY < 0 ? 1.15 : .87), 8, 400); renderTimeline(); } }, { passive: false });
}

/* ---------------- canvas interaction ---------------- */
function bindCanvas() {
  const pts = new Map(); let st = null;
  const toCv = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
  cv.addEventListener('pointerdown', e => { const c = selClip(); cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, toCv(e));
    // tap to select topmost visual under finger
    if (pts.size === 1) { const p = toCv(e); const hit = E.proj.clips.filter(k => isVis(k) && k.track > 0 && E.t >= k.start && E.t <= k.start + k.dur).sort((a, b) => b.track - a.track).find(k => { const b = boundsOf(k); return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; });
      if (hit && hit.id !== E.sel) { E.sel = hit.id; renderTimeline(); renderProps(); needDraw = true; } }
    const s = selClip(); if (!s || !isVis(s)) return; st = { tf: { ...s.tf }, p0: [...pts.values()].map(v => ({ ...v })), moved: false };
  });
  cv.addEventListener('pointermove', e => { if (!st || !pts.has(e.pointerId)) return; pts.set(e.pointerId, toCv(e)); const c = selClip(); if (!c) return; const P = [...pts.values()];
    if (!st.moved) { commit('تحريك بالشاشة'); st.moved = true; }
    if (P.length === 1 && st.p0.length === 1) { c.tf.x = st.tf.x + (P[0].x - st.p0[0].x); c.tf.y = st.tf.y + (P[0].y - st.p0[0].y); }
    else if (P.length >= 2 && st.p0.length >= 2) { const d0 = Math.hypot(st.p0[0].x - st.p0[1].x, st.p0[0].y - st.p0[1].y), d1 = Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y); c.tf.scale = clamp(st.tf.scale * d1 / (d0 || 1), .05, 8); }
    if (c.kf.length) setKfAtPlayhead(c, false); needDraw = true; });
  const up = e => { pts.delete(e.pointerId); if (st && st.moved) { renderProps(); scheduleSave(); } if (!pts.size) st = null; else { const c = selClip(); if (c) st = { tf: { ...c.tf }, p0: [...pts.values()].map(v => ({ ...v })), moved: true }; } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { const c = selClip(); if (!c || !isVis(c)) return; e.preventDefault(); c.tf.scale = clamp(c.tf.scale * (e.deltaY < 0 ? 1.06 : .94), .05, 8); if (c.kf.length) setKfAtPlayhead(c, false); needDraw = true; renderPropsSoon(); scheduleSave(); }, { passive: false });
}
let rpT = 0; function renderPropsSoon() { clearTimeout(rpT); rpT = setTimeout(renderProps, 150); }
function setKfAtPlayhead(c, doCommit = true) { const lt = clamp(E.t - c.start, 0, c.dur); if (doCommit) commit('كي فريم'); const ex = c.kf.find(k => Math.abs(k.t - lt) < .05); const v = { x: c.tf.x, y: c.tf.y, scale: c.tf.scale, rot: c.tf.rot, opacity: c.tf.opacity }; if (ex) ex.v = v; else c.kf.push({ t: +lt.toFixed(2), v }); c.kf.sort((a, b) => a.t - b.t); }

/* ---------------- properties panel ---------------- */
let ptab = 'edit';
function renderProps() {
  const P = $e('#edProps'); if (!P || !E.proj) return; const c = selClip(); renderMTools();
  if (!c) { P.innerHTML = `<h2>المشروع</h2>
   <div class="f"><label>القياس</label><div class="pgrid" data-pa="aspect">${Object.keys(ASPECTS).map(k => `<button data-v="${k}" class="${E.proj.aspect === k ? 'on' : ''}">${k}</button>`).join('')}</div></div>
   <div class="prow">لون الخلفية<input type="color" data-pp="bg" value="${E.proj.bg}"><span></span></div>
   ${window.EIN_SCENES ? `<div class="f"><label>هوية مشاهد الإعلان</label><div class="pgrid" data-pa="theme">${Object.entries(EIN_SCENES.THEMES).map(([k, v]) => `<button data-v="${k}" class="${(E.proj.theme || 'ein') === k ? 'on' : ''}">${v.name}</button>`).join('')}</div></div><div class="prow">لون خاص<input type="color" data-pp="acc" value="${theme().acc}"><button class="btn g" data-pa-reset style="min-height:32px;padding:4px 8px;font-size:12px">رجعه</button></div>` : ''}
   <div class="f"><label>مؤثرات صوتية خفيفة</label><div class="pgrid" data-pa="sfx"><button data-v="1" class="${E.proj.sfx !== false ? 'on' : ''}">شغالة</button><button data-v="0" class="${E.proj.sfx === false ? 'on' : ''}">طافية</button></div></div>
   <div class="hint">دوس على أي مقطع بالتايم لاين أو بالشاشة حتى تعدله. اسحب أطراف المقطع حتى تقصه، واسحبه من نصه حتى تحركه. بالشاشة اسحب العنصر حتى تحركه، وبإصبعين تكبره. وبالحاسبة: المسافة تشغل، و S يقص، و Delete يحذف.</div>`; return; }
  const tabs = [['edit', 'تعديل'], ['motion', 'حركة']]; if (c.kind === 'text') tabs.splice(1, 0, ['text', 'النص']); if (c.kind === 'video' || c.kind === 'image') tabs.push(['filter', 'فلاتر']); if (c.kind === 'video' || c.kind === 'audio') tabs.push(['audio', 'صوت وسرعة']); if (c.track === 0 && mainClips()[0]?.id !== c.id) tabs.push(['trans', 'انتقال']); if (c.kind === 'shape' || c.kind === 'logo') tabs.splice(1, 0, ['look', 'الشكل']); if (c.kind === 'scene') tabs.unshift(['scene', 'المشهد']);
  if (!tabs.some(t => t[0] === ptab)) ptab = c.kind === 'scene' ? 'scene' : 'edit';
  const rng = (label, path, min, max, step, val, unit = '') => `<div class="prow">${label}<input type="range" data-p="${path}" min="${min}" max="${max}" step="${step}" value="${val}"><output>${(+val).toFixed(step < 1 ? (step < .1 ? 2 : 1) : 0)}${unit}</output></div>`;
  const sel = (path, obj, val) => `<div class="pgrid" data-ps="${path}">${Object.entries(obj).map(([k, v]) => `<button data-v="${k}" class="${val === k ? 'on' : ''}">${Array.isArray(v) ? v[0] : v}</button>`).join('')}</div>`;
  let h = `<div class="etabs">${tabs.map(t => `<button data-tab="${t[0]}" class="${t[0] === ptab ? 'on' : ''}">${t[1]}</button>`).join('')}</div>`;
  if (ptab === 'scene') { const S = window.EIN_SCENES, sc = c.scene; const inp = (k, l, ta) => `<div class="f"><label>${l}</label>${ta ? `<textarea data-sc="${k}" rows="4">${escH(sc[k] || '')}</textarea>` : `<input type="text" data-sc="${k}" value="${escH(sc[k] || '')}">`}</div>`;
    const logoSel = 'logo' in sc ? `<div class="f"><label>الشعار</label>${sel('scene.logo', { ein: 'عين', am: 'AM', img: 'صورة من جهازك' }, sc.logo)}</div>${sc.logo === 'img' ? `<button class="btn g" data-act="scimg" style="width:100%;margin-bottom:12px">اختار صورة الشعار</button>` : ''}` : '';
    h += `<div class="f"><label>نوع المشهد</label>${sel('scene.type', Object.fromEntries(Object.entries(S.TYPES).map(([k, v]) => [k, v.n])), sc.type)}</div>` + logoSel;
    if (sc.type === 'intro') h += inp('sub', 'السطر تحت الشعار');
    if (sc.type === 'headline') h += inp('l1', 'السطر الأول') + inp('l2', 'السطر الثاني') + inp('big', 'الكلمة الكبيرة');
    if (sc.type === 'phone') h += inp('title', 'عنوان الميزة') + inp('sub', 'الشرح') + `<div class="f"><label>شنو يطلع بالشاشة</label>${sel('scene.mode', { list: 'قائمة', button: 'زر يندگ', chart: 'رسم بياني', image: 'صورة شاشة حقيقية' }, sc.mode)}</div>` +
      (sc.mode === 'image' ? `<button class="btn t" data-act="scimg" style="width:100%;margin-bottom:12px">اختار صورة الشاشة</button><div class="hint" style="margin-bottom:12px">إذا الصورة طويلة، تنزل بالشاشة وحدها مثل السكرول.</div>` : inp('screen', 'عنوان الشاشة') + inp('items', sc.mode === 'chart' ? 'الأعمدة: الاسم | الرقم من 100' : sc.mode === 'button' ? 'كلمة الزر، والسطر الثاني بعد الضغط' : 'العناصر: الاسم | القيمة', true)) +
      inp('card', 'الإشعار اللي يطلع (فارغ = بدون)') + inp('cardSub', 'سطر فوگ الإشعار') + `<div class="f"><label>لون الإشعار</label>${sel('scene.cardDark', { true: 'غامق', false: 'فاتح' }, String(!!sc.cardDark))}</div><div class="f"><label>الأيقونة</label>${sel('scene.icon', S.ICON_NAMES, sc.icon)}</div>`;
    if (sc.type === 'grid') h += inp('items', 'المربعات: الاسم | الأيقونة', true) + `<div class="hint" style="margin-bottom:12px">الأيقونات: ${Object.entries(S.ICON_NAMES).map(([k, v]) => k + ' ' + v).join('، ')}</div>` + inp('l1', 'السطر الأول') + inp('l2', 'السطر الملون');
    if (sc.type === 'end') h += inp('brand', 'الاسم') + inp('sub', 'السطر التعريفي') + inp('cta', 'الجملة الأخيرة') + inp('handle', 'اليوزر');
    h += `<div class="prow">المدة<input type="number" step="0.1" data-n="dur" value="${c.dur.toFixed(2)}"><span class="num" style="font-size:12px">ث</span></div>`;
  } else if (ptab === 'edit') {
    h += `<div class="prow">البداية<input type="number" step="0.1" data-n="start" value="${c.start.toFixed(2)}" ${c.track === 0 ? 'disabled' : ''}><span class="num" style="font-size:12px">ث</span></div>
    <div class="prow">المدة<input type="number" step="0.1" data-n="dur" value="${c.dur.toFixed(2)}"><span class="num" style="font-size:12px">ث</span></div>
    ${rng('الشفافية', 'tf.opacity', 0, 1, .01, c.tf.opacity)}${isVis(c) ? rng('الحجم', 'tf.scale', .05, 4, .01, c.tf.scale) + rng('يمين يسار', 'tf.x', -E.proj.w, E.proj.w, 1, c.tf.x) + rng('فوگ جوه', 'tf.y', -E.proj.h, E.proj.h, 1, c.tf.y) + rng('الدوران', 'tf.rot', -180, 180, 1, c.tf.rot, '°') : ''}
    ${(c.kind === 'video' || c.kind === 'image') ? `<div class="f"><label>الملاءمة</label>${sel('fit', { cover: 'يملي الشاشة', contain: 'كامل بالنص' }, c.fit)}</div><div class="f"><label>حركة كاميرا (زوم)</label>${sel('zoom.type', { none: 'بدون', in: 'يقرب', out: 'يبعد', pan: 'يمشي' }, c.zoom.type)}</div>${c.zoom.type !== 'none' ? rng('قوة الحركة', 'zoom.amt', .05, .6, .01, c.zoom.amt) : ''}` : ''}
    <div class="row" style="height:auto;gap:6px;display:flex;flex-wrap:wrap;margin-top:8px">
     ${c.track === 0 ? `<button class="btn g" data-act="left">قدمه</button><button class="btn g" data-act="right">أخره</button>` : (isVis(c) ? `<button class="btn g" data-act="up">لفوگ</button><button class="btn g" data-act="down">لجوه</button>` : '')}
     <button class="btn g" data-act="split">قص</button><button class="btn g" data-act="dup">نسخ</button>${(c.kind === 'video' || c.kind === 'audio') ? `<button class="btn t" data-act="cap">ترجمة تلقائية</button>` : ''}<button class="btn g" data-act="del" style="color:var(--bad)">حذف</button></div>`;
  } else if (ptab === 'text') {
    const T = c.text;
    h += `<div class="f"><label>النص</label><textarea data-tv="value" rows="3">${escH(T.value)}</textarea><div class="hint">الكلمة بين نجمتين تطلع ملونة، مثل *عين*.</div></div>
    <div class="f"><label>الخط</label>${sel('text.font', FONT_NAMES, T.font)}</div>${rng('حجم الخط', 'text.size', 20, 260, 1, T.size)}${rng('عرض السطر', 'text.width', 0, E.proj.w * 1.2, 10, T.width || 0)}
    <div class="prow">اللون<input type="color" data-pc="text.color" value="${T.color}"><span></span></div><div class="prow">لون التمييز<input type="color" data-pc="text.hi" value="${T.hi}"><span></span></div>
    <div class="f"><label>المحاذاة</label>${sel('text.align', { right: 'يمين', center: 'نص', left: 'يسار' }, T.align)}</div>
    <div class="f"><label>خلفية للنص</label>${sel('text.box', { true: 'تطلع', false: 'لا' }, String(!!T.box))}</div>${T.box ? `<div class="prow">لون الخلفية<input type="color" data-pc="text.boxColor" value="${T.boxColor}"><span></span></div>${rng('شفافيتها', 'text.boxOp', 0, 1, .01, T.boxOp ?? .75)}` : ''}
    ${rng('حدود الخط', 'text.stroke', 0, 20, 1, T.stroke || 0)}${T.stroke ? `<div class="prow">لون الحدود<input type="color" data-pc="text.strokeColor" value="${T.strokeColor}"><span></span></div>` : ''}
    <div class="f"><label>ظل</label>${sel('text.shadow', { true: 'يطلع', false: 'لا' }, String(!!T.shadow))}</div>${c.cap ? `<button class="btn t" data-act="capall" style="width:100%">طبق هذا الشكل على كل الترجمة</button>` : ''}`;
  } else if (ptab === 'look') {
    if (c.kind === 'logo') h += `${rng('الحجم', 'size', 60, 1000, 1, c.size || 300)}<div class="prow">اللون<input type="color" data-pc="color" value="${c.color || BRAND.em}"><span></span></div>`;
    else h += `${rng('العرض', 'shape.w', 4, E.proj.w * 1.5, 1, c.shape.w)}${c.shape.type !== 'circle' ? rng(c.shape.type === 'line' ? 'السماكة' : 'الارتفاع', 'shape.h', 2, E.proj.h, 1, c.shape.h) : ''}${c.shape.type === 'rect' ? rng('تدوير الزوايا', 'shape.r', 0, 200, 1, c.shape.r) : ''}<div class="prow">اللون<input type="color" data-pc="shape.color" value="${c.shape.color}"><span></span></div>`;
  } else if (ptab === 'motion') {
    h += `<div class="f"><label>حركة الدخول</label>${sel('anim.in', ANIMS, c.anim.in)}</div><div class="f"><label>حركة الخروج</label>${sel('anim.out', Object.fromEntries(Object.entries(ANIMS).filter(([k]) => k !== 'type' && k !== 'draw')), c.anim.out)}</div>
    ${rng('مدة الحركة', 'anim.dur', .1, 3, .1, c.anim.dur, 'ث')}<div class="f"><label>حركة مستمرة</label>${sel('anim.loop', LOOPS, c.anim.loop)}</div>
    <h2 style="margin-top:14px">كي فريمز</h2><div class="hint">حرك المؤشر لوقت معين، غير المكان أو الحجم أو الدوران، ودوس «ثبت هنا». العنصر يتحرك بين النقاط بنعومة.</div>
    <div class="kfl">${c.kf.map((k, i) => `<button data-kf="${i}" title="امسح">${k.t.toFixed(1)}ث ×</button>`).join('') || '<span class="hint">ماكو نقاط لحد الآن.</span>'}</div>
    <div class="row" style="height:auto;display:flex;gap:6px;flex-wrap:wrap"><button class="btn p" data-act="kf">ثبت هنا</button>${c.kf.length ? '<button class="btn g" data-act="kfclear">امسح الكل</button>' : ''}</div>`;
  } else if (ptab === 'filter') {
    h += `<div class="f"><label>فلتر جاهز</label>${sel('filter.preset', PRESETS, c.filter.preset)}</div>${rng('الإضاءة', 'filter.bright', 30, 180, 1, c.filter.bright, '%')}${rng('التباين', 'filter.contrast', 30, 180, 1, c.filter.contrast, '%')}${rng('التشبع', 'filter.sat', 0, 200, 1, c.filter.sat, '%')}${rng('درجة اللون', 'filter.hue', -180, 180, 1, c.filter.hue, '°')}${rng('ضباب', 'filter.blur', 0, 30, .5, c.filter.blur)}<div class="hint">الفلاتر تشتغل بكروم وسفاري الحديث.</div>`;
  } else if (ptab === 'audio') {
    h += `${rng('الصوت', 'volume', 0, 2, .01, c.volume)}<div class="f"><label>كتم</label>${sel('muted', { false: 'شغال', true: 'مكتوم' }, String(!!c.muted))}</div>${rng('ظهور الصوت', 'fadeIn', 0, 5, .1, c.fadeIn, 'ث')}${rng('اختفاء الصوت', 'fadeOut', 0, 5, .1, c.fadeOut, 'ث')}
    <div class="f"><label>السرعة</label><div class="pgrid" data-speed>${[.25, .5, .75, 1, 1.25, 1.5, 2, 3].map(v => `<button data-v="${v}" class="${c.speed === v ? 'on' : ''}">${v}×</button>`).join('')}</div></div>`;
  } else if (ptab === 'trans') {
    h += `<div class="f"><label>الانتقال من المقطع اللي قبله</label>${sel('trans.type', TRANS, c.trans.type)}</div>${c.trans.type !== 'none' ? rng('مدة الانتقال', 'trans.dur', .2, 2, .1, c.trans.dur, 'ث') : ''}`;
  }
  P.innerHTML = h;
}
function setPath(o, path, v) { const k = path.split('.'); let x = o; for (let i = 0; i < k.length - 1; i++) x = x[k[i]]; x[k[k.length - 1]] = v; }
function bindProps() {
  const P = $e('#edProps'); let rc = false;
  P.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'); if (t) { ptab = t.dataset.tab; renderProps(); return; }
    const pt = e.target.closest('[data-pa=theme] button'); if (pt) { commit(); E.proj.theme = pt.dataset.v; delete E.proj.acc; delete E.proj.acc2; changed(); return; }
    const pf = e.target.closest('[data-pa=sfx] button'); if (pf) { E.proj.sfx = pf.dataset.v === '1'; renderProps(); scheduleSave(); return; }
    if (e.target.closest('[data-pa-reset]')) { delete E.proj.acc; delete E.proj.acc2; changed(); return; }
    const c = selClip(); const pa = e.target.closest('[data-pa=aspect] button'); if (pa) { commit(); E.proj.aspect = pa.dataset.v; [E.proj.w, E.proj.h] = ASPECTS[pa.dataset.v]; fitCanvas(); changed(); return; }
    if (!c) return;
    const ps = e.target.closest('[data-ps] button'); if (ps) { commit(); let v = ps.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false; const path = ps.parentElement.dataset.ps; setPath(c, path, v);
      if (path === 'filter.preset') Object.assign(c.filter, { bright: 100, contrast: 100, sat: 100, hue: 0 }); if (path === 'scene.type') { const T = window.EIN_SCENES.TYPES[v]; c.scene = Object.assign({}, T.def, { type: v, logo: c.scene.logo || 'ein' }); c.name = T.n; } changed(); if (path.startsWith('anim')) { E.t = c.start; seek(c.start); play(); setTimeout(() => { if (E.playing && E.t > c.start + Math.min(c.dur, 2.5)) pause(); }, 2600); } return; }
    const sp = e.target.closest('[data-speed] button'); if (sp) { commit(); const v = +sp.dataset.v, a = E.assets[c.src]; const srcLen = c.dur * c.speed; c.speed = v; c.dur = srcLen / v; if (a) c.dur = Math.min(c.dur, (a.dur - c.in) / v); changed(); return; }
    const kf = e.target.closest('[data-kf]'); if (kf) { commit(); c.kf.splice(+kf.dataset.kf, 1); changed(); return; }
    const act = e.target.closest('[data-act]'); if (!act) return; const A = act.dataset.act;
    if (A === 'left' || A === 'right') { commit(); const mc = mainClips(), i = mc.indexOf(c), j = A === 'left' ? i - 1 : i + 1; if (j < 0 || j >= mc.length) return; [mc[i].order, mc[j].order] = [mc[j].order, mc[i].order]; changed(); }
    else if (A === 'up' || A === 'down') { commit(); c.track = Math.max(1, Math.min(99, c.track + (A === 'up' ? 1 : -1))); changed(); }
    else if (A === 'kf') { setKfAtPlayhead(c); changed(); toast('انثبتت نقطة عند ' + (E.t - c.start).toFixed(1) + ' ثانية'); }
    else if (A === 'kfclear') { commit(); c.kf = []; changed(); }
    else if (A === 'capall') { commit(); E.proj.clips.filter(x => x.cap).forEach(x => { const v = x.text.value; x.text = { ...c.text, value: v }; x.tf = { ...c.tf }; }); changed(); toast('انطبق على كل الترجمة'); }
    else if (A === 'scimg') { const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.onchange = async () => { if (!f.files[0]) return; const a = await addAsset(f.files[0], f.files[0].name); commit(); c.scene.img = a.id; changed(); }; f.click(); }
    else if (A === 'cap') autoCaptions(); else tool(A);
  });
  P.addEventListener('input', e => { const c = selClip(); const el = e.target;
    if (el.dataset.pp === 'bg') { E.proj.bg = el.value; needDraw = true; scheduleSave(); return; } if (el.dataset.pp === 'acc') { E.proj.acc = el.value; const n = parseInt(el.value.slice(1), 16); E.proj.acc2 = '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v * .72).toString(16).padStart(2, '0')).join(''); needDraw = true; scheduleSave(); return; } if (!c) return;
    if (!rc) { commit('تعديل ' + (c.name || 'الخصائص')); rc = true; }
    if (el.dataset.p) { setPath(c, el.dataset.p, +el.value); const o = el.parentElement.querySelector('output'); if (o) o.textContent = (+el.value).toFixed(+el.step < 1 ? (+el.step < .1 ? 2 : 1) : 0); if (el.dataset.p.startsWith('tf.') && c.kf.length) setKfAtPlayhead(c, false); if (el.dataset.p === 'trans.dur') layoutMain(); }
    else if (el.dataset.pc) setPath(c, el.dataset.pc, el.value); else if (el.dataset.tv) c.text.value = el.value; else if (el.dataset.sc) c.scene[el.dataset.sc] = el.value;
    needDraw = true; scheduleSave(); });
  P.addEventListener('change', e => { rc = false; const c = selClip(); const el = e.target; if (c && el.dataset.n) { commit(); const v = Math.max(el.dataset.n === 'dur' ? .2 : 0, +el.value || 0); const a = E.assets[c.src]; c[el.dataset.n] = el.dataset.n === 'dur' && a && a.type !== 'image' ? Math.min(v, (a.dur - c.in) / c.speed) : v; changed(); } else if (c) renderTimeline(); });
}

/* ---------------- auto captions (Gemini) ---------------- */
async function autoCaptions() {
  const c = selClip(); const src = c && (c.kind === 'video' || c.kind === 'audio') ? c : E.proj.clips.find(k => k.kind === 'video' || k.kind === 'audio');
  if (!src) return toast('ضيف فيديو أو صوت أول'); if (!(typeof GK === 'function' && GK())) return toast('حط مفتاح Gemini بالإعدادات');
  const a = E.assets[src.src]; const hint = $e('#edExHint'); const bar = $e('#edExBar'); bar.style.display = '';
  try {
    hint.textContent = 'دا يرفع للذكاء...'; const f = await gUpload(a.blob, p => { bar.firstElementChild.style.width = (p * 100) + '%'; hint.textContent = 'دا يرفع للذكاء ' + Math.round(p * 100) + '٪'; });
    hint.textContent = 'دا يسمع ويكتب الترجمة...';
    const from = src.in, to = src.in + src.dur * src.speed;
    const out = await gGen([{ file_data: { mime_type: f.mimeType, file_uri: f.uri } }, { text: `اكتب ترجمة (كابشن) للكلام بهذا الملف من الثانية ${from.toFixed(1)} الى ${to.toFixed(1)} بس.
القواعد: الكلام الحرفي مثل ما انحچى بلهجته، بدون تشكيل، كل سطر من 2 الى 7 كلمات، والأوقات بالثواني من بداية الملف، ومتتالية بدون تداخل.
ارجع JSON بس: {"captions":[{"s":1.2,"e":3.4,"text":"..."}]}` }]);
    const j = JSON.parse(out.replace(/^```json|```$/g, '')); const caps = (j.captions || []).filter(x => x.e > from && x.s < to);
    if (!caps.length) throw new Error('empty'); commit(); const tr = freeTrack(src.start, src.dur, false) + 0;
    const proto = E.proj.clips.find(x => x.cap);
    caps.forEach(x => { const st = src.start + (Math.max(x.s, from) - src.in) / src.speed, en = src.start + (Math.min(x.e, to) - src.in) / src.speed; if (en - st < .15) return;
      const k = textClip(String(x.text || ''), { name: 'ترجمة', cap: true, start: st, dur: en - st, track: tr, anim: { in: 'pop', out: 'none', dur: .15, loop: 'none' }, tf: proto ? { ...proto.tf } : { x: 0, y: E.proj.h * .25, scale: 1, rot: 0, opacity: 1 }, text: proto ? { ...proto.text } : { size: 64, box: true, shadow: false } });
      k.text.value = String(x.text || ''); E.proj.clips.push(k); });
    E.sel = null; changed(); hint.textContent = 'انضافت ' + caps.length + ' سطر ترجمة. دوس على أي سطر حتى تعدله.';
  } catch (e) { console.error(e); hint.textContent = 'ما گدرت أسوي الترجمة، جرب مرة ثانية.'; }
  bar.style.display = 'none';
}

/* ---------------- export ---------------- */
function openExport() {
  if (!E.proj.clips.length) return toast('المشروع فاضي');
  sheet(`<h2>تصدير الفيديو</h2><div class="hint" style="margin-bottom:12px">القياس ${E.proj.aspect}، والمدة ${fmt(projDur())}. التصدير ياخذ نفس وقت الفيديو، خلي الصفحة مفتوحة.</div>
  <div class="f"><label>الجودة</label><div class="pgrid" data-q><button data-v="6" >عادية</button><button data-v="10" class="on">عالية</button><button data-v="16">أعلى</button></div></div>
  <div class="row" style="height:auto;display:flex;gap:8px"><button class="btn p" data-go-export>صدّر هسه</button><button class="btn g" data-x>إلغاء</button></div>`, e => {
    const q = e.target.closest('[data-q] button'); if (q) { q.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === q)); return; }
    if (e.target.closest('[data-go-export]')) { const mb = +($e('[data-q] .on')?.dataset.v || 10); closeSheet(); doExport(mb); }
  });
}
async function doExport(mbps) {
  if (E.exporting) return; pause(); await fontsReady(); ensureAudio(); await E.actx.resume(); Object.values(E.media).forEach(attachGain); E.proj.clips.forEach(c => { const m = clipMedia(c); if (m) attachGain(m); });
  const mime = pickMime(); if (!mime) return toast('المتصفح ما يدعم التصدير، جرب كروم أو سفاري');
  E.exporting = true; E.sel = null; const bar = $e('#edExBar'), hint = $e('#edExHint'); bar.style.display = ''; hint.textContent = 'دا يجهز...';
  E.t = 0; syncMedia(0, false); await new Promise(r => setTimeout(r, 600)); draw(0);
  const stream = cv.captureStream(30); E.dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: mbps * 1e6 }); const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data); const done = new Promise(r => rec.onstop = r);
  const D = projDur(); sfxLast = -1; rec.start(250); const t0 = performance.now();
  await new Promise(res => { const step = () => { const t = (performance.now() - t0) / 1000; if (t >= D) return res(); E.t = t; syncMedia(t, true); runCues(t); draw(t); bar.firstElementChild.style.width = (t / D * 100) + '%'; hint.textContent = 'دا يصدر ' + Math.round(t / D * 100) + '٪'; requestAnimationFrame(step); }; requestAnimationFrame(step); });
  draw(D - .01); await new Promise(r => setTimeout(r, 250)); rec.stop(); await done; Object.values(E.media).forEach(m => m.el.pause());
  const blob = new Blob(chunks, { type: mime.split(';')[0] }); E.exporting = false; bar.style.display = 'none';
  hint.textContent = 'خلص التصدير.' + (blob.type.includes('webm') ? ' طلع webm، إذا الإنستا ما قبله صدّر من سفاري.' : '');
  await saveFile(blob, (E.proj.name || 'ein').replace(/[^\p{L}\p{N} _-]/gu, '') + '-' + Date.now() + (blob.type.includes('mp4') ? '.mp4' : '.webm')); E.t = 0; needDraw = true; updTime();
}

/* ---------------- projects ---------------- */
async function openProjects() {
  let all = []; try { all = (await IDB.all('projects')).filter(p => !String(p.id).startsWith('hist_')); } catch (e) { } all.sort((a, b) => b.updated - a.updated);
  sheet(`<h2>مشاريعي</h2><div class="f"><label>مشروع جديد</label><div class="pgrid" data-new>${Object.keys(ASPECTS).map(k => `<button data-v="${k}">${k}</button>`).join('')}</div></div>
  <div class="plist">${all.map(p => `<div class="pi"><b>${escH(p.name)}</b><span class="num" style="font-size:11px;color:var(--faint)">${p.aspect}</span><button class="btn t" data-open="${p.id}" style="min-height:36px;padding:6px 12px">افتح</button><button class="btn g" data-delp="${p.id}" style="min-height:36px;padding:6px 10px">امسح</button></div>`).join('') || '<div class="empty">ماكو مشاريع.</div>'}</div><button class="btn g" data-x>سد</button>`, async e => {
    const n = e.target.closest('[data-new] button'); if (n) { closeSheet(); await openProject(newProject(n.dataset.v)); return; }
    const o = e.target.closest('[data-open]'); if (o) { closeSheet(); await openProject(await IDB.get('projects', o.dataset.open)); return; }
    const d = e.target.closest('[data-delp]'); if (d && confirm('تمسح هذا المشروع؟')) { await IDB.del('projects', d.dataset.delp); IDB.del('projects', 'hist_' + d.dataset.delp).catch(() => { }); if (E.proj && E.proj.id === d.dataset.delp) await openProject(newProject()); openProjects(); }
  });
}
async function openProject(p) {
  pause(); Object.values(E.media).forEach(m => m.el.pause()); E.media = {}; E.proj = p; E.undo = []; E.redo = []; E.sel = null; E.t = 0;
  try { const h = await IDB.get('projects', 'hist_' + p.id); if (h) { E.undo = h.hist || []; E.redo = h.redo || []; } } catch (e) { }
  const ids = [...new Set([...(p.assets || []), ...p.clips.map(c => c.src).filter(Boolean), ...p.clips.map(c => c.scene && c.scene.img).filter(Boolean)])];
  for (const id of ids) if (!E.assets[id]) { const a = await IDB.get('assets', id).catch(() => null); if (a) await loadAsset(a); }
  afterLoad(); scheduleSave();
}
function afterLoad() { fitCanvas(); renderBin(); $e('#edName').value = E.proj.name; layoutMain(); renderTimeline(); renderProps(); syncMedia(E.t, false); needDraw = true; updTime(); }
function fitCanvas() { cv.width = E.proj.w; cv.height = E.proj.h; fitMonitor(); needDraw = true; }

/* ---------------- public API (podcast → editor) ---------------- */
window.EIN_EDITOR = {
  async importClip(blob, start, end, captions, title) {
    go('edit'); if (!E.proj) await init(); await openProject(newProject('9:16')); E.proj.name = title || 'مقطع بودكاست'; $e('#edName').value = E.proj.name;
    const a = await addAsset(blob, 'podcast'); const v = baseClip('video', { src: a.id, name: title || 'بودكاست', track: 0, in: start, dur: end - start, anim: { in: 'none', out: 'none', dur: .5, loop: 'none' } }); v.order = 0; E.proj.clips.push(v);
    if (title) E.proj.clips.push(Object.assign(textClip(title, { name: 'عنوان', start: 0, dur: end - start, track: 2, tf: { x: 0, y: -E.proj.h * .34, scale: 1, rot: 0, opacity: 1 }, anim: { in: 'down', out: 'fade', dur: .5, loop: 'none' }, text: { size: 62, box: true } })));
    (captions || []).forEach(x => { const st = Math.max(0, x.s - start), en = Math.min(end, x.e) - start; if (en - st < .15) return; const k = textClip(x.text, { name: 'ترجمة', cap: true, start: st, dur: en - st, track: 1, anim: { in: 'pop', out: 'none', dur: .15, loop: 'none' }, tf: { x: 0, y: E.proj.h * .25, scale: 1, rot: 0, opacity: 1 }, text: { size: 64, box: true, shadow: false } }); k.text.value = x.text; E.proj.clips.push(k); });
    afterLoad(); scheduleSave(); toast('انفتح المقطع بالمحرر');
  }
};

/* ---------------- init ---------------- */
let inited = false;
async function init() {
  if (inited) return; inited = true; injectCSS(); buildUI(); bindProps();
  let p = null; try { const id = localStorage.getItem('ein_lastproj'); if (id) p = await IDB.get('projects', id); } catch (e) { }
  await openProject(p || newProject()); loop();
}
window.EIN_EDITOR.init = init; window.EIN_EDITOR.pause = () => { if (E.playing) pause(); };
})();
