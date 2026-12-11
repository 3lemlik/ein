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
function scheduleSave() { clearTimeout(saveT); saveT = setTimeout(async () => { if (!E.proj) return; E.proj.updated = Date.now(); try { await IDB.put('projects', JSON.parse(JSON.stringify(E.proj))); localStorage.setItem('ein_lastproj', E.proj.id); } catch (e) { } }, 700); }
function commit() { E.undo.push(JSON.stringify(E.proj)); if (E.undo.length > 60) E.undo.shift(); E.redo = []; }
function changed() { layoutMain(); renderTimeline(); renderProps(); needDraw = true; scheduleSave(); }
function undo() { if (!E.undo.length) return; E.redo.push(JSON.stringify(E.proj)); E.proj = JSON.parse(E.undo.pop()); afterLoad(); }
function redo() { if (!E.redo.length) return; E.undo.push(JSON.stringify(E.proj)); E.proj = JSON.parse(E.redo.pop()); afterLoad(); }

/* ---------------- assets & media ---------------- */
async function addAsset(blob, name) {
  const type = blob.type.startsWith('video') ? 'video' : blob.type.startsWith('audio') ? 'audio' : 'image';
  const a = { id: uid(), type, name: name || type, blob, mime: blob.type };
  await IDB.put('assets', a).catch(() => { });
  await loadAsset(a); return E.assets[a.id];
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
function addClip(c) { commit(); if (c.track === 0) { c.order = (Math.max(-1, ...mainClips().map(x => x.order)) + 1); } else if (c.track !== -1) { c.track = freeTrack(c.start, c.dur, c.kind === 'audio'); } E.proj.clips.push(c); E.sel = c.id; changed(); }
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
    drawClip(c, t, tr); });
  const others = E.proj.clips.filter(c => c.track > 0 && c.track < 100 && isVis(c)).sort((a, b) => a.track - b.track || a.start - b.start);
  others.forEach(c => drawClip(c, t));
  ctx.restore();
}

/* ---------------- media sync & playback ---------------- */
function syncMedia(t, playing) {
  for (const c of E.proj.clips) { if (c.kind !== 'video' && c.kind !== 'audio') continue; const m = clipMedia(c); if (!m) continue; const el = m.el;
    const active = t >= c.start && t < c.start + c.dur; const local = c.in + (t - c.start) * c.speed;
    if (!active) { if (!el.paused) el.pause(); if (!playing && Math.abs(el.currentTime - c.in) > .05 && t < c.start) el.currentTime = c.in; continue; }
    el.playbackRate = clamp(c.speed, .25, 4);
    if (m.gain) { const lt = t - c.start; let v = c.muted ? 0 : c.volume; if (c.fadeIn > 0 && lt < c.fadeIn) v *= lt / c.fadeIn; if (c.fadeOut > 0 && lt > c.dur - c.fadeOut) v *= (c.dur - lt) / c.fadeOut; m.gain.gain.value = clamp(v, 0, 2); }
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
function updTime() { const el = $e('#edTime'); if (el) el.textContent = fmt(E.t) + ' / ' + fmt(projDur()); const ph = $e('#edPh'); if (ph) ph.style.left = (E.t * E.pps + 10) + 'px'; }
const fmt = s => { const m = Math.floor(s / 60), x = Math.floor(s % 60), f = Math.floor((s % 1) * 10); return m + ':' + String(x).padStart(2, '0') + '.' + f; };
function followPlayhead() { const sc = $e('#edTl'); if (!sc) return; const x = E.t * E.pps + 10; if (x > sc.scrollLeft + sc.clientWidth - 60 || x < sc.scrollLeft) sc.scrollLeft = x - 60; }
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
#p-edit .ed{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px}
#p-edit .edstage{background:var(--panel2);border-radius:var(--r);display:flex;flex-direction:column;align-items:center;gap:10px;padding:12px;min-width:0}
#edCv{max-width:100%;max-height:56vh;border-radius:8px;background:#000;touch-action:none;box-shadow:0 10px 40px rgba(0,0,0,.35)}
.edctl{display:flex;align-items:center;gap:10px;width:100%;justify-content:center}
.edctl button{width:46px;height:46px;border-radius:50%;border:0;background:var(--accent);color:var(--accent-ink);cursor:pointer;display:flex;align-items:center;justify-content:center}
.edctl button svg{width:22px;height:22px}.edctl .ghost{background:var(--panel3);color:var(--ink);width:40px;height:40px}
.edtools{display:flex;gap:6px;overflow-x:auto;padding:8px 2px;scrollbar-width:none}.edtools::-webkit-scrollbar{display:none}
.edtools button{flex:none;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:62px;padding:8px 6px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--ink);cursor:pointer;font-size:11px}
.edtools button svg{width:22px;height:22px;color:var(--accent)}.edtools button:disabled{opacity:.35}
.edtl{position:relative;overflow-x:auto;overflow-y:auto;max-height:260px;background:var(--panel);border:1px solid var(--line);border-radius:var(--r);direction:ltr;touch-action:pan-x pan-y}
.edtl .in{position:relative;min-height:100%;padding-bottom:6px}
.ruler{position:sticky;top:0;height:26px;background:var(--panel2);z-index:3;cursor:pointer;border-bottom:1px solid var(--line)}
.ruler span{position:absolute;top:5px;font:11px 'JetBrains Mono',monospace;color:var(--faint);transform:translateX(-50%)}
.ruler i{position:absolute;bottom:0;width:1px;height:6px;background:var(--line2)}
.row{position:relative;height:44px;margin-top:4px}.row .lbl{position:sticky;left:0;z-index:2;display:inline-block}
.blk{position:absolute;top:2px;height:40px;border-radius:8px;color:#fff;font-size:12px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:0 14px;display:flex;align-items:center;cursor:grab;box-sizing:border-box;border:2px solid transparent;user-select:none;-webkit-user-select:none;direction:rtl}
.blk.sel{border-color:#fff;box-shadow:0 0 0 2px var(--accent)}
.blk .h{position:absolute;top:0;bottom:0;width:12px;background:rgba(255,255,255,.25);cursor:ew-resize}.blk .h.l{left:0}.blk .h.r{right:0}
.blk .tr{position:absolute;left:-2px;top:-2px;bottom:-2px;width:6px;background:repeating-linear-gradient(45deg,#fff 0 3px,transparent 3px 6px);opacity:.7}
#edPh{position:absolute;top:0;bottom:0;width:2px;background:#fff;z-index:4;pointer-events:none;box-shadow:0 0 6px var(--accent)}
#edPh::before{content:"";position:absolute;top:0;left:-6px;border:7px solid transparent;border-top-color:var(--accent)}
.edprops{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:14px;max-height:calc(100vh - 140px);overflow:auto}
.etabs{display:flex;gap:4px;overflow-x:auto;margin-bottom:12px;scrollbar-width:none}.etabs button{flex:none;padding:8px 12px;border-radius:9px;border:1px solid var(--line2);background:var(--panel2);cursor:pointer;font-size:13px}.etabs button.on{background:var(--accent-soft);border-color:var(--accent)}
.prow{display:grid;grid-template-columns:96px minmax(0,1fr) 54px;gap:8px;align-items:center;margin-bottom:10px;font-size:13px;color:var(--dim)}
.prow input[type=number]{width:100%;background:var(--panel2);border:1px solid var(--line2);border-radius:8px;padding:6px;font-size:13px}
.prow output{font:12px 'JetBrains Mono',monospace;color:var(--ink);text-align:left}
.pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:6px;margin-bottom:12px}
.pgrid button{padding:9px 6px;border-radius:9px;border:1px solid var(--line2);background:var(--panel2);cursor:pointer;font-size:12px}.pgrid button.on{border-color:var(--accent);background:var(--accent-soft)}
.kfl{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.kfl button{padding:6px 10px;border-radius:8px;border:1px solid var(--line2);background:var(--panel2);font:12px 'JetBrains Mono',monospace;cursor:pointer}
.edtop{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.edtop .pn{font-family:Alexandria,sans-serif;font-weight:500;font-size:16px;background:transparent;border:1px dashed transparent;border-radius:8px;padding:6px 8px;min-width:0;flex:1}
.edtop .pn:focus{border-color:var(--line2);outline:none}
.sheet{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:60;display:none;align-items:center;justify-content:center}.sheet.on{display:flex}
.sheet .box{background:var(--panel);border:1px solid var(--line2);border-radius:18px;padding:18px;width:min(520px,94vw);max-height:80vh;overflow:auto}
.plist{display:flex;flex-direction:column;gap:8px;margin:12px 0}.plist .pi{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:var(--panel2);border:1px solid var(--line)}
.plist .pi b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
@media (max-width:900px){#p-edit .ed{grid-template-columns:minmax(0,1fr)}#edCv{max-height:42vh}.edprops{max-height:none}.edtl{max-height:220px}
 .sheet{align-items:flex-end}.sheet .box{width:100%;border-radius:20px 20px 0 0;padding-bottom:calc(18px + var(--sab))}}`;
  document.head.appendChild(s);
}
function buildUI() {
  const sec = document.getElementById('p-edit');
  sec.innerHTML = `<div class="eyebrow"><span class="num">02</span> · المونتاج</div>
<div class="edtop"><input class="pn" id="edName" aria-label="اسم المشروع"><button class="btn g" id="edProjects">${ic('folder')}مشاريعي</button><button class="btn p" id="edExport">${ic('dl')}صدّر</button></div>
<div class="ed"><div style="min-width:0;display:flex;flex-direction:column;gap:10px">
 <div class="edstage"><canvas id="edCv"></canvas>
  <div class="edctl"><button class="ghost" id="edUndo" aria-label="تراجع">${ic('undo')}</button><button id="edPlay" aria-label="تشغيل"></button><button class="ghost" id="edRedo" aria-label="إعادة">${ic('redo')}</button><span class="num" id="edTime" style="font-size:13px;color:var(--dim);min-width:110px;text-align:center"></span></div>
  <div class="bar" style="width:100%;display:none" id="edExBar"><i></i></div><div class="hint" id="edExHint"></div>
 </div>
 <div class="edtools" id="edTools">
  <button data-a="scenes">${ic('title')}مشاهد إعلان</button><button data-a="media">${ic('add')}وسائط</button><button data-a="text">${ic('text')}نص</button><button data-a="title">${ic('title')}عناوين</button><button data-a="logo">${ic('logo')}الشعار</button><button data-a="shape">${ic('shape')}شكل</button><button data-a="music">${ic('music')}صوت</button><button data-a="cap">${ic('cap')}ترجمة تلقائية</button><button data-a="split">${ic('split')}قص</button><button data-a="dup">${ic('dup')}نسخ</button><button data-a="del">${ic('del')}حذف</button><button data-a="zout">${ic('zout')}تصغير</button><button data-a="zin">${ic('zin')}تكبير</button><button data-a="snap">${ic('img')}صورة</button>
 </div>
 <div class="edtl" id="edTl"><div class="in" id="edTlIn"></div></div>
</div>
<div class="edprops" id="edProps"></div></div>
<input type="file" id="edFile" accept="video/*,image/*,audio/*" multiple hidden><input type="file" id="edAudio" accept="audio/*,video/*" hidden>
<div class="sheet" id="edSheet"><div class="box" id="edSheetBox"></div></div>`;
  cv = $e('#edCv'); ctx = cv.getContext('2d');
  $e('#edPlay').onclick = () => E.playing ? pause() : play(); $e('#edUndo').onclick = undo; $e('#edRedo').onclick = redo;
  $e('#edName').oninput = e => { E.proj.name = e.target.value; scheduleSave(); };
  $e('#edProjects').onclick = openProjects; $e('#edExport').onclick = openExport;
  $e('#edTools').onclick = e => { const b = e.target.closest('button'); if (b) tool(b.dataset.a); };
  $e('#edFile').onchange = async e => { const fs = [...e.target.files]; e.target.value = ''; for (const f of fs) await importFile(f); };
  $e('#edAudio').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await importFile(f, true); };
  bindCanvas(); bindTimeline(); updPlayBtn();
  document.addEventListener('keydown', e => { if (!document.getElementById('p-edit').classList.contains('on') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); E.playing ? pause() : play(); } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (e.key === 'Delete' || e.key === 'Backspace') tool('del'); else if (e.key === 's' && !e.ctrlKey) tool('split'); });
}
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
  if (a === 'media') $e('#edFile').click(); else if (a === 'music') $e('#edAudio').click();
  else if (a === 'text') addClip(textClip('اكتب هنا'));
  else if (a === 'title') openTitles();
  else if (a === 'scenes') openScenes();
  else if (a === 'logo') addClip(baseClip('logo', { name: 'شعار عين', size: 300, color: BRAND.em, tf: { x: 0, y: -H * .28, scale: 1, rot: 0, opacity: 1 }, anim: { in: 'draw', out: 'fade', dur: 1.2, loop: 'none' } }));
  else if (a === 'shape') openShapes();
  else if (a === 'cap') autoCaptions();
  else if (a === 'split') { if (!c) return toast('اختار مقطع أول'); splitClip(c); }
  else if (a === 'dup') { if (!c) return toast('اختار مقطع أول'); const n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.start = c.start + c.dur; if (n.track !== 0) n.track = freeTrack(n.start, n.dur, n.kind === 'audio'); else n.order = c.order + .5; commit(); E.proj.clips.push(n); normOrder(); E.sel = n.id; changed(); }
  else if (a === 'del') { if (!c) return; commit(); E.proj.clips = E.proj.clips.filter(x => x.id !== c.id); const m = E.media[c.id]; if (m) { m.el.pause(); delete E.media[c.id]; } E.sel = null; normOrder(); changed(); }
  else if (a === 'zin') { E.pps = Math.min(400, E.pps * 1.5); renderTimeline(); } else if (a === 'zout') { E.pps = Math.max(8, E.pps / 1.5); renderTimeline(); }
  else if (a === 'snap') { draw(E.t); cv.toBlob(b => saveFile(b, 'ein-frame-' + Date.now() + '.png'), 'image/png'); }
}
function normOrder() { mainClips().forEach((c, i) => c.order = i); }
function splitClip(c) {
  const t = E.t; if (t <= c.start + .05 || t >= c.start + c.dur - .05) return toast('حط المؤشر جوه المقطع');
  commit(); const d1 = t - c.start, n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.dur = c.dur - d1; n.in = c.in + d1 * c.speed; n.kf = c.kf.filter(k => k.t >= d1).map(k => ({ ...k, t: k.t - d1 }));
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
    commit(); E.proj.theme = thk; let ord = Math.max(-1, ...mainClips().map(x => x.order)) + 1; list.forEach(sc => { const c = sceneClip(sc); c.order = ord++; E.proj.clips.push(c); }); E.sel = null; closeSheet(); changed(); seek(0); toast('انسوى الإعلان، شغله وعدل أي مشهد');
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
function renderTimeline() {
  const box = $e('#edTlIn'); if (!box || !E.proj) return; const D = projDur() + 6, pps = E.pps, width = D * pps + 40; box.style.width = width + 'px';
  const step = pps > 120 ? 1 : pps > 50 ? 2 : pps > 20 ? 5 : 10; let rul = ''; for (let s = 0; s <= D; s += step) rul += `<span style="left:${s * pps + 10}px">${fmt(s).replace(/\.\d$/, '')}</span>`; for (let s = 0; s <= D; s += step / 2) rul += `<i style="left:${s * pps + 10}px"></i>`;
  const tracks = [...new Set(E.proj.clips.map(c => c.track))].filter(t => t !== 0).sort((a, b) => b - a); const vis = tracks.filter(t => t < 100), aud = tracks.filter(t => t >= 100).sort((a, b) => a - b);
  const row = tr => `<div class="row" data-tr="${tr}">${E.proj.clips.filter(c => c.track === tr).map(blk).join('')}</div>`;
  box.innerHTML = `<div class="ruler" id="edRuler">${rul}</div>${vis.map(row).join('')}${row(0)}${aud.map(row).join('')}<div id="edPh"></div>`; updTime();
  if (!E.proj.clips.length) box.insertAdjacentHTML('beforeend', `<div class="empty" style="direction:rtl">دوس «وسائط» وضيف فيديو أو صورة، أو ابدي بنص.</div>`);
}
function blk(c) { const lbl = c.kind === 'scene' ? (c.name + (c.scene.title ? ': ' + c.scene.title : '')) : c.kind === 'text' ? (c.text.value || '').replace(/\*/g, '').replace(/\n/g, ' ') : c.name || c.kind; return `<div class="blk ${c.id === E.sel ? 'sel' : ''}" data-id="${c.id}" style="left:${c.start * E.pps + 10}px;width:${Math.max(16, c.dur * E.pps)}px;background:${KCOL[c.kind]}">${c.track === 0 && c.trans.type !== 'none' ? '<span class="tr"></span>' : ''}<span class="h l"></span>${escH(lbl)}<span class="h r"></span></div>`; }
function bindTimeline() {
  const tl = $e('#edTl'); let drag = null;
  tl.addEventListener('pointerdown', e => {
    const x = e.clientX - tl.getBoundingClientRect().left + tl.scrollLeft;
    const b = e.target.closest('.blk'); if (!b) { if (e.target.closest('#edRuler') || e.target.closest('.row') || e.target.id === 'edTlIn') { seek((x - 10) / E.pps); drag = { mode: 'seek' }; tl.setPointerCapture(e.pointerId); if (!e.target.closest('#edRuler')) { E.sel = null; renderTimeline(); renderProps(); } } return; }
    const c = E.proj.clips.find(k => k.id === b.dataset.id); if (!c) return; if (E.sel !== c.id) { E.sel = c.id; renderProps(); tl.querySelectorAll('.blk.sel').forEach(z => z.classList.remove('sel')); b.classList.add('sel'); needDraw = true; }
    const mode = e.target.classList.contains('l') ? 'l' : e.target.classList.contains('r') ? 'r' : 'move';
    drag = { mode, c, x0: e.clientX, s0: c.start, d0: c.dur, i0: c.in, moved: false, el: b, tr0: c.track, y0: e.clientY }; tl.setPointerCapture(e.pointerId);
  });
  tl.addEventListener('pointermove', e => {
    if (!drag) return; if (drag.mode === 'seek') { const x = e.clientX - tl.getBoundingClientRect().left + tl.scrollLeft; seek((x - 10) / E.pps); return; }
    const dx = (e.clientX - drag.x0) / E.pps; if (!drag.moved && Math.abs(e.clientX - drag.x0) < 4 && Math.abs(e.clientY - drag.y0) < 4) return; if (!drag.moved) { commit(); drag.moved = true; }
    const c = drag.c, a = E.assets[c.src], maxSrc = a && (a.type === 'video' || a.type === 'audio') ? a.dur : Infinity;
    if (drag.mode === 'move' && c.track !== 0) { c.start = Math.max(0, drag.s0 + dx); const rows = [...tl.querySelectorAll('.row')]; const r = rows.find(rw => { const bb = rw.getBoundingClientRect(); return e.clientY >= bb.top && e.clientY <= bb.bottom; }); if (r) { const tr = +r.dataset.tr; if (tr !== 0 && (tr >= 100) === (c.kind === 'audio')) c.track = tr; } }
    else if (drag.mode === 'l') { let d = Math.min(dx, drag.d0 - .2); if (maxSrc !== Infinity) d = Math.max(d, -drag.i0 / c.speed); if (c.track !== 0) d = Math.max(d, -drag.s0); c.dur = drag.d0 - d; c.in = drag.i0 + d * c.speed; if (c.track !== 0) c.start = drag.s0 + d; }
    else if (drag.mode === 'r') { c.dur = clamp(drag.d0 + dx, .2, (maxSrc - c.in) / c.speed); }
    layoutMain(); drag.el.style.left = (c.start * E.pps + 10) + 'px'; drag.el.style.width = Math.max(16, c.dur * E.pps) + 'px'; needDraw = true; syncMedia(E.t, false);
  });
  const end = () => { if (drag && drag.moved) { renderTimeline(); renderProps(); scheduleSave(); } drag = null; };
  tl.addEventListener('pointerup', end); tl.addEventListener('pointercancel', end);
  tl.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); E.pps = clamp(E.pps * (e.deltaY < 0 ? 1.15 : .87), 8, 400); renderTimeline(); } }, { passive: false });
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
    if (!st.moved) { commit(); st.moved = true; }
    if (P.length === 1 && st.p0.length === 1) { c.tf.x = st.tf.x + (P[0].x - st.p0[0].x); c.tf.y = st.tf.y + (P[0].y - st.p0[0].y); }
    else if (P.length >= 2 && st.p0.length >= 2) { const d0 = Math.hypot(st.p0[0].x - st.p0[1].x, st.p0[0].y - st.p0[1].y), d1 = Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y); c.tf.scale = clamp(st.tf.scale * d1 / (d0 || 1), .05, 8); }
    if (c.kf.length) setKfAtPlayhead(c, false); needDraw = true; });
  const up = e => { pts.delete(e.pointerId); if (st && st.moved) { renderProps(); scheduleSave(); } if (!pts.size) st = null; else { const c = selClip(); if (c) st = { tf: { ...c.tf }, p0: [...pts.values()].map(v => ({ ...v })), moved: true }; } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { const c = selClip(); if (!c || !isVis(c)) return; e.preventDefault(); c.tf.scale = clamp(c.tf.scale * (e.deltaY < 0 ? 1.06 : .94), .05, 8); if (c.kf.length) setKfAtPlayhead(c, false); needDraw = true; renderPropsSoon(); scheduleSave(); }, { passive: false });
}
let rpT = 0; function renderPropsSoon() { clearTimeout(rpT); rpT = setTimeout(renderProps, 150); }
function setKfAtPlayhead(c, doCommit = true) { const lt = clamp(E.t - c.start, 0, c.dur); if (doCommit) commit(); const ex = c.kf.find(k => Math.abs(k.t - lt) < .05); const v = { x: c.tf.x, y: c.tf.y, scale: c.tf.scale, rot: c.tf.rot, opacity: c.tf.opacity }; if (ex) ex.v = v; else c.kf.push({ t: +lt.toFixed(2), v }); c.kf.sort((a, b) => a.t - b.t); }

/* ---------------- properties panel ---------------- */
let ptab = 'edit';
function renderProps() {
  const P = $e('#edProps'); if (!P || !E.proj) return; const c = selClip();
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
    if (!rc) { commit(); rc = true; }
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
  let all = []; try { all = await IDB.all('projects'); } catch (e) { } all.sort((a, b) => b.updated - a.updated);
  sheet(`<h2>مشاريعي</h2><div class="f"><label>مشروع جديد</label><div class="pgrid" data-new>${Object.keys(ASPECTS).map(k => `<button data-v="${k}">${k}</button>`).join('')}</div></div>
  <div class="plist">${all.map(p => `<div class="pi"><b>${escH(p.name)}</b><span class="num" style="font-size:11px;color:var(--faint)">${p.aspect}</span><button class="btn t" data-open="${p.id}" style="min-height:36px;padding:6px 12px">افتح</button><button class="btn g" data-delp="${p.id}" style="min-height:36px;padding:6px 10px">امسح</button></div>`).join('') || '<div class="empty">ماكو مشاريع.</div>'}</div><button class="btn g" data-x>سد</button>`, async e => {
    const n = e.target.closest('[data-new] button'); if (n) { closeSheet(); await openProject(newProject(n.dataset.v)); return; }
    const o = e.target.closest('[data-open]'); if (o) { closeSheet(); await openProject(await IDB.get('projects', o.dataset.open)); return; }
    const d = e.target.closest('[data-delp]'); if (d && confirm('تمسح هذا المشروع؟')) { await IDB.del('projects', d.dataset.delp); if (E.proj && E.proj.id === d.dataset.delp) await openProject(newProject()); openProjects(); }
  });
}
async function openProject(p) {
  pause(); Object.values(E.media).forEach(m => m.el.pause()); E.media = {}; E.proj = p; E.undo = []; E.redo = []; E.sel = null; E.t = 0;
  const ids = [...new Set(p.clips.map(c => c.src).filter(Boolean))];
  for (const id of ids) if (!E.assets[id]) { const a = await IDB.get('assets', id).catch(() => null); if (a) await loadAsset(a); }
  afterLoad(); scheduleSave();
}
function afterLoad() { fitCanvas(); $e('#edName').value = E.proj.name; layoutMain(); renderTimeline(); renderProps(); syncMedia(E.t, false); needDraw = true; updTime(); }
function fitCanvas() { cv.width = E.proj.w; cv.height = E.proj.h; needDraw = true; }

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
