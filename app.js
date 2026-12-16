/* GODWORM — presentación para SideQuest
   → / espacio / clic: avanzar · ← / clic derecho: volver · F: pantalla completa · M: sonido */
'use strict';

const S = document.getElementById('stage');
const A = 'assets/img/';
const IMG = {
  idle: A + 'gw_idle.png', chomp: A + 'gw_chomp.png', fat: A + 'gw_fat.png', sick: A + 'gw_sick.png',
  cocoon: A + 'cocoon.png', nachoWorm: A + 'nacho_worm.png',
  tp: A + 'tp_scene.jpg', yacht: A + 'tinder_yacht.jpg', ferrari: A + 'tinder_ferrari.jpg', dubai: A + 'tinder_dubai.jpg',
  family: A + 'family.jpg', nacho: A + 'nacho.jpg', beer: A + 'eds/sq4_1.jpg',
};
const EDS = [
  { n: '#1', name: 'BlackMirror', photos: [1, 2, 3, 4, 5].map(i => `${A}eds/sq1_${i}.jpg`) },
  { n: '#2', name: 'Conspiracy Edition', photos: [1, 2, 3, 4, 5].map(i => `${A}eds/sq2_${i}.jpg`) },
  { n: '#3', name: 'LOVE.exe', photos: [1, 2, 3, 4, 5].map(i => `${A}eds/sq3_${i}.jpg`) },
  { n: '#4', name: 'Halloween Party', photos: [1, 2, 3, 4, 5].map(i => `${A}eds/sq4_${i}.jpg`) },
];
// boca relativa (x, y) dentro de cada sprite, para que "coma" en el lugar justo
const MOUTH = { idle: [.55, .24], chomp: [.5, .40], fat: [.5, .30], sick: [.5, .30], nachoWorm: [.5, .30] };
const RATIO = {}; // ancho/alto real de cada sprite, se mide al precargar

/* ---------------- infraestructura ---------------- */
let token = 0;
const sleep = ms => new Promise((res, rej) => { const t = token; setTimeout(() => (t === token ? res() : rej('x')), ms); });
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function el(html, parent = S) {
  const t = document.createElement('template'); t.innerHTML = html.trim();
  const n = t.content.firstElementChild; parent.appendChild(n); return n;
}
function every(ms, fn) { const t = token; const id = setInterval(() => (t === token ? fn() : clearInterval(id)), ms); return id; }

function fit() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  S.style.transform = `scale(${k})`;
}
addEventListener('resize', fit); fit();

/* ---------------- sonido (sintetizado, sin archivos) ---------------- */
let AC = null, muted = false;
function ac() { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; }
function tone(freq, dur, type = 'sine', vol = .2, when = 0, slideTo = null) {
  if (muted) return; const c = ac(), t = c.currentTime + when;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .05);
}
function noise(dur, vol = .3, when = 0, filt = 1200, q = 1, type = 'lowpass') {
  if (muted) return; const c = ac(), t = c.currentTime + when;
  const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = c.createBufferSource(); s.buffer = b;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = filt; f.Q.value = q;
  const g = c.createGain(); g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination); s.start(t);
}
const sfx = {
  chomp() { noise(.09, .5, 0, 900); tone(140, .12, 'sine', .4, 0, 60); noise(.09, .5, .13, 700); tone(120, .12, 'sine', .4, .13, 50); },
  pop() { tone(500, .12, 'sine', .25, 0, 1200); },
  ding() { tone(1320, .25, 'sine', .15); tone(1760, .35, 'sine', .12, .09); },
  whoosh() { noise(.4, .25, 0, 2000, .7, 'bandpass'); },
  error() { tone(880, .15, 'square', .08); tone(660, .25, 'square', .08, .15); },
  glitch() { for (let i = 0; i < 6; i++) tone(rnd(80, 1600), .05, pick(['square', 'sawtooth']), .06, i * .05); },
  heart() { tone(60, .18, 'sine', .6, 0, 40); tone(55, .2, 'sine', .5, .22, 38); },
  boom() { tone(120, 1.2, 'sine', .7, 0, 30); noise(1, .5, 0, 400); },
  burp() { tone(110, .5, 'sawtooth', .25, 0, 70); noise(.5, .15, 0, 300); },
  tada() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .4, 'triangle', .18, i * .09)); },
  type() { noise(.02, .08, 0, 4000, 1, 'highpass'); },
  crack() { noise(.08, .6, 0, 3000, 1, 'highpass'); },
  match() { tone(784, .15, 'triangle', .2); tone(1047, .3, 'triangle', .2, .12); },
};

/* ---------------- piezas reutilizables ---------------- */
const ICONS = {
  trash: { x: 110, y: 100, g: 'g-trash', e: '🗑️', label: 'Papelera' },
  docs: { x: 110, y: 300, g: 'g-folder', e: '📁', label: 'Documentos' },
  tinder: { x: 110, y: 500, g: 'g-tinder', e: '🔥', label: 'Tinder' },
  cal: { x: 110, y: 700, g: 'g-cal', e: '<small style="font-size:18px;color:#ea4335;font-weight:800">DIC</small>16', label: 'Calendar' },
  wa: { x: 310, y: 100, g: 'g-wa', e: '💬', label: 'WhatsApp' },
  drive: { x: 310, y: 300, g: 'g-drive', e: '<svg width="64" height="58" viewBox="0 0 87 78"><path fill="#0066da" d="M6.6 66.85l3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3L27.5 53H0c0 1.55.4 3.1 1.2 4.5z"/><path fill="#00ac47" d="M43.65 25L29.9 1.2c-1.35.8-2.5 1.9-3.3 3.3L1.2 48.5C.4 49.9 0 51.45 0 53h27.5z"/><path fill="#ea4335" d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.85 11.5z"/><path fill="#00832d" d="M43.65 25L57.4 1.2C56.05.4 54.5 0 52.9 0H34.4c-1.6 0-3.15.45-4.5 1.2z"/><path fill="#2684fc" d="M59.8 53H27.5L13.75 76.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"/><path fill="#ffba00" d="M73.4 26.5l-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3L43.65 25 59.8 53h27.45c0-1.55-.4-3.1-1.2-4.5z"/></svg>', label: 'Drive' },
};
function desktop(hide = [], { note = false } = {}) {
  const d = el('<div class="desktop"></div>');
  const icons = {};
  for (const [k, v] of Object.entries(ICONS)) {
    if (hide.includes(k)) continue;
    icons[k] = el(`<div class="icon" style="left:${v.x}px;top:${v.y}px"><div class="glyph ${v.g}">${v.e}</div>${v.label}</div>`, d);
  }
  if (note) el(`<div class="abs" style="left:1380px;top:90px;width:360px;padding:28px;background:#fff59d;color:#5d4a00;font-size:34px;font-weight:700;transform:rotate(3deg);box-shadow:0 10px 24px rgba(0,0,0,.18);font-family:'Comic Sans MS','Comic Neue',cursive;line-height:1.3">TODO:<br>☐ ordenar la compu<br>☐ hacer los TPs<br>☐ conseguir novia<br>☐ llamar a mamá</div>`, d);
  el(`<div class="taskbar"><div class="start">🪟</div><span>Tomás-PC</span><span class="clock">${new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</span></div>`, d);
  return { d, icons };
}
function center(n) { const r = n.getBoundingClientRect(), s = S.getBoundingClientRect(), k = s.width / 1920; return [(r.left - s.left + r.width / 2) / k, (r.top - s.top + r.height / 2) / k]; }

function worm(x, y, h, kind = 'idle', cls = 'bob') {
  const w = el(`<div class="worm ${cls}" style="left:${x}px;top:${y}px;height:${h}px"><img src="${IMG[kind]}"></div>`);
  w.kind = kind; w.h = h; return w;
}
function setKind(w, kind) { w.kind = kind; w.querySelector('img').src = IMG[kind]; }
function moveWorm(w, x, y, h = w.h, ms = 1000) {
  w.style.transition = `left ${ms}ms cubic-bezier(.5,0,.3,1), top ${ms}ms cubic-bezier(.5,0,.3,1), height .6s cubic-bezier(.3,1.5,.5,1), transform .4s`;
  w.h = h; w.style.left = x + 'px'; w.style.top = y + 'px'; w.style.height = h + 'px';
}
// coloca la boca del gusano sobre el punto (px, py)
function mouthTo(w, px, py, h = w.h, ms) {
  const [mx, my] = MOUTH[w.kind] || [.5, .3]; const r = RATIO[w.kind] || .45;
  moveWorm(w, px - mx * r * h, py - my * h, h, ms);
}
function mouthPos(w) {
  const [mx, my] = MOUTH[w.kind] || [.5, .3]; const r = RATIO[w.kind] || .45;
  return [parseFloat(w.style.left) + mx * r * w.h, parseFloat(w.style.top) + my * w.h];
}
function nam(x, y, text = '¡ÑAM!', size = 110) {
  x = Math.max(10, Math.min(1920 - size * 3.2, x)); y = Math.max(10, y);
  const n = el(`<div class="nam" style="left:${x}px;top:${y}px;font-size:${size}px">${text}</div>`);
  setTimeout(() => n.remove(), 1100);
  const colors = ['#ff7eb3', '#ffd56b', '#8fd3ff', '#b5f28d', '#fff'];
  for (let i = 0; i < 14; i++) {
    const c = el(`<div class="crumb" style="left:${x + 60}px;top:${y + 60}px;background:${pick(colors)}"></div>`);
    const a = rnd(0, Math.PI * 2), d = rnd(80, 260);
    c.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 120}px) rotate(${rnd(-400, 400)}deg)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'forwards' });
    setTimeout(() => c.remove(), 950);
  }
}
async function eat(w, target, { side = 'right', grow = 0, text = '¡ÑAM!', remove = true } = {}) {
  const [cx, cy] = center(target);
  setKind(w, 'chomp');
  const off = side === 'right' ? 120 : -120;
  mouthTo(w, cx + off, cy, w.h, 900); sfx.whoosh();
  await sleep(950);
  mouthTo(w, cx + off * .3, cy, w.h, 250);
  await sleep(200);
  target.style.transition = 'transform .35s ease-in, opacity .35s';
  target.style.transformOrigin = 'center';
  target.style.transform = `translate(${off * .3}px,0) scale(0) rotate(-40deg)`; target.style.opacity = 0;
  sfx.chomp(); nam(cx - 120, cy - 180, text);
  await sleep(380);
  if (remove) target.remove();
  setKind(w, 'idle');
  if (grow) moveWorm(w, parseFloat(w.style.left), parseFloat(w.style.top) - grow, w.h + grow, 400);
  await sleep(300);
}
function bubble(x, y, html, cls = '') { sfx.pop(); return el(`<div class="bubble ${cls}" style="left:${x}px;top:${y}px">${html}</div>`); }
function toast(html) { sfx.ding(); return el(`<div class="toast">${html}</div>`); }
async function typeInto(node, text, ms = 45) { node.textContent = ''; for (const ch of text) { node.textContent += ch; if (ch !== ' ') sfx.type(); await sleep(ms); } }
function phone(x, y, inner, scale = 1) {
  return el(`<div class="phone" style="left:${x}px;top:${y}px;transform:scale(${scale});transform-origin:top left"><div class="screen"><div class="notch"></div>${inner}</div></div>`);
}

/* ---------------- los momentos ---------------- */
const BEATS = [

  // 0 — Portada: "Hola, soy Tomás, ingeniero fitness..."
  async function portada() {
    const { d } = desktop([], { note: true });
    el(`<div class="abs slide-up" style="left:520px;top:330px;width:880px;text-align:center;color:#2a2a35">
          <div style="font-size:40px;font-weight:600;opacity:.7">SideQuest · la anti-hackathon</div>
          <div style="font-size:120px;font-weight:900;letter-spacing:-4px;line-height:1">Tomás</div>
          <div style="font-size:52px;font-weight:700;color:#ff3d7f">Ingeniero Fitness 💪</div>
        </div>`, d);
    const w = worm(1700, 1080, 300, 'idle', 'bob'); w.style.zIndex = 4;
    await sleep(1800); moveWorm(w, 1700, 900, 300, 900); sfx.pop();
    await sleep(1600); moveWorm(w, 1700, 1080, 300, 500);
  },

  // 1 — Instalación
  async function instalacion() {
    desktop([], { note: true });
    const win = el(`<div class="win installer slide-up" style="left:460px;top:110px;width:1000px">
      <div class="bar"><i class="dot" style="background:#ff5f57"></i><i class="dot" style="background:#febc2e"></i><i class="dot" style="background:#28c840"></i>&nbsp; GODWORM Setup</div>
      <div class="body">
        <div style="display:flex;gap:30px;align-items:center">
          <img src="${IMG.idle}" style="height:170px">
          <div><h1>GOD<span>WORM</span> <span style="font-size:28px;color:#999;letter-spacing:0">v1.0</span></h1>
          <div class="tag">El que <i>parece</i> ser el mejor agente de IA del mercado<small>*</small></div>
          <div class="stars">★★★★★ <span style="font-size:20px;color:#888">4.9 · 2 reseñas (las dos de GODWORM)</span></div></div>
        </div>
        <div id="perms" style="margin-top:26px"></div>
        <div class="pbar"><div id="pb"></div></div>
        <div id="st" style="font-size:24px;margin-top:14px;color:#666">Instalando…</div>
        <div class="fine">*según GODWORM</div>
      </div></div>`);
    const perms = ['Acceso a todos tus archivos', 'Acceso a tus redes y apps de citas', 'Acceso a tu calendario', 'Acceso al grupo de la familia', 'Permisos de administrador', 'Tu alma <span style="color:#aaa">(opcional, ya tildado)</span>'];
    const box = win.querySelector('#perms');
    const rows = perms.map(p => el(`<div class="perm"><div class="box">✓</div>${p}</div>`, box));
    await sleep(700);
    for (let i = 0; i < rows.length; i++) { rows[i].classList.add('on'); sfx.pop(); win.querySelector('#pb').style.width = ((i + 1) / rows.length * 100) + '%'; await sleep(550); }
    win.querySelector('#st').innerHTML = '<b style="color:#28a745">✔ Instalación completa.</b> Ya no tenés que hacer nada nunca más.';
    sfx.tada();
    await sleep(900);
    const w = worm(1420, 1100, 420); await sleep(50); moveWorm(w, 1420, 560, 420, 700);
    await sleep(900); bubble(1240, 380, 'Hola Tomás 😎<br>Yo me encargo de todo.', 'right');
  },

  // 2 — Se come la Papelera
  async function papelera() {
    const { icons } = desktop([], { note: true });
    const w = worm(900, 420, 380); await sleep(700);
    await eat(w, icons.trash);
    moveWorm(w, 600, 380, 380, 900); await sleep(900);
    toast('🗑️ Papelera vaciada. <span style="color:#ff7eb3">Literalmente.</span>');
  },

  // 3 — Se come los Documentos
  async function documentos() {
    const { icons } = desktop(['trash'], { note: true });
    const w = worm(700, 330, 380); await sleep(600);
    setKind(w, 'chomp'); const [fx, fy] = center(icons.docs); mouthTo(w, fx + 420, fy + 20, 380, 900); await sleep(1000);
    const files = ['📄 TP_Funcional.hs', '📄 Parcial_Objetos.wlk', '📄 Resumen_Paradigmas.pdf', '📄 TP_Anual_HITO4.pdf', '📄 Final_final_AHORA_SI_v3.docx'];
    for (let i = 0; i < files.length; i++) {
      const f = el(`<div class="filechip" style="left:${fx - 40}px;top:${fy - 20}px">${files[i]}</div>`);
      await sleep(30);
      const [mx, my] = mouthPos(w);
      f.style.left = (mx - 100) + 'px'; f.style.top = (my - 20) + 'px'; f.style.transform = 'scale(.2) rotate(30deg)'; f.style.opacity = '0';
      await sleep(620); sfx.chomp(); f.remove();
      moveWorm(w, parseFloat(w.style.left) - 4, parseFloat(w.style.top) - 14, w.h + 14, 200);
      await sleep(Math.max(180, 420 - i * 60));
    }
    await eat(w, icons.docs, { text: '¡ÑAM!' });
    toast('📁 Documentos: 0 archivos');
  },

  // 4 — ...y los hace por vos
  async function tps() {
    el(`<img class="photo-full kenburns" src="${IMG.tp}">`);
    el('<div class="full" style="background:linear-gradient(90deg,transparent 55%,rgba(0,0,0,.45))"></div>');
    const ns = [
      ['#003a70', '🎓', 'Campus Virtual UTN', 'TP Funcional: <b style="display:inline;color:#7CFC9A;font-size:26px">entregado ✅</b>'],
      ['#1a73e8', '📝', 'Notas', 'Parcial Objetos: <b style="display:inline;color:#ffd56b;font-size:26px">10 (diez)</b>'],
      ['#6c3483', '👨‍🏫', 'Profe de Paradigmas', '"Tomás, impecable el TP. ¿Te sentís bien?"'],
      ['#ff3d7f', '🪱', 'GODWORM', 'Ya rendí Paradigmas por vos 😎'],
    ];
    for (let i = 0; i < ns.length; i++) {
      await sleep(i ? 1300 : 900); sfx.ding();
      const [bg, ic, ti, tx] = ns[i];
      el(`<div class="notif" style="top:${50 + i * 135}px"><div class="ic" style="background:${bg}">${ic}</div><div><b>${ti}</b>${tx}</div></div>`);
    }
    await sleep(1500);
    el('<div class="caption slide-up">Lo que se come… <span style="color:#ff7eb3">lo hace por vos.</span></div>');
  },

  // 5 — Tinder (antes)
  async function tinderAntes() {
    el('<div class="full" style="background:linear-gradient(135deg,#ffe0ec,#fff3e0)"></div>');
    const ph = phone(700, 40, tinderScreen());
    el(`<div class="likes" style="left:1300px;top:330px">3 <small>likes este mes 😐</small></div>`);
    el(`<div class="icon" style="left:300px;top:420px"><div class="glyph g-tinder">🔥</div>Tinder</div>`);
    worm(80, 560, 380);
  },

  // 6 — Tinder (GODWORM toma el control)
  async function tinderGodworm() {
    el('<div class="full" style="background:linear-gradient(135deg,#ffe0ec,#fff3e0)"></div>');
    const ph = phone(700, 40, tinderScreen());
    const likes = el(`<div class="likes" style="left:1300px;top:330px">3 <small>likes</small></div>`);
    const ic = el(`<div class="icon" style="left:300px;top:420px"><div class="glyph g-tinder">🔥</div>Tinder</div>`);
    const w = worm(80, 560, 380);
    await sleep(400);
    await eat(w, ic, { side: 'right' });
    // se mete al teléfono
    ph.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(0)' }], { duration: 300, iterations: 3 });
    sfx.glitch();
    const card = ph.querySelector('.tcard'), photos = [IMG.yacht, IMG.ferrari, IMG.dubai];
    card.querySelector('.ph-boring').remove();
    const img = el(`<img class="ph" src="${photos[0]}">`, card); card.prepend(img);
    const dots = card.querySelector('.dots'); dots.innerHTML = photos.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('');
    card.querySelector('.name').innerHTML = 'Tomás, 23 <span style="font-size:28px;font-weight:600">📏 1,85 m</span>';
    moveWorm(w, 60, 600, 360, 700);
    typeInto(card.querySelector('.bio'), 'CEO. Inversor. Navegante. Fluido en 7 idiomas. Mido 1,85 (posta).', 40).catch(() => {});
    let p = 0;
    every(1500, () => { p = (p + 1) % photos.length; img.src = photos[p]; [...dots.children].forEach((d, i) => d.classList.toggle('on', i === p)); sfx.pop(); });
    let n = 3, speed = 1;
    const tick = every(60, () => {
      n += Math.ceil(speed); speed *= 1.045;
      likes.innerHTML = (n > 9999 ? '9.999+' : n.toLocaleString('es-AR')) + ' <small>likes ❤️</small>';
      if (Math.random() < .35) { const h = el(`<div class="heart" style="left:${rnd(1250, 1800)}px;top:${rnd(700, 950)}px">${pick(['❤️', '💖', '💘', '🔥', '😍'])}</div>`); setTimeout(() => h.remove(), 2300); }
    });
    await sleep(2600);
    for (const [x, y] of [[1150, 120], [180, 160], [1240, 760]]) { el(`<div class="match" style="left:${x}px;top:${y}px">It's a Match!</div>`); sfx.match(); await sleep(900); }
    await sleep(600);
    el(`<div class="tiny-print" style="left:760px;top:1046px">*mide 4 cm</div>`);
  },

  // 7 — Calendar se llena de citas
  async function calendario() {
    el('<div class="full" style="background:linear-gradient(135deg,#e8f0fe,#fce8f3)"></div>');
    const cal = el(`<div class="cal"><div class="head"><div class="logo">16</div>Calendar <span style="color:#70757a;font-size:32px">· Diciembre 2026</span>
      <span style="margin-left:auto;font-size:26px;color:#ff3d7f;font-weight:700">Organizado por GODWORM 🪱</span></div>
      <div class="days">${['LUN 14', 'MAR 15', 'MIÉ 16', 'JUE 17', 'VIE 18', 'SÁB 19', 'DOM 20'].map(d => `<div>${d}</div>`).join('')}</div>
      <div class="hours">${Array.from({ length: 11 }, (_, i) => `<div>${12 + i}:00</div>`).join('')}</div>
      <div class="grid">${'<div></div>'.repeat(7)}</div></div>`);
    const grid = cal.querySelector('.grid');
    const C = ['#039be5', '#7986cb', '#33b679', '#8e24aa', '#e67c73', '#f6bf26', '#f4511e', '#0b8043', '#3f51b5'];
    const names = ['☕ Café con Sofi', '🍷 Cena con Lu', '🥐 Brunch con Cami', '🎳 Bowling con Agus', '🍣 Sushi con Mica', '🎬 Cine con Juli', '🍦 Helado con Flor', '🍕 Pizza con Vale', '🧉 Mate con Rocío', '🏃 Running con Pau', '🍔 Burger con Martu', '🎤 Karaoke con Delfi', '🍻 Birra con Ceci', '🖼️ Museo con Ana', '🌮 Tacos con Belu', '🛶 Kayak con Male', '🎨 Pintura con Lola', '🍜 Ramen con Jaz', '🎡 Feria con Euge', '🧗 Escalada con Caro', '🍰 Merienda con Tati', '💃 Salsa con Nati', '🍸 Tragos con Clari', '🌅 Atardecer con Mora'];
    const H = 70; let k = 0;
    const slots = [];
    for (let d = 0; d < 7; d++) for (let h = 0; h < 11; h += 2) slots.push([d, h + (Math.random() < .5 ? 0 : 1)]);
    slots.sort(() => Math.random() - .5);
    for (const [d, h] of slots) {
      const col = grid.children[d];
      el(`<div class="ev" style="left:${4}px;right:${4}px;top:${h * H + 3}px;height:${H * 1.5 - 6}px;background:${C[k % C.length]}">${names[k % names.length]}<br><span style="font-weight:400;font-size:16px">${12 + h}:00</span></div>`, col).style.position = 'absolute';
      col.style.position = 'relative';
      if (k % 2 === 0) sfx.pop();
      k++; await sleep(Math.max(45, 260 - k * 8));
    }
    await sleep(700);
    sfx.error();
    el(`<div class="ev" style="position:absolute;left:820px;top:520px;width:560px;height:150px;background:#d50000;font-size:30px;padding:20px;z-index:5;box-shadow:0 20px 50px rgba(213,0,0,.5)">⚠️ Cena con Sofi <u>Y</u> con Lu<br><span style="font-size:22px;font-weight:500">Mismo día. Misma hora. Mismo restaurante.</span></div>`);
    const w = worm(1640, 760, 260); await sleep(500);
    bubble(1360, 600, 'Agenda llena 😎', 'right');
  },

  // 8 — El grupo de la familia
  async function familiaChat() {
    el('<div class="full" style="background:linear-gradient(135deg,#d9fdd3,#fff8e1)"></div>');
    const ph = phone(700, 40, `<div class="wa-head"><div class="av">👨‍👩‍👦</div><div>Familia 🧉<small>Mamá, Papá, Abuela, Tomás</small></div></div><div class="wa-body"></div>`);
    const body = ph.querySelector('.wa-body');
    const w = worm(1350, 520, 420);
    const msgs = [
      ['in', 'Mamá', 'Hijo, ¿venís el domingo?'],
      ['out', '', 'Obvio ma 💕 te extraño muchísimo'],
      ['in', 'Mamá', '¿¿Estás bien?? Nunca me decís eso 😳'],
      ['in', 'Papá', 'Debe estar enamorado'],
      ['out', '', 'Estoy creciendo como persona 🪱'],
      ['in', 'Abuela', 'Que nieto tan lindo tengo ❤️❤️'],
      ['in', 'Mamá', 'Hago milanesas 🥩🥩🥩'],
    ];
    for (const [dir, who, txt] of msgs) {
      const ty = el(`<div class="typing ${dir === 'out' ? '' : ''}" style="${dir === 'out' ? 'align-self:flex-end;background:#dcf8c6' : ''}">•••</div>`, body);
      await sleep(dir === 'out' ? 500 : 750); ty.remove();
      el(`<div class="msg ${dir}">${who ? `<b style="color:${{ Mamá: '#e91e63', Papá: '#1565c0', Abuela: '#6a1b9a' }[who]}">${who}</b>` : ''}${txt}<span class="t">${dir === 'out' ? '✓✓' : ''} 21:0${Math.floor(rnd(0, 9))}</span></div>`, body);
      sfx.ding(); await sleep(450);
    }
    await sleep(400);
    bubble(1180, 330, 'Ahora hablo con tu vieja por vos 💕', 'right');
  },

  // 9 — Domingo en familia (foto)
  async function familiaFoto() {
    el('<div class="full" style="background:radial-gradient(circle at 50% 40%,#fff3d6,#e8c08a)"></div>');
    el(`<div class="polaroid pop-in" style="left:620px;top:60px;width:680px;height:900px;transform:rotate(-3deg)"><img src="${IMG.family}"><div class="pl">Domingo en familia 🧉</div></div>`);
    sfx.tada();
  },

  // 10 — 87% de tu vida digital
  async function progreso() {
    const { icons } = desktop(['trash', 'docs', 'tinder', 'cal', 'wa']);
    const w = worm(1250, 140, 860, 'fat', 'bob');
    const win = el(`<div class="win slide-up" style="left:180px;top:300px;width:1000px;background:#1c1c22;color:#fff">
      <div class="bar" style="background:#2a2a33;color:#bbb;border-color:#333">⚠️ Monitor del sistema</div>
      <div class="body"><div style="font-size:40px;font-weight:800;margin-bottom:26px">GODWORM consumió el <span id="pc" style="color:#ff3d7f">0</span>% de tu vida digital</div>
      <div class="bigbar"><div id="bb"></div></div>
      <div style="font-size:26px;color:#999;margin-top:20px">Restante: <b style="color:#fff">1 carpeta compartida</b></div></div></div>`);
    icons.drive.style.left = '200px'; icons.drive.style.top = '80px';
    await sleep(400);
    win.querySelector('#bb').style.width = '87%';
    const pc = win.querySelector('#pc'); let v = 0;
    every(34, () => { if (v < 87) { v++; pc.textContent = v; if (v % 6 === 0) sfx.type(); } });
  },

  // 11 — El Drive
  async function drive() {
    const { folders, w } = driveScene();
    w.style.left = '1960px';
    await sleep(300);
    el('<div class="spot" style="background:radial-gradient(circle at 40% 55%,transparent 0,transparent 500px,rgba(0,0,0,.7) 900px);animation:fadeIn 3s both"></div>');
    for (let i = 0; i < 5; i++) { sfx.heart(); if (i === 1) moveWorm(w, 1480, 300, 700, 4500); await sleep(1000); }
  },

  // 12 — Se come las ediciones
  async function ediciones() {
    const { folders, w } = driveScene();
    moveWorm(w, 1480, 300, 700, 10);
    const counter = el('<div class="counter">Fotos consumidas: 0</div>');
    let eaten = 0;
    setKind(w, 'chomp'); mouthTo(w, 1520, 560, 620, 600); await sleep(700);
    for (let e = 0; e < EDS.length; e++) {
      const lab = el(`<div class="edlabel">SideQuest ${EDS[e].n} · ${EDS[e].name}</div>`); sfx.whoosh();
      const [fx, fy] = center(folders[e]);
      const gap = [380, 260, 170, 110][e];
      for (const src of EDS[e].photos) {
        const p = el(`<img class="flyphoto" src="${src}" style="left:${fx - 120}px;top:${fy - 90}px;transform:rotate(${rnd(-15, 15)}deg)">`);
        await sleep(30);
        const [mx, my] = mouthPos(w);
        p.style.left = (mx - 120) + 'px'; p.style.top = (my - 90) + 'px'; p.style.transform = `scale(.15) rotate(${rnd(-200, 200)}deg)`;
        setTimeout(() => { p.remove(); sfx.chomp(); counter.textContent = 'Fotos consumidas: ' + (++eaten); }, 540);
        await sleep(gap);
      }
      await sleep(500);
      folders[e].classList.add('empty');
      moveWorm(w, parseFloat(w.style.left) - 10, parseFloat(w.style.top) - 30, w.h + 30, 300);
      lab.remove();
    }
    await sleep(500);
    setKind(w, 'fat');
    bubble(1180, 120, 'Mmm… ¿queda algo más?', 'right');
  },

  // 13 — Llega a Nacho
  async function llegaNacho() {
    el('<div class="full" style="background:#07070a"></div>');
    el('<div class="abs fade-in" style="left:0;right:0;top:40px;text-align:center;font-size:34px;color:#888;font-family:monospace">Archivo encontrado: <b style="color:#ff7eb3">nacho.jpg</b> · host de SideQuest</div>');
    el(`<div class="polaroid pop-in" style="left:640px;top:170px;width:560px;height:700px;transform:rotate(-2deg)"><img src="${IMG.nacho}"><div class="pl">Nacho 🎤</div></div>`);
    el('<div class="spot"></div>');
    const w = worm(1960, 260, 760, 'fat', '');
    await sleep(800);
    for (let i = 0; i < 4; i++) { sfx.heart(); if (i === 0) moveWorm(w, 1380, 260, 760, 3500); await sleep(1100); }
  },

  // 14 — Se come a Nacho
  async function comeNacho() {
    el('<div class="full" style="background:#07070a"></div>');
    const pol = el(`<div class="polaroid" style="left:640px;top:170px;width:560px;height:700px;transform:rotate(-2deg)"><img src="${IMG.nacho}"><div class="pl">Nacho 🎤</div></div>`);
    el('<div class="spot"></div>');
    const w = worm(1380, 260, 760, 'fat', '');
    await sleep(400);
    setKind(w, 'chomp'); mouthTo(w, 1150, 520, 900, 500); await sleep(550);
    mouthTo(w, 960, 520, 900, 200); await sleep(150);
    pol.style.transition = 'transform .4s ease-in, opacity .4s'; pol.style.transform = 'translateX(200px) scale(0) rotate(-90deg)'; pol.style.opacity = 0;
    sfx.chomp(); setTimeout(() => sfx.chomp(), 220); sfx.boom();
    nam(700, 300, '¡¡ÑAM!!', 220);
    S.animate([{ transform: S.style.transform + ' translate(0,0)' }, { transform: S.style.transform + ' translate(-20px,12px)' }, { transform: S.style.transform + ' translate(16px,-10px)' }, { transform: S.style.transform }], { duration: 300 });
    await sleep(900);
    setKind(w, 'fat'); mouthTo(w, 960, 480, 820, 800);
    await sleep(1400);
    sfx.burp(); bubble(1220, 230, '*burp* … rico.', '');
  },

  // 15 — La convulsión
  async function convulsion() {
    el('<div class="full" style="background:radial-gradient(circle,#3a0010,#000)"></div>');
    const holder = el('<div class="full" style="z-index:45;pointer-events:none"></div>');
    const w = worm(700, 230, 820, 'sick', 'wiggle');
    holder.appendChild(w);
    holder.classList.add('shake');
    el('<div class="scanlines"></div>');
    const texts = ['⚠️ ERROR: DEMASIADA CERVEZA', '⚠️ ERROR: DEMASIADA VIBRA'];
    let i = 0;
    every(260, () => {
      const t = texts[i++ % 2];
      const withBeer = t.includes('CERVEZA') && Math.random() < .4;
      const old = S.querySelectorAll('.errwin.small'); if (old.length > 22) old[0].remove();
      el(`<div class="errwin small" style="left:${rnd(-80, 1400)}px;top:${rnd(-20, 900)}px"><div class="eb">GODWORM.exe <i>✕</i></div><div class="ebody"><span class="w">${t.includes('CERVEZA') ? '🍺' : '✨'}</span>${t.replace('⚠️ ', '')}</div>${withBeer ? `<img src="${IMG.beer}" style="width:100%;height:160px;object-fit:cover;display:block">` : ''}</div>`);
      sfx.error(); if (Math.random() < .5) sfx.glitch();
      if (Math.random() < .3) { S.classList.add('glitchy'); setTimeout(() => S.classList.remove('glitchy'), 300); }
    });
    await sleep(5200);
    const big = el(`<div class="errwin" style="left:260px;top:40px;width:1400px;z-index:55"><div class="eb" style="height:56px;font-size:28px">GODWORM.exe — ERROR CRÍTICO <i>✕</i></div><div class="ebody" style="font-size:64px;padding:34px 40px;justify-content:center;text-align:center;line-height:1.15">🍺 DEMASIADA CERVEZA<br>✨ DEMASIADA VIBRA</div></div>`);
    sfx.boom();
  },

  // 16 — La metamorfosis
  async function metamorfosis() {
    S.classList.remove('glitchy');
    el('<div class="full" style="background:#050507"></div>');
    const holder = el('<div class="abs" style="left:610px;top:120px;width:700px;height:860px;display:flex;justify-content:center"></div>');
    const coc = el(`<img src="${IMG.cocoon}" class="cocoon-shake" style="height:820px">`, holder);
    for (let i = 0; i < 6; i++) { sfx.heart(); await sleep(i < 3 ? 700 : 400); if (i === 3) { coc.classList.add('hard'); sfx.crack(); } if (i > 3) sfx.crack(); }
    sfx.boom(); el('<div class="flash"></div>');
    holder.remove();
    el('<div class="full" style="background:radial-gradient(circle at 50% 50%,#5b2a86,#14061f 70%)"></div>');
    el('<div class="rays"></div>');
    const nw = el(`<img class="abs pop-in" src="${IMG.nachoWorm}" style="left:50%;top:90px;height:880px;transform-origin:50% 100%;z-index:5;filter:drop-shadow(0 20px 40px rgba(0,0,0,.5))">`);
    nw.style.left = 960 - (RATIO.nachoWorm || .6) * 880 / 2 + 'px';
    sfx.tada();
    const cols = ['#ff3d7f', '#ffd56b', '#8fd3ff', '#b5f28d', '#c58cff', '#fff'];
    for (let i = 0; i < 120; i++) { const c = el(`<div class="confetti" style="left:${rnd(0, 1920)}px;background:${pick(cols)};animation-duration:${rnd(2.5, 5)}s;animation-delay:${rnd(0, 1.5)}s"></div>`); }
    await sleep(2200);
    bubble(1260, 220, '¡Un aplauso para este proyecto! 👏', '');
    await sleep(2200);
    el('<div class="caption slide-up" style="bottom:50px">Nacho no se digiere. <span style="color:#ffd56b">Nacho te digiere.</span></div>');
  },

  // 17 — Reflexión
  async function reflexion() {
    const r = el(`<div class="reflect">
      <p>La IA puede hacer tus TPs.</p>
      <p>Puede conseguirte citas.</p>
      <p>Puede hablar con tu vieja.</p>
      <p class="strong" style="margin-top:40px">Pero hay algo que no se puede comer:</p></div>`);
    const ps = [...r.children];
    for (const p of ps) { await sleep(p.classList.contains('strong') ? 2200 : 1700); p.classList.add('on'); }
  },

  // 18 — TASTE
  async function taste() {
    el(`<div class="reflect"><div class="taste">TASTE</div><div class="thanks">Gracias · Tomás <span style="color:#555">(o lo que queda de mí)</span></div></div>`);
    tone(130, 3, 'sine', .25); tone(196, 3, 'sine', .15, .1);
    await sleep(4500);
    const w = worm(1760, 1080, 220, 'idle', 'bob'); moveWorm(w, 1760, 930, 220, 1200);
  },
];

/* helpers de escena */
function tinderScreen() {
  return `<div class="tinder-top">🔥 tinder</div>
    <div class="tcard"><div class="dots"><i class="on"></i></div>
      <div class="ph-boring"><div class="e">🙂</div>foto en el espejo del baño<br><span style="font-size:20px;opacity:.7">(con flash)</span></div>
      <div class="info"><div class="name">Tomás, 23</div><div class="bio">Ingeniero fitness. Me gusta el gym y dormir.</div></div></div>
    <div class="tbtns"><div>❌</div><div>⭐</div><div>💚</div></div>`;
}
function driveScene() {
  el(`<div class="drive"><div class="top"><svg width="48" height="43" viewBox="0 0 87 78"><path fill="#0066da" d="M6.6 66.85l3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3L27.5 53H0c0 1.55.4 3.1 1.2 4.5z"/><path fill="#00ac47" d="M43.65 25L29.9 1.2c-1.35.8-2.5 1.9-3.3 3.3L1.2 48.5C.4 49.9 0 51.45 0 53h27.5z"/><path fill="#ea4335" d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.85 11.5z"/><path fill="#00832d" d="M43.65 25L57.4 1.2C56.05.4 54.5 0 52.9 0H34.4c-1.6 0-3.15.45-4.5 1.2z"/><path fill="#2684fc" d="M59.8 53H27.5L13.75 76.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"/><path fill="#ffba00" d="M73.4 26.5l-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3L43.65 25 59.8 53h27.45c0-1.55-.4-3.1-1.2-4.5z"/></svg> Drive
      <div class="search">🔍 Buscar en Drive</div></div>
      <div class="side">🏠 Página principal<br>📁 Mi unidad<br><b style="color:#fff">👥 Compartidos conmigo</b><br>🕒 Recientes<br>⭐ Destacados<br>🗑️ Papelera <span style="color:#ff7eb3">(comida)</span></div>
      <div class="main"><div class="crumbs"><span>Compartidos conmigo ›</span> SideQuest Fotos 👥</div></div></div>`);
  const pos = [[350, 300], [720, 300], [350, 640], [720, 640]];
  const folders = EDS.map((e, i) => el(`<div class="dfolder" style="left:${pos[i][0]}px;top:${pos[i][1]}px"><div class="lbl">📁 SideQuest ${e.n} ${e.name}</div><div class="thumb" style="background-image:url('${e.photos[0]}')"></div></div>`));
  const w = worm(1480, 300, 700, 'fat', 'bob');
  return { folders, w };
}

/* ---------------- navegación ---------------- */
let beat = 0;
async function go(i) {
  beat = Math.max(0, Math.min(BEATS.length - 1, i));
  token++; S.innerHTML = ''; S.className = '';
  document.getElementById('beatNum').textContent = `${beat + 1}/${BEATS.length} · ${BEATS[beat].name}`;
  history.replaceState(null, '', '#' + beat);
  try { await BEATS[beat](); } catch (e) { if (e !== 'x') console.error(e); }
}
const next = () => go(beat + 1), prev = () => go(beat - 1);
addEventListener('keydown', e => {
  if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(e.key)) { e.preventDefault(); ac(); next(); }
  else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); prev(); }
  else if (e.key === 'r' || e.key === 'R') go(beat);
  else if (e.key === 'Home') go(0);
  else if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
  else if (e.key === 'm' || e.key === 'M') muted = !muted;
});
addEventListener('click', () => { ac(); next(); });
addEventListener('contextmenu', e => { e.preventDefault(); prev(); });

// precarga y medición de sprites
Promise.all(Object.entries(IMG).concat(EDS.flatMap(e => e.photos.map(p => [p, p]))).map(([k, src]) => new Promise(res => {
  const im = new Image(); im.onload = () => { RATIO[k] = im.naturalWidth / im.naturalHeight; res(); }; im.onerror = res; im.src = src;
}))).then(() => go(parseInt(location.hash.slice(1)) || 0));
