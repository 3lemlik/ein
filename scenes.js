/* عين ستوديو · مشاهد الإعلانات الاحترافية (مقدمة شعار، عنوان، موبايل يعرض الميزة، شبكة، خاتمة)
   تصميم وبرمجة علي مالك */
'use strict';
(function () {
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const eo = x => 1 - Math.pow(1 - cl(x), 3);
const eio = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = x => { x = cl(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const sp = (t, a, d) => cl((t - a) / d);
const lerp = (a, b, k) => a + (b - a) * k;

const THEMES = {
  ein: { name: 'عين (زمردي)', acc: '#1DB57E', acc2: '#0C6B49', dark: '#0B0E0D', light: '#F1F4F1', ink: '#121614' },
  am: { name: 'AM (أحمر)', acc: '#E5283A', acc2: '#B5172A', dark: '#17141F', light: '#F4EFE7', ink: '#17141F' },
  gold: { name: 'ذهبي', acc: '#D9A441', acc2: '#9C6F1E', dark: '#12100C', light: '#F6F1E6', ink: '#1A1610' },
  blue: { name: 'أزرق', acc: '#2F6BFF', acc2: '#1A45B8', dark: '#0C1020', light: '#EEF2FA', ink: '#0F1428' }
};
const ICONS = {
  ticket: 'M4 8a2 2 0 0 0 0 4v4h16v-4a2 2 0 0 1 0-4V4H4z M10 4v12',
  pin: 'M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z M12 8.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  box: 'M4 8l8-4 8 4v8l-8 4-8-4z M4 8l8 4 8-4 M12 12v8',
  chart: 'M5 20V10 M10 20V5 M15 20v-7 M20 20H4',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4z M10 20h4',
  check: 'M5 12l5 5 9-10',
  book: 'M4 5h7a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4z M20 5h-7a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h7z',
  heart: 'M12 20c-5-4-8-7-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 4-3 7-8 11z',
  play: 'M4 5h16v14H4z M10 9v6l5-3z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 20a8 8 0 0 1 16 0',
  cart: 'M4 5h2l2 11h10l2-8H7 M9 20a1 1 0 1 0 0-2 M17 20a1 1 0 1 0 0-2',
  chat: 'M4 5h16v11H9l-5 4z',
  star: 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z'
};
const ICON_NAMES = { ticket: 'تذكرة', pin: 'موقع', box: 'صندوق', chart: 'رسم بياني', bell: 'تنبيه', check: 'صح', book: 'كتاب', heart: 'قلب', play: 'فيديو', user: 'شخص', cart: 'سلة', chat: 'رسالة', star: 'نجمة' };
const P2 = {}; const path = k => P2[k] || (P2[k] = new Path2D(ICONS[k] || ICONS.star));
function icon(c, k, x, y, s, col, lw = 1.8) { c.save(); c.translate(x - s / 2, y - s / 2); c.scale(s / 24, s / 24); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(path(k)); c.restore(); }
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function txt(c, s, x, y, font, col, align = 'center', alpha = 1, maxW = 9999, lh) {
  if (!s || alpha <= 0) return; c.save(); c.globalAlpha *= alpha; c.font = font; c.direction = 'rtl'; c.textBaseline = 'alphabetic';
  if (window.drawRich) { const size = parseInt(font.match(/(\d+)px/)[1]); drawRich(c, s, { x, y: y - size * .95, maxW, font, lh: lh || size * 1.3, color: col, hi: c._hi || col, align: align === 'right' ? 'right' : 'center' }); }
  else { c.fillStyle = col; c.textAlign = align; c.fillText(s.replace(/\*/g, ''), x, y); } c.restore();
}
// logos: monoline, drawn with progress d (0..1)
function logo(c, kind, cx, cy, size, col, d = 1, img) {
  c.save(); c.translate(cx, cy);
  if (kind === 'img' && img) { const r = size / Math.max(img.width, img.height); c.globalAlpha *= cl(d * 1.5); c.drawImage(img, -img.width * r / 2, -img.height * r / 2, img.width * r, img.height * r); c.restore(); return; }
  if (kind === 'ein') { c.restore(); window.drawLogo && drawLogo(c, cx, cy, size, col, d); return; }
  // AM-style rounded triangle with m-face
  const s = size / 200; c.scale(s, s); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 15; c.lineCap = 'round'; c.lineJoin = 'round';
  const tri = new Path2D('M0 -78 C10 -78 16 -73 22 -63 L78 34 C88 52 78 72 56 72 L-56 72 C-78 72 -88 52 -78 34 L-22 -63 C-16 -73 -10 -78 0 -78 Z');
  const p1 = cl(d / .6); c.setLineDash(p1 < 1 ? [560 * p1, 2000] : []); c.stroke(tri); c.setLineDash([]);
  const p2 = cl((d - .45) / .4); if (p2 > 0) { c.globalAlpha *= p2; const m = new Path2D('M-36 22 L-36 6 A18 18 0 0 1 0 6 L0 22 M0 6 A18 18 0 0 1 36 6 L36 22'); c.lineWidth = 12; c.stroke(m); c.beginPath(); c.arc(-18, 38, 7, 0, 7); c.arc(18, 38, 7, 0, 7); c.fill(); }
  c.restore();
}
function radial(c, W, H, a, b, cx = .5, cy = .45) { const g = c.createRadialGradient(W * cx, H * cy, 0, W * cx, H * cy, Math.max(W, H) * .8); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); }
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255; const m = f < 0 ? 0 : 255, k = Math.abs(f); r = Math.round(r + (m - r) * k); g = Math.round(g + (m - g) * k); b = Math.round(b + (m - b) * k); return `rgb(${r},${g},${b})`; }
const F = (w, s) => `${w} ${Math.round(s)}px Alexandria`;

/* ---------- scene renderers: draw(c, sc, t, dur, W, H, T, assets) ---------- */
const R = {};
R.intro = (c, s, t, D, W, H, T, A) => {
  radial(c, W, H, shade(T.dark, .08), T.dark); const u = W / 1080, cy = H * .42, g = .5 + .5 * Math.sin(t * 3);
  const glow = c.createRadialGradient(W / 2, cy, 0, W / 2, cy, 300 * u); glow.addColorStop(0, T.acc + '55'); glow.addColorStop(1, T.acc + '00'); c.globalAlpha = sp(t, .6, .8) * (.6 + .4 * g); c.fillStyle = glow; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  const sc = lerp(.9, 1, eo(sp(t, 0, 1.2))); c.save(); c.translate(W / 2, cy); c.scale(sc, sc); logo(c, s.logo, 0, 0, 330 * u, '#FFFFFF', eio(sp(t, .1, 1.3)), A[s.img]?.img); c.restore();
  txt(c, s.sub, W / 2, cy + 280 * u + (1 - eo(sp(t, 1.1, .6))) * 30 * u, F(500, 46 * u), 'rgba(255,255,255,.75)', 'center', sp(t, 1.1, .6));
};
R.headline = (c, s, t, D, W, H, T, A) => {
  radial(c, W, H, shade(T.acc, .12), T.acc2, .5, .35); const u = W / 1080;
  c.save(); c.globalAlpha = .12; c.translate(W * .28, H * .82); c.rotate(-.08 + t * .02); logo(c, s.logo === 'img' ? 'am' : s.logo, 0, 0, 760 * u, '#FFFFFF', 1); c.restore();
  const lines = [[s.l1, F(800, 96 * u), 0], [s.l2, F(500, 64 * u), .35], [s.big, F(800, 150 * u), .75]]; let y = H * .26;
  lines.forEach(([str, f, d], i) => { if (!str) return; const size = parseInt(f.match(/(\d+)px/)[1]); y += size * 1.25; const p = eo(sp(t, .25 + d, .6));
    c.save(); c.beginPath(); c.rect(0, y - size * 1.15, W, size * 1.45); c.clip(); txt(c, str, W - 100 * u, y + (1 - p) * size * 1.3, f, '#FFFFFF', 'right', 1, W - 200 * u); c.restore(); if (i === 1) y += 70 * u; });
};
function phoneBody(c, x, y, w, h, T) { c.save(); c.shadowColor = 'rgba(0,0,0,.22)'; c.shadowBlur = 60; c.shadowOffsetY = 40; rr(c, x, y, w, h, w * .13); c.fillStyle = '#16131C'; c.fill(); c.restore(); rr(c, x + w * .035, y + w * .035, w * .93, h - w * .07, w * .1); c.fillStyle = '#FBFAF8'; c.fill(); }
R.phone = (c, s, t, D, W, H, T, A) => {
  const u = W / 1080; radial(c, W, H, '#FFFFFF', T.light, .5, .4);
  // giant faint outlined word drifting
  c.save(); c.font = F(800, 300 * u); c.direction = 'rtl'; c.textAlign = 'center'; c.strokeStyle = shade(T.light, -.07); c.lineWidth = 3; c.strokeText((s.title || '').replace(/\*/g, ''), W / 2 + 120 * u - t * 40 * u, H * .2); c.restore();
  const pw = 560 * u, ph = pw * 2.02, px = W / 2 - pw / 2 + 30 * u, enter = back(sp(t, 0, .9)), py = H * .1 + (1 - enter) * H * .7 + Math.sin(t * 1.6) * 8 * u;
  c.save(); c.translate(px + pw / 2, py + ph / 2); c.rotate((-5 + Math.sin(t * .9) * 1.2) * Math.PI / 180); c.translate(-pw / 2, -ph / 2);
  phoneBody(c, 0, 0, pw, ph, T); const sx = pw * .035, sy = pw * .035, sw = pw * .93, sh = ph - pw * .07;
  c.save(); rr(c, sx, sy, sw, sh, pw * .1); c.clip(); c.translate(sx, sy); screen(c, s, t, sw, sh, T, A, u); c.restore(); c.restore();
  // floating card
  if (s.card) { const p = back(sp(t, 1.2, .6)), out = sp(t, D - .5, .4); c.save(); c.globalAlpha = 1 - out; const cw = 430 * u, chh = 190 * u, cx = lerp(-cw, 80 * u, p), cy = py + ph * .55;
    c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 40; c.shadowOffsetY = 20; rr(c, cx, cy, cw, chh, 28 * u); c.fillStyle = s.cardDark ? '#16131C' : '#FFFFFF'; c.fill(); c.shadowColor = 'transparent';
    const ink = s.cardDark ? '#FFFFFF' : T.ink; txt(c, s.cardSub || '', cx + cw - 34 * u, cy + 66 * u, F(500, 26 * u), s.cardDark ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.5)', 'right', 1, cw - 60 * u); txt(c, s.card, cx + cw - 34 * u, cy + 118 * u, F(800, 40 * u), ink, 'right', 1, cw - 120 * u);
    icon(c, s.icon || 'check', cx + 60 * u, cy + chh - 58 * u, 44 * u, T.acc, 2.2); c.restore(); }
  // titles bottom
  const ty = H * .83; c._hi = T.acc; txt(c, s.title, W - 90 * u + (1 - eo(sp(t, .35, .6))) * 60 * u, ty, F(800, 96 * u), T.ink, 'right', sp(t, .35, .5), W - 180 * u);
  txt(c, s.sub, W - 90 * u, ty + 80 * u, F(500, 36 * u), 'rgba(0,0,0,.55)', 'right', sp(t, .6, .5), W - 180 * u); c._hi = null;
};
function screen(c, s, t, w, h, T, A, u) {
  c.fillStyle = '#FBFAF8'; c.fillRect(0, 0, w, h);
  if (s.mode === 'image' && A[s.img]?.img) { const im = A[s.img].img, r = Math.max(w / im.width, h / im.height); const scroll = Math.max(0, im.height * r - h) * eio(sp(t, 1, 2.2)); c.drawImage(im, (w - im.width * r) / 2, -scroll, im.width * r, im.height * r); return; }
  txt(c, s.screen || '', w - 40 * u, 110 * u, F(800, 40 * u), T.ink, 'right'); c.fillStyle = T.acc; c.beginPath(); c.arc(50 * u, 96 * u, 9 * u, 0, 7); c.fill();
  const items = String(s.items || '').split('\n').map(x => x.split('|').map(y => y.trim())).filter(x => x[0]);
  if (s.mode === 'button') { const p = back(sp(t, .6, .6)), tap = sp(t, 1.6, .5), on = t > 1.85; const cx = w / 2, cy = h * .42, r = 150 * u * p;
    if (tap > 0 && tap < 1) { c.strokeStyle = (on ? '#1F9D55' : T.acc) + ''; c.globalAlpha = 1 - tap; c.lineWidth = 6 * u; c.beginPath(); c.arc(cx, cy, r + tap * 90 * u, 0, 7); c.stroke(); c.globalAlpha = 1; }
    c.fillStyle = on ? '#1F9D55' : T.acc; c.beginPath(); c.arc(cx, cy, Math.max(0, r * (tap > 0 && tap < .3 ? .92 : 1)), 0, 7); c.fill(); icon(c, s.icon || 'pin', cx, cy - 30 * u, 70 * u * p, '#FFFFFF', 2.2);
    txt(c, on ? (items[1]?.[0] || 'تم') : (items[0]?.[0] || 'اضغط هنا'), cx, cy + 62 * u, F(800, 36 * u), '#FFFFFF', 'center', p); return; }
  if (s.mode === 'chart') { const n = Math.max(1, items.length); txt(c, items.length ? '' : '', 0, 0, F(500, 10), '#000'); items.forEach((it, i) => { const y = 200 * u + i * 120 * u, p = eo(sp(t, .7 + i * .18, .9)); const v = cl((parseFloat(it[1]) || 50) / 100);
    txt(c, it[0], w - 40 * u, y, F(500, 28 * u), 'rgba(0,0,0,.55)', 'right'); rr(c, 40 * u, y + 20 * u, w - 80 * u, 22 * u, 11 * u); c.fillStyle = 'rgba(0,0,0,.06)'; c.fill();
    const bw = (w - 80 * u) * v * p; rr(c, w - 40 * u - bw, y + 20 * u, Math.max(1, bw), 22 * u, 11 * u); c.fillStyle = i ? shade(T.acc, .3) : T.acc; c.fill(); txt(c, String(Math.round((parseFloat(it[1]) || 0) * p)), 70 * u, y, F(800, 30 * u), T.ink, 'center'); }); return; }
  // list (default)
  items.forEach((it, i) => { const y = 170 * u + i * 128 * u, p = back(sp(t, .7 + i * .22, .55)); if (p <= 0) return; c.save(); c.globalAlpha = cl(p); c.translate((1 - p) * 120 * u, 0);
    c.shadowColor = 'rgba(0,0,0,.08)'; c.shadowBlur = 18; c.shadowOffsetY = 6; rr(c, 30 * u, y, w - 60 * u, 100 * u, 22 * u); c.fillStyle = '#FFFFFF'; c.fill(); c.shadowColor = 'transparent';
    txt(c, it[0], w - 64 * u, y + 62 * u, F(500, 32 * u), T.ink, 'right', 1, w * .6); if (it[1]) txt(c, it[1], 90 * u, y + 62 * u, F(800, 32 * u), T.acc, 'center'); c.restore(); });
}
R.grid = (c, s, t, D, W, H, T, A) => {
  const u = W / 1080; radial(c, W, H, shade(T.dark, .08), T.dark);
  const items = String(s.items || '').split('\n').map(x => x.split('|').map(y => y.trim())).filter(x => x[0]).slice(0, 6);
  const cols = items.length > 4 ? 3 : 2, sz = 230 * u, gap = 36 * u, rows = Math.ceil(items.length / cols), gw = cols * sz + (cols - 1) * gap, x0 = W / 2 + gw / 2, y0 = H * .3;
  items.forEach((it, i) => { const p = back(sp(t, .2 + i * .18, .55)); if (p <= 0) return; const col = i % cols, row = Math.floor(i / cols), x = x0 - col * (sz + gap) - sz / 2, y = y0 + row * (sz + gap) + sz / 2;
    const hot = i === items.length - 1 || i === 0; c.save(); c.translate(x, y); c.rotate((hot ? -6 : 0) * Math.PI / 180 * p); c.scale(p, p); rr(c, -sz / 2, -sz / 2, sz, sz, 46 * u); c.fillStyle = hot ? T.acc : '#FFFFFF'; c.fill();
    icon(c, it[1] || 'star', 0, -26 * u, 80 * u, hot ? '#FFFFFF' : T.acc, 2); txt(c, it[0], 0, 72 * u, F(800, 34 * u), hot ? '#FFFFFF' : T.ink, 'center'); c.restore(); });
  const ty = y0 + rows * (sz + gap) + 150 * u; txt(c, s.l1, W / 2, ty + (1 - eo(sp(t, .9, .6))) * 40 * u, F(800, 104 * u), '#FFFFFF', 'center', sp(t, .9, .5));
  txt(c, s.l2, W / 2, ty + 130 * u + (1 - eo(sp(t, 1.15, .6))) * 40 * u, F(800, 104 * u), shade(T.acc, .25), 'center', sp(t, 1.15, .5));
};
R.end = (c, s, t, D, W, H, T, A) => {
  const u = W / 1080; radial(c, W, H, shade(T.acc, .12), T.acc2, .5, .35); const cy = H * .36;
  c.save(); c.translate(W / 2, cy); const sc = back(sp(t, 0, .7)); c.scale(sc, sc); logo(c, s.logo, 0, 0, 300 * u, '#FFFFFF', 1, A[s.img]?.img); c.restore();
  txt(c, s.brand, W / 2, cy + 260 * u, F(800, 96 * u), '#FFFFFF', 'center', sp(t, .3, .5)); txt(c, s.sub, W / 2, cy + 330 * u, F(500, 40 * u), 'rgba(255,255,255,.8)', 'center', sp(t, .45, .5));
  txt(c, s.cta, W / 2, cy + 500 * u + (1 - eo(sp(t, .9, .6))) * 40 * u, F(800, 68 * u), '#FFFFFF', 'center', sp(t, .9, .5), W - 160 * u, 90 * u);
  if (s.handle) { const p = back(sp(t, 1.4, .5)); c.save(); c.globalAlpha = cl(p); c.font = F(800, 36 * u); const tw = c.measureText(s.handle).width + 70 * u, y = cy + 720 * u; c.translate(W / 2, y); c.scale(p, p);
    rr(c, -tw / 2, -40 * u, tw, 80 * u, 22 * u); c.fillStyle = '#FFFFFF'; c.fill(); c.fillStyle = T.acc2; c.textAlign = 'center'; c.direction = 'ltr'; c.fillText(s.handle, 0, 13 * u); c.restore(); }
};

const TYPES = {
  intro: { n: 'مقدمة الشعار', dur: 2.4, def: { logo: 'ein', sub: 'الدين بعين العصر', img: '' }, cues: [[.15, 'swell']] },
  headline: { n: 'عنوان كبير', dur: 2.8, def: { logo: 'ein', l1: 'سلسلة جديدة', l2: 'كل أسبوع فكرة', big: 'عين' }, cues: [[.4, 'pop'], [.8, 'pop'], [1.1, 'pop']] },
  phone: { n: 'موبايل يعرض ميزة', dur: 3.4, def: { title: 'الميزة', sub: 'سطر يشرح الميزة باختصار', screen: 'عنوان الشاشة', mode: 'list', items: 'العنصر الأول | 1\nالعنصر الثاني | 2\nالعنصر الثالث | 3', card: 'تم بنجاح', cardSub: 'إشعار', cardDark: true, icon: 'check', img: '' }, cues: [[.1, 'whoosh'], [1.25, 'pop'], [1.6, 'click']] },
  grid: { n: 'كلشي بمكان واحد', dur: 2.8, def: { items: 'آيات | book\nأحاديث | chat\nأدعية | heart\nريلز | play', l1: 'كلشي', l2: 'بصفحة وحدة' }, cues: [[.2, 'pop'], [.38, 'pop'], [.56, 'pop'], [.74, 'pop']] },
  end: { n: 'الخاتمة', dur: 3, def: { logo: 'ein', brand: 'عين', sub: 'الدين بعين العصر', cta: 'تابعنا حتى توصلك الفكرة الجاية', handle: '@ein', img: '' }, cues: [[.05, 'swell'], [1.4, 'pop']] }
};
window.EIN_SCENES = {
  THEMES, ICON_NAMES, TYPES,
  draw(c, sc, t, D, W, H, T, A) { c.save(); try { (R[sc.type] || R.intro)(c, sc, t, D, W, H, T || THEMES.ein, A || {}); } catch (e) { console.error(e); } c.restore(); },
  // full promo from a short brief
  promo(b) {
    const out = [{ type: 'intro', logo: b.logo, sub: b.tagline, img: b.img }, { type: 'headline', logo: b.logo, l1: b.l1, l2: b.l2, big: b.name }];
    (b.features || []).forEach(f => out.push(Object.assign({}, TYPES.phone.def, f, { type: 'phone' })));
    if (b.grid) out.push({ type: 'grid', items: b.grid, l1: b.g1, l2: b.g2 });
    out.push({ type: 'end', logo: b.logo, brand: b.name, sub: b.tagline, cta: b.cta, handle: b.handle, img: b.img }); return out;
  }
};
})();
