// Grimoire du Conteur — Blood on the Clocktower (Trouble Brewing, FR maison)
{
const SCRIPT = window.SCRIPTS.tb;
const ROLE = Object.fromEntries(SCRIPT.roles.map(r => [r.id, r]));
const TEAMS = [['villageois', 'Villageois'], ['paria', 'Parias'], ['sbire', 'Sbires'], ['demon', 'Démon']];
const GOOD = r => r.team === 'villageois' || r.team === 'paria';
const KEY = 'grimoire-tb-v1';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tokSrc = id => `tokens/${id}.webp`, icoSrc = id => `icons/${id}.webp`;
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- icônes d'interface ----------
const I = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${extra}</svg>`;
const ICON = {
  plus: I('<path d="M12 5v14M5 12h14"/>'),
  undo: I('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>'),
  eye: I('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  spy: I('<path d="M3 11h18M6 11l2-6h8l2 6"/><circle cx="8" cy="16" r="2.6"/><circle cx="16" cy="16" r="2.6"/><path d="M10.6 16h2.8"/>'),
  gear: I('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'),
  bag: I('<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6a3 3 0 016 0v2"/>'),
  close: I('<path d="M6 6l12 12M18 6L6 18"/>'),
  moon: I('<path d="M20 14.5A8 8 0 119.5 4a6.5 6.5 0 0010.5 10.5z"/>'),
  sun: I('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  check: I('<path d="M5 12l5 5 9-10"/>'),
};
const SHROUD = `<svg class="shroud" viewBox="0 0 40 52"><path d="M4 0h32v40l-16 12L4 40z" fill="#141010" stroke="#c9a45c" stroke-width="1.5"/><path d="M14 16c0-4 3-7 6-7s6 3 6 7c0 3-2 5-3 6v4h-6v-4c-1-1-3-3-3-6z" fill="#e9dcc0"/><circle cx="17.6" cy="16.5" r="1.6" fill="#141010"/><circle cx="22.4" cy="16.5" r="1.6" fill="#141010"/></svg>`;

// ---------- état ----------
const blank = () => ({ v: 1, players: [], rem: [], bluffs: [], phase: 'night', n: 1, checks: {}, noms: [], size: 104, next: 1, lean: 0, adv: {}, lastExec: null, ftPick: null });
let st = blank();
const undo = [];
function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } }
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return Object.assign(blank(), s); } catch (e) { } return null; }
function mut(fn, opts = {}) {
  undo.push(JSON.stringify(st)); if (undo.length > 60) undo.shift();
  fn(); save(); if (!opts.quiet) renderAll();
}
const uid = () => st.next++;
const P = id => st.players.find(p => p.id === id);
const inPlay = () => new Set(st.players.map(p => p.role));
const alive = () => st.players.filter(p => !p.dead).length;

// ---------- rendu du plateau ----------
const board = $('board');
// taille réelle des jetons : la taille choisie, réduite si l'écran ou le nombre de joueurs l'impose
let TOK = 104;
let TOP_UI = 72; const BOT_NAME = 34;
function fitTok(n, max = st.size) {
  const w = innerWidth, h = innerHeight; TOP_UI = h < 500 ? 56 : 72;
  if (!n) return max;
  const ry = Math.max(40, (h - TOP_UI - BOT_NAME - max) / 2), rx = Math.max(40, Math.min((w - 20 - max) / 2, ry * 1.9));
  const per = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry))) / n;
  return Math.round(Math.max(44, Math.min(max, per * .62, Math.min(w, h) * .22)));
}
function renderBoard() {
  TOK = fitTok(st.players.length);
  document.documentElement.style.setProperty('--tok', TOK + 'px');
  $('empty').style.display = st.players.length ? 'none' : 'grid';
  board.querySelectorAll('.tok').forEach(e => e.remove());
  const html = st.players.map(p => {
    const t = (p.thinks ? `<div class="thinks"><img src="${icoSrc(p.thinks)}" alt=""></div>` : '') + (p.was ? `<div class="was" title="Était ${esc(ROLE[p.was].name)}"><img src="${icoSrc(p.was)}" alt=""></div>` : '');
    return `<div class="tok p${p.dead ? ' dead' : ''}${p.dead && !p.voteUsed ? ' hasvote' : ''}" data-k="p" data-id="${p.id}" style="left:${p.x * 100}%;top:${p.y * 100}%">
      <img class="art" src="${tokSrc(p.role)}" alt="${esc(ROLE[p.role].name)}">${t}${SHROUD}<div class="ghost"></div><div class="nm">${esc(p.name)}</div></div>`;
  }).join('') + st.rem.map(r => remHTML(r)).join('');
  board.insertAdjacentHTML('beforeend', html);
}
function remCls(r) { return r.label === 'Bon' ? ' good' : r.label === 'Mauvais' ? ' evil' : ''; }
function remHTML(r) {
  return `<div class="tok r${r.icon ? '' : ' txt'}${remCls(r)}" data-k="r" data-id="${r.id}" style="left:${r.x * 100}%;top:${r.y * 100}%">${r.icon ? `<img src="${icoSrc(r.icon)}" alt="">` : ''}<span${r.label.length > 9 ? ' class="long"' : ''}>${esc(r.label)}</span></div>`;
}
function renderTop() {
  const label = (st.phase === 'night' ? 'Nuit ' : 'Jour ') + st.n;
  $('phase').innerHTML = (st.phase === 'night' ? ICON.moon : ICON.sun) + `<span>${label}</span>`;
  $('sideTitle').textContent = label;
  $('undoBtn').disabled = !undo.length;
}
function renderAll() { renderBoard(); renderTop(); if ($('side').classList.contains('open')) renderSide(); if ($('drawer').classList.contains('open')) renderDrawer(); }

// ---------- déplacement libre (multi-touch) ----------
const drags = new Map();
board.addEventListener('pointerdown', e => {
  if (document.body.classList.contains('spy')) return;
  const el = e.target.closest('.tok'); if (!el) return;
  e.preventDefault();
  drags.set(e.pointerId, { el, k: el.dataset.k, id: +el.dataset.id, x0: e.clientX, y0: e.clientY, moved: false });
});
addEventListener('pointermove', e => {
  const d = drags.get(e.pointerId); if (!d) return;
  if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8) return;
  if (!d.moved) { d.moved = true; d.el.classList.add('drag'); $('trash').classList.toggle('on', d.k === 'r'); }
  const b = board.getBoundingClientRect();
  d.fx = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
  d.fy = Math.min(1, Math.max(0, (e.clientY - b.top) / b.height));
  d.el.style.left = d.fx * 100 + '%'; d.el.style.top = d.fy * 100 + '%';
  $('trash').classList.toggle('hot', d.k === 'r' && overTrash(e));
});
function overTrash(e) { const t = $('trash').getBoundingClientRect(); return e.clientX > t.left - 20 && e.clientX < t.right + 20 && e.clientY > t.top - 20 && e.clientY < t.bottom + 20; }
function endDrag(e, cancel) {
  const d = drags.get(e.pointerId); if (!d) return; drags.delete(e.pointerId);
  $('trash').classList.remove('on', 'hot');
  if (!d.moved) { if (!cancel) openTokenMenu(d.k, d.id); return; }
  const list = d.k === 'p' ? st.players : st.rem, o = list.find(x => x.id === d.id);
  if (!o || d.fx == null) return renderBoard();
  if (d.k === 'r' && !cancel && overTrash(e)) return mut(() => { st.rem = st.rem.filter(r => r.id !== d.id); });
  mut(() => { o.x = d.fx; o.y = d.fy; }, { quiet: true });
  d.el.classList.remove('drag'); renderTop();
}
addEventListener('pointerup', e => endDrag(e, false));
addEventListener('pointercancel', e => endDrag(e, true));

// ---------- modale ----------
const modal = $('modal'), sheet = $('sheet');
function openModal(html, mount) { sheet.innerHTML = html; modal.classList.add('on'); sheet.scrollTop = 0; mount && mount(sheet); }
function closeModal() { modal.classList.remove('on'); sheet.innerHTML = ''; }
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 1400); }

// ---------- menu d'un jeton ----------
function openTokenMenu(k, id) {
  if (k === 'r') {
    const r = st.rem.find(x => x.id === id); if (!r) return;
    return openModal(`<h2>Jeton « ${esc(r.label)} »</h2><p>Faites-le glisser sur la corbeille pour le retirer, ou :</p>
      <div class="acts"><button class="btn wine" id="mDel">Retirer ce jeton</button><button class="btn" id="mDup">Dupliquer</button><button class="btn" id="mX">Fermer</button></div>`, s => {
      s.querySelector('#mDel').onclick = () => { closeModal(); mut(() => { st.rem = st.rem.filter(x => x.id !== id); }); };
      s.querySelector('#mDup').onclick = () => { closeModal(); mut(() => { st.rem.push({ ...r, id: uid(), x: Math.min(.97, r.x + .04), y: Math.min(.97, r.y + .04) }); }); };
      s.querySelector('#mX').onclick = closeModal;
    });
  }
  const p = P(id); if (!p) return;
  const role = ROLE[p.role];
  openModal(`<div class="tmenu"><img src="${tokSrc(p.role)}" alt="">
    <div class="stack">
      <h2>${esc(role.name)}${p.thinks ? ` <span style="font-size:20px">(se croit ${esc(ROLE[p.thinks].name)})</span>` : ''}${p.was ? ` <span style="font-size:20px">(était ${esc(ROLE[p.was].name)})</span>` : ''}</h2>
      <input class="field" id="mName" value="${esc(p.name)}" aria-label="Nom du joueur" autocomplete="off">
      <p style="margin:0">${esc(role.ability)}</p>
      <div class="acts" style="margin-top:4px">
        <button class="btn ${p.dead ? 'blue' : 'wine'}" id="mDead">${p.dead ? 'Ramener à la vie' : 'Marquer mort'}</button>
        ${p.dead ? `<button class="btn" id="mVote">${p.voteUsed ? 'Rendre le vote fantôme' : 'Vote fantôme utilisé'}</button>` : ''}
        <button class="btn" id="mShow">${ICON.eye}Montrer au joueur</button>
        <button class="btn" id="mRem">${ICON.bag}Ajouter un jeton d'état</button>
        ${role.team === 'sbire' ? `<button class="btn wine" id="mDemon">Devient le Démon</button>` : ''}
        <button class="btn" id="mRole">Changer de rôle</button>
        ${role.drunk ? `<button class="btn" id="mThinks">Se croit…</button>` : ''}
        <button class="btn" id="mDel">Retirer ce joueur</button>
        <button class="btn" id="mX">Fermer</button>
      </div></div></div>`, s => {
    const name = s.querySelector('#mName');
    const commitName = () => { const v = name.value.trim() || p.name; if (v !== p.name) mut(() => { p.name = v; }); };
    name.addEventListener('change', commitName);
    s.querySelector('#mDead').onclick = () => { commitName(); closeModal(); mut(() => { p.dead = !p.dead; if (!p.dead) p.voteUsed = false; }); };
    const v = s.querySelector('#mVote'); if (v) v.onclick = () => { closeModal(); mut(() => { p.voteUsed = !p.voteUsed; }); };
    s.querySelector('#mShow').onclick = () => { commitName(); closeModal(); reveal({ title: 'Tu es', role: p.thinks || p.role }); };
    s.querySelector('#mRem').onclick = () => { commitName(); closeModal(); openDrawer(p.id); };
    s.querySelector('#mRole').onclick = () => { commitName(); pickRole('Nouveau rôle', null, rid => mut(() => setRole(p, rid))); };
    const md = s.querySelector('#mDemon'); if (md) md.onclick = () => {
      commitName(); closeModal();
      const demon = SCRIPT.roles.find(r => r.team === 'demon').id;
      mut(() => setRole(p, demon));
      toast(`${p.name} devient le ${ROLE[demon].name}`);
      reveal({ title: 'Tu es maintenant', role: demon });
    };
    const th = s.querySelector('#mThinks'); if (th) th.onclick = () => { commitName(); pickRole("L'Ivrogne se croit…", r => r.team === 'villageois', rid => mut(() => { p.thinks = rid; })); };
    s.querySelector('#mDel').onclick = () => { closeModal(); mut(() => { st.players = st.players.filter(x => x.id !== id); }); };
    s.querySelector('#mX').onclick = () => { commitName(); closeModal(); };
  });
}

// changement de rôle en cours de partie : on garde la trace du rôle d'origine
function setRole(p, rid) {
  if (rid === p.role) return;
  const origin = p.was || p.role;
  p.role = rid; p.was = rid === origin ? null : origin;
  if (!ROLE[rid].drunk) p.thinks = null; else if (!p.thinks) p.thinks = drunkPick();
}
// sélecteur de rôle générique
function pickRole(title, filter, cb, opts = {}) {
  const list = SCRIPT.roles.filter(r => !filter || filter(r));
  const ip = inPlay();
  openModal(`<h2>${esc(title)}</h2>${TEAMS.map(([t, lab]) => {
    const rs = list.filter(r => r.team === t); if (!rs.length) return '';
    return `<h3>${lab}</h3><div class="rgrid">${rs.map(r => `<button class="rcell${opts.dimInPlay && ip.has(r.id) ? ' off' : ''}" data-r="${r.id}"><img src="${tokSrc(r.id)}" alt="">${esc(r.name)}</button>`).join('')}</div>`;
  }).join('')}<div class="acts"><button class="btn" id="pX">Annuler</button></div>`, s => {
    s.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { closeModal(); cb(b.dataset.r); });
    s.querySelector('#pX').onclick = closeModal;
  });
}

// ---------- tiroir à jetons ----------
let drawerTarget = null;
function openDrawer(target = null) { drawerTarget = target; renderDrawer(); $('drawer').classList.add('open'); $('side').classList.remove('open'); }
function closeDrawer() { $('drawer').classList.remove('open'); drawerTarget = null; }
function renderDrawer() {
  const ip = new Set(st.players.flatMap(p => [p.role, p.thinks]).filter(Boolean));
  const item = (label, icon) => `<button class="ditem${icon ? '' : ' txt'}${remCls({ label })}" data-l="${esc(label)}" data-i="${icon || ''}">${icon ? `<img src="${icoSrc(icon)}" alt="">` : ''}<span>${esc(label)}</span></button>`;
  const roleItems = rs => rs.flatMap(r => r.reminders.map(l => item(l, r.id))).join('');
  const playing = SCRIPT.roles.filter(r => ip.has(r.id) && r.reminders.length);
  const others = SCRIPT.roles.filter(r => !ip.has(r.id) && r.reminders.length);
  const tp = drawerTarget && P(drawerTarget);
  $('drawerFor').textContent = tp ? `pour ${tp.name} — touchez pour poser` : 'touchez un jeton pour le poser sur la table';
  $('drawerBody').innerHTML =
    (playing.length ? `<h3>Rôles en jeu</h3><div class="dgrid">${roleItems(playing)}</div>` : '') +
    `<h3>Généraux</h3><div class="dgrid">${SCRIPT.generic.map(l => item(l)).join('')}</div>
     <h3>Jeton libre</h3><form class="free" id="freeF"><input id="freeT" maxlength="22" placeholder="Texte du jeton" autocomplete="off"><button class="btn">Poser</button></form>
     ${others.length ? `<details><summary>Autres rôles du scénario</summary><div class="dgrid">${roleItems(others)}</div></details>` : ''}`;
  $('drawerBody').querySelectorAll('.ditem').forEach(b => b.onclick = () => placeReminder(b.dataset.l, b.dataset.i || null));
  $('freeF').onsubmit = e => { e.preventDefault(); const v = $('freeT').value.trim(); if (v) { placeReminder(v, null); $('freeT').value = ''; } };
}
function placeReminder(label, icon) {
  const b = board.getBoundingClientRect(), tp = drawerTarget && P(drawerTarget);
  let x, y;
  if (tp) {
    // à côté du joueur, côté centre de la table, en éventail
    const n = st.rem.filter(r => r.on === tp.id).length;
    const ang = Math.atan2(.5 - tp.y, .5 - tp.x) + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * .55;
    const dist = TOK * (n ? 1.05 : .95);
    x = tp.x + Math.cos(ang) * dist / b.width; y = tp.y + Math.sin(ang) * dist / b.height;
  } else {
    const n = st.rem.length % 8; x = .5 + (n % 4 - 1.5) * TOK * .75 / b.width; y = .5 + (n < 4 ? -.4 : .4) * TOK / b.height;
  }
  mut(() => { st.rem.push({ id: uid(), label, icon, x: Math.min(.97, Math.max(.03, x)), y: Math.min(.97, Math.max(.03, y)), on: tp ? tp.id : null }); });
  toast(`« ${label} » posé${tp ? ' près de ' + tp.name : ''}`);
}

// ---------- conseiller du Conteur ----------
// Calcule la vraie info depuis le grimoire (ordre de table = position des jetons autour du centre),
// les variantes permises (Reclus / Espion) et une suggestion selon le camp à aider (st.lean : -1 Bien, 0, 1 Mal).
const pick = a => a[Math.floor(Math.random() * a.length)];
const pickOr = (a, f) => a.length ? pick(a) : f;
const isEvil = p => ROLE[p.role].team === 'sbire' || ROLE[p.role].team === 'demon';
const INFO = ['lavandiere', 'libraire', 'enqueteur', 'chef', 'empathique', 'voyante', 'croquemort', 'gardien'];
function ppx(o) { const b = board.getBoundingClientRect(); return { x: o.x * b.width, y: o.y * b.height }; }
// un jeton d'état "compte" pour le joueur le plus proche, s'il est posé sur lui ou juste à côté
function hasRem(label, p) {
  const a = ppx(p);
  return st.rem.some(r => {
    if (r.label !== label) return false;
    const c = ppx(r), d = Math.hypot(c.x - a.x, c.y - a.y);
    if (d > TOK * 1.3) return false;
    return st.players.every(q => q.id === p.id || Math.hypot(ppx(q).x - c.x, ppx(q).y - c.y) >= d);
  });
}
function stat(p) { const drunk = !!ROLE[p.role].drunk, poisoned = hasRem('Empoisonné', p); return { drunk, poisoned, bad: drunk || poisoned }; }
function seatOrder() {
  const ps = st.players.map(p => ({ p, c: ppx(p) })); if (!ps.length) return [];
  const cx = ps.reduce((s, o) => s + o.c.x, 0) / ps.length, cy = ps.reduce((s, o) => s + o.c.y, 0) / ps.length;
  const ang = o => { const a = Math.atan2(o.c.y - cy, o.c.x - cx) + Math.PI / 2; return a < 0 ? a + 2 * Math.PI : a; };
  return ps.sort((a, b) => ang(a) - ang(b)).map(o => o.p);
}
function evilVariants() {
  const base = new Set(st.players.filter(isEvil).map(p => p.id));
  const flips = st.players.filter(p => (p.role === 'reclus' || p.role === 'espion') && !stat(p).poisoned);
  const out = [];
  for (let m = 0; m < 1 << flips.length; m++) {
    const s = new Set(base);
    flips.forEach((p, i) => { if (m >> i & 1) { if (s.has(p.id)) s.delete(p.id); else s.add(p.id); } });
    out.push(s);
  }
  return { base, out };
}
function chefCount(ev) { const o = seatOrder(), n = o.length; let c = 0; for (let i = 0; i < n; i++) if (ev.has(o[i].id) && ev.has(o[(i + 1) % n].id)) c++; return n > 2 ? c : 0; }
function empathNeighbours(p) {
  const o = seatOrder(), n = o.length, i = o.findIndex(x => x.id === p.id), res = [];
  for (const dir of [1, -1]) for (let k = 1; k < n; k++) { const q = o[((i + dir * k) % n + n) % n]; if (q.id !== p.id && !q.dead) { if (!res.includes(q)) res.push(q); break; } }
  return res;
}
const notInPlay = team => SCRIPT.roles.filter(r => r.team === team && !st.players.some(p => p.role === r.id || p.thinks === r.id)).map(r => r.id);
const whoBad = p => `<b>${esc(p.name)}</b> est ${stat(p).drunk ? 'ivre' : "sous l'effet du poison"}`;
const leanWord = () => (st.lean || 0) > 0 ? 'pour aider le Mal' : (st.lean || 0) < 0 ? 'pour aider le Bien' : '';

function numAdv(tv, vals, imp, p) {
  const lean = st.lean || 0, alt = [...new Set(vals)].filter(v => v !== tv).sort((a, b) => a - b);
  let h = `Vraie réponse : <b>${tv}</b>.` + (alt.length ? ` Possible aussi : <b>${alt.join(' ou ')}</b> (Reclus / Espion).` : '');
  let sug = tv;
  if (imp) {
    sug = lean > 0 ? (tv > 0 ? 0 : 1) : lean < 0 ? tv : Math.max(0, tv + pick([-1, 1]));
    h += `<br>${whoBad(p)} : suggestion <b>${sug}</b>, ${lean > 0 ? 'pour brouiller les pistes' : lean < 0 ? 'une info vraie qui reste fiable' : 'une info fausse mais plausible'}.`;
  } else if (lean > 0 && alt.length) { sug = alt[0]; h += `<br>Pour aider le Mal : donnez la variante <b>${sug}</b>.`; }
  return { html: h, acts: [{ label: `Montrer ${sug}`, k: 'num', v: sug }] };
}
function pairAdv(p, team, imp) {
  const lean = st.lean || 0, others = st.players.filter(q => q.id !== p.id);
  const ofTeam = others.filter(q => ROLE[q.role].team === team);
  const teamRoles = SCRIPT.roles.filter(r => r.team === team).map(r => r.id);
  const tl = { villageois: 'Villageois', paria: 'Paria', sbire: 'Sbire' }[team];
  const with2 = t => shuffle([t, pickOr(others.filter(q => q.id !== t.id), t)]);
  const out = (r, [x, y], n) => ({ html: `Suggestion : montrez <b>${esc(ROLE[r].name)}</b> et désignez <b>${esc(x.name)}</b> et <b>${esc(y.name)}</b>.${n ? '<br>' + n : ''}`, acts: [{ label: `Montrer ${ROLE[r].name}`, k: 'role', v: r }] });
  if (imp) {
    if (lean > 0) {
      if (team === 'villageois') {
        const e = pickOr(others.filter(isEvil), pick(others));
        const r = st.bluffs.find(b => ROLE[b].team === 'villageois') || pickOr(notInPlay('villageois'), pick(teamRoles));
        return out(r, with2(e), `${whoBad(p)} : on fait passer un méchant (${esc(e.name)}) pour un ${tl}${st.bluffs.includes(r) ? ', en accord avec un bluff du Démon' : ''}.`);
      }
      if (team === 'sbire') { const g = shuffle(others.filter(q => !isEvil(q))); return out(pick(teamRoles), g.length > 1 ? g : with2(pick(others)), `${whoBad(p)} : deux bons joueurs accusés à tort.`); }
      const t = pickOr(others.filter(q => INFO.includes(q.role)), pick(others));
      return out('ivrogne', with2(t), `${whoBad(p)} : un Villageois à info (${esc(t.name)}) désigné comme Ivrogne, ce qui discrédite son info.`);
    }
    if (lean < 0 && ofTeam.length) { const t = pick(ofTeam); return out(t.role, with2(t), `${whoBad(p)} : info vraie, elle reste fiable.`); }
    return out(pick(teamRoles), shuffle(others).slice(0, 2), `${whoBad(p)} : info au hasard, plausible.`);
  }
  // joueur sobre : info vraie, avec la variante Espion / Reclus si elle existe
  const misRole = team === 'sbire' ? 'reclus' : 'espion';
  const mis = others.find(q => q.role === misRole && !stat(q).poisoned);
  const misTxt = mis ? `${team === 'sbire' ? 'Le Reclus' : "L'Espion"} (${esc(mis.name)}) peut aussi être montré comme un ${tl}, car son pouvoir lui permet d'apparaître ${team === 'sbire' ? 'méchant' : 'gentil (Villageois ou Paria)'}` : '';
  if (lean > 0 && mis) return out(pickOr(team === 'sbire' ? teamRoles : notInPlay(team), pick(teamRoles)), with2(mis), misTxt + (team === 'sbire' ? '. Variante choisie pour aider le Mal : un bon joueur passe pour un Sbire.' : ". Variante choisie pour aider le Mal : un rôle absent du jeu, que l'Espion pourra annoncer sans être contredit."));
  if (!ofTeam.length) return { html: `Aucun ${tl} en jeu : montrez <b>0</b>.${misTxt ? '<br>' + misTxt + '.' : ''}`, acts: [{ label: 'Montrer 0', k: 'num', v: 0 }] };
  const t = pick(ofTeam);
  return out(t.role, with2(t), misTxt ? misTxt + '.' : '');
}
function ftAdv(p, imp) {
  const lean = st.lean || 0, rh = st.players.find(q => hasRem('Faux positif', q));
  const acts = []; let h;
  if (rh) h = `Faux positif : <b>${esc(rh.name)}</b>.`;
  else {
    const goods = st.players.filter(q => !isEvil(q) && q.id !== p.id);
    const c = lean > 0 ? (goods.find(q => q.role === 'saint') || pickOr(goods.filter(q => INFO.includes(q.role)), pick(goods)))
      : lean < 0 ? pickOr(goods.filter(q => ['soldat', 'reclus', 'mercenaire', 'maire', 'majordome'].includes(q.role)), pick(goods)) : pick(goods);
    if (c) { h = `Aucun faux positif posé. Suggestion : <b>${esc(c.name)}</b> (${esc(ROLE[c.role].name)})${c.role === 'saint' ? ', le piège classique' : ''}.`; acts.push({ label: `Faux positif sur ${c.name}`, k: 'rh', v: c.id }); }
    else h = 'Aucun faux positif posé.';
  }
  const ids = st.ftPick && st.ftPick.n === st.n ? st.ftPick.ids.map(P).filter(Boolean) : [];
  if (ids.length === 2) {
    const yes = ids.some(q => ROLE[q.role].team === 'demon' || (rh && q.id === rh.id));
    const maybe = !yes && ids.some(q => q.role === 'reclus' && !stat(q).poisoned);
    h += `<br>${esc(ids[0].name)} et ${esc(ids[1].name)} : vraie réponse <b>${yes ? 'OUI' : 'NON'}</b>${maybe ? ' (OUI possible : le Reclus peut compter comme Démon)' : ''}.`;
    let sug = yes;
    if (imp) { sug = lean > 0 ? !yes : lean < 0 ? yes : pick([true, false]); h += `<br>${whoBad(p)} : répondez <b>${sug ? 'OUI' : 'NON'}</b>.`; }
    else if (lean > 0 && maybe) { sug = true; h += ' Pour aider le Mal : répondez OUI.'; }
    acts.unshift({ label: `Montrer ${sug ? 'OUI' : 'NON'}`, k: 'yn', v: sug });
  }
  acts.push({ label: ids.length === 2 ? 'Changer les 2 joueurs' : 'Choisir les 2 joueurs désignés', k: 'ft' });
  return { html: h, acts };
}
function utAdv(p, imp) {
  const lean = st.lean || 0, e = st.lastExec && st.lastExec.n === st.n - 1 ? P(st.lastExec.id) : null;
  if (!e) return { html: "Aucune exécution enregistrée hier : ne réveillez pas le Croque-mort (ou montrez le rôle noté à la main)." };
  let r = e.role, n = '';
  const sober = !stat(e).poisoned;
  if (e.role === 'espion' && sober) n = "L'Espion peut être montré comme un rôle bon.";
  if (e.role === 'reclus' && sober) n = 'Le Reclus peut être montré comme un Sbire ou le Démon.';
  if (imp) {
    if (lean > 0) { r = isEvil(e) ? pickOr(notInPlay('villageois'), 'soldat') : pick(SCRIPT.roles.filter(x => x.team === 'sbire')).id; n = `${whoBad(p)} : on maquille le rôle de l'exécuté.`; }
    else n = `${whoBad(p)} : ${lean < 0 ? 'montrez le vrai rôle' : 'vous pouvez montrer un autre rôle plausible'}.`;
  } else if (lean > 0 && e.role === 'espion' && sober) { r = pickOr(notInPlay('villageois'), 'soldat'); n += ' Pour aider le Mal : faites-le.'; }
  return { html: `Exécuté hier : <b>${esc(e.name)}</b>. Suggestion : montrez <b>${esc(ROLE[r].name)}</b>.${n ? '<br>' + n : ''}`, acts: [{ label: `Montrer ${ROLE[r].name}`, k: 'role', v: r }] };
}
function bluffAdv() {
  const lean = st.lean || 0;
  const pref = lean > 0 ? ['chef', 'lavandiere', 'libraire', 'enqueteur', 'empathique', 'croquemort'] : lean < 0 ? ['soldat', 'vierge', 'mercenaire', 'moine', 'maire'] : null;
  if (!pref) return { html: "Évitez un bluff qu'un vrai joueur va forcément annoncer : la contradiction tombe trop vite." };
  const taken = new Set(st.players.flatMap(p => [p.role, p.thinks]));
  let b = pref.filter(id => !taken.has(id)).slice(0, 3);
  if (b.length < 3) b = b.concat(randomBluffs(st.players).filter(id => !b.includes(id))).slice(0, 3);
  return { html: lean > 0 ? 'Pour aider le Mal : des rôles de 1re nuit, difficiles à vérifier.' : 'Pour aider le Bien : des rôles faciles à contredire.', acts: [{ label: 'Utiliser : ' + b.map(id => ROLE[id].name).join(', '), k: 'bluffs', v: b }] };
}
function genAdvice(s) {
  if (s.id === 'info-demon') return bluffAdv();
  const p = s.who && (s.who.find(q => !q.dead) || s.who[0]); if (!p) return null;
  if (p.dead && s.role !== 'gardien') return null;
  const lean = st.lean || 0, imp = stat(p).bad, ev = evilVariants();
  switch (s.role) {
    case 'chef': return numAdv(chefCount(ev.base), ev.out.map(chefCount), imp, p);
    case 'empathique': {
      const nb = empathNeighbours(p), f = e => nb.filter(q => e.has(q.id)).length, r = numAdv(f(ev.base), ev.out.map(f), imp, p);
      r.html = `Voisins vivants : ${nb.map(q => esc(q.name)).join(' et ')}. ` + r.html; return r;
    }
    case 'lavandiere': return pairAdv(p, 'villageois', imp);
    case 'libraire': return pairAdv(p, 'paria', imp);
    case 'enqueteur': return pairAdv(p, 'sbire', imp);
    case 'voyante': return ftAdv(p, imp);
    case 'croquemort': return utAdv(p, imp);
    case 'gardien': return { html: "Montrez le vrai rôle du joueur désigné. Le Reclus peut apparaître Sbire ou Démon, l'Espion peut apparaître bon." + (imp ? `<br>${whoBad(p)} : ${lean > 0 ? 'montrez un rôle qui disculpe un méchant ou accuse un bon' : lean < 0 ? 'montrez le vrai rôle' : 'montrez un rôle plausible, vrai ou non'}.` : '') };
    case 'diablotin': return { html: lean > 0 ? "Pour aider le Mal : s'il vise le Maire, faites mourir à sa place un Villageois utile. S'il se tue, choisissez le Sbire le moins soupçonné." : lean < 0 ? "Pour aider le Bien : s'il vise le Maire, laissez le Maire mourir normalement. S'il se tue, choisissez le Sbire le plus soupçonné." : "S'il vise le Maire, un autre joueur peut mourir à sa place. S'il se tue, la Confidente devient le Démon en priorité (5 vivants ou plus)." };
  }
  return null;
}
function advSig() {
  return JSON.stringify([st.lean || 0, seatOrder().map(p => [p.id, p.role, p.dead ? 1 : 0, p.thinks]),
    st.players.map(p => (stat(p).poisoned ? 'p' : '') + (hasRem('Faux positif', p) ? 'r' : '')), st.lastExec, st.ftPick, st.bluffs]);
}
function adviceFor(s, sig) {
  const key = st.n + ':' + s.id; let c = st.adv[key];
  if (!c || c.sig !== sig) { c = genAdvice(s); if (!c) return null; c.sig = sig; st.adv[key] = c; save(); }
  return c;
}
function balance() {
  const A = alive(), E = st.players.filter(p => !p.dead && isEvil(p)).length;
  const d = Math.max(0, Math.ceil(((st.phase === 'night' ? A - 1 : A) - 2) / 2));
  const demonAlive = st.players.some(p => !p.dead && ROLE[p.role].team === 'demon');
  const info = st.players.filter(p => !p.dead && ['empathique', 'voyante', 'croquemort'].includes(p.role) && !stat(p).bad).length;
  const mayor = st.players.some(p => !p.dead && p.role === 'maire' && !stat(p).bad);
  const sw = A >= 5 && st.players.some(p => !p.dead && p.role === 'confidente');
  const s = d - E - (sw ? .5 : 0) + (info >= 2 ? 1 : info === 0 ? -1 : 0) + (mayor ? .5 : 0);
  return { A, E, d, info, mayor, demonAlive, s };
}
function balanceHTML() {
  const b = balance(), lean = st.lean || 0;
  const verdict = !b.demonAlive ? 'plus de Démon en vie' : b.s >= 1 ? 'le Bien semble avantagé' : b.s <= -1 ? 'le Mal semble avantagé' : 'partie serrée';
  const hint = !b.demonAlive ? '' : b.s >= 1 && lean <= 0 ? 'Pour resserrer : aidez un peu le Mal.' : b.s <= -1 && lean >= 0 ? 'Pour resserrer : aidez un peu le Bien.' : '';
  return `<div class="blk"><h3>Équilibre : ${verdict}</h3>
    <div class="facts"><span><b>${b.d}</b> exécution${b.d > 1 ? 's' : ''} avant la finale</span><span><b>${b.E}</b> méchant${b.E > 1 ? 's' : ''} sur ${b.A} vivants</span><span><b>${b.info}</b> info${b.info > 1 ? 's' : ''} fiable${b.info > 1 ? 's' : ''} par nuit</span>${b.mayor ? '<span>Maire en vie</span>' : ''}</div>
    ${hint ? `<p class="hint">${hint}</p>` : ''}
    <div class="seg" role="group" aria-label="Camp à aider">${[[-1, 'Aider le Bien'], [0, 'Neutre'], [1, 'Aider le Mal']].map(([v, l]) => `<button class="${lean === v ? 'on' : ''}" data-lean="${v}">${l}</button>`).join('')}</div>
    <details><summary>Techniques du Conteur</summary><ul>${SCRIPT.tips[String(lean)].map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>
    <p class="small">Repère approximatif : exécutions restantes, méchants en vie, infos fiables.</p></div>`;
}
function bindAdvice(body) {
  body.querySelectorAll('[data-lean]').forEach(b => b.onclick = () => mut(() => { st.lean = +b.dataset.lean; }));
  body.querySelectorAll('[data-reroll]').forEach(b => b.onclick = () => mut(() => { delete st.adv[st.n + ':' + b.dataset.reroll]; }));
  body.querySelectorAll('[data-adv]').forEach(b => b.onclick = () => {
    const c = st.adv[st.n + ':' + b.dataset.adv], a = c && c.acts[+b.dataset.i]; if (!a) return;
    if (a.k === 'num') reveal({ num: a.v });
    else if (a.k === 'role') reveal({ title: 'Ce rôle', role: a.v });
    else if (a.k === 'yn') reveal({ yn: a.v });
    else if (a.k === 'bluffs') mut(() => { st.bluffs = a.v; });
    else if (a.k === 'rh') { drawerTarget = a.v; placeReminder('Faux positif', 'voyante'); drawerTarget = null; }
    else if (a.k === 'ft') pickTwo();
  });
}
function pickTwo() {
  const sel = [];
  const draw = s => {
    s.innerHTML = `<h2>Joueurs désignés par la Voyante <span class="cnt ${sel.length === 2 ? 'ok' : 'ko'}">${sel.length}/2</span></h2>
      <div class="acts">${st.players.map(p => `<button class="btn${sel.includes(p.id) ? ' wine' : ''}" data-p="${p.id}">${esc(p.name)}${p.dead ? ' †' : ''}</button>`).join('')}</div>
      <div class="acts"><button class="btn blue" id="tOk" ${sel.length === 2 ? '' : 'disabled'}>Valider</button><button class="btn" id="tX">Annuler</button></div>`;
    s.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const id = +b.dataset.p, i = sel.indexOf(id); if (i >= 0) sel.splice(i, 1); else if (sel.length < 2) sel.push(id); draw(s); });
    s.querySelector('#tOk').onclick = () => { closeModal(); mut(() => { st.ftPick = { n: st.n, ids: sel.slice() }; }); };
    s.querySelector('#tX').onclick = closeModal;
  };
  openModal('', draw);
}

// ---------- déroulé nuit / jour ----------
function nightSteps() {
  const key = st.n === 1 ? 'first' : 'other', txt = st.n === 1 ? 'firstText' : 'otherText';
  const steps = SCRIPT.steps.filter(s => s[key] != null && (!s.min || st.players.length >= s.min))
    .map(s => ({ id: s.id, order: s[key], name: s.name, text: s.text, action: s.action, who: [] }));
  for (const r of SCRIPT.roles) {
    if (r[key] == null) continue;
    const who = st.players.filter(p => p.role === r.id || p.thinks === r.id);
    if (!who.length) continue;
    steps.push({ id: r.id, order: r[key], name: r.name, text: r[txt], action: r.action, role: r.id, who });
  }
  return steps.sort((a, b) => a.order - b.order);
}
const ACT = { role: 'Montrer un rôle', number: 'Montrer un nombre', yesno: 'Oui / Non', bluffs: 'Montrer les bluffs', spy: 'Passer en mode Espion' };
function renderSide() {
  const body = $('sideBody');
  if (!st.players.length) { body.innerHTML = '<p>Aucune partie en cours.</p>'; return; }
  if (st.phase === 'night') {
    const steps = nightSteps(), sig = advSig();
    body.innerHTML = balanceHTML() + (st.n === 1 ? `<div class="blk"><h3>Bluffs du Démon</h3><div class="row"><div class="minis">${st.bluffs.map(b => `<img src="${tokSrc(b)}" alt="${esc(ROLE[b].name)}">`).join('')}</div><button class="btn" id="bEdit">Modifier</button></div></div>` : '') +
      steps.map(s => {
        const dead = s.who.length && s.who.every(p => p.dead) && s.role !== 'gardien';
        const who = s.who.map(p => esc(p.name) + (p.thinks === s.role ? ' (Ivrogne)' : '') + (p.dead ? ' †' : '')).join(', ');
        return `<div class="step${st.checks[s.id] ? ' done' : ''}${dead ? ' deadr' : ''}" data-s="${s.id}">
          ${s.role ? `<img src="${icoSrc(s.role)}" alt="">` : `<div class="dot">${s.id === 'aube' ? ICON.sun : ICON.moon}</div>`}
          <div><b>${esc(s.name)}</b>${who ? ` <span class="who">— ${who}</span>` : ''}<p>${esc(s.text)}</p>
          ${advBox(s, sig)}
          ${s.action ? `<div class="acts"><button class="btn" data-a="${s.action}" data-r="${s.role || ''}">${ACT[s.action]}</button></div>` : ''}</div>
          <button class="chk" data-c="${s.id}" aria-label="Fait">${st.checks[s.id] ? ICON.check : ''}</button></div>`;
      }).join('') + `<div class="acts" style="margin-top:14px"><button class="btn big" id="toDay">${ICON.sun}Passer au jour ${st.n}</button></div>`;
    body.querySelectorAll('[data-c]').forEach(b => b.onclick = () => mut(() => { st.checks[b.dataset.c] = !st.checks[b.dataset.c]; }));
    body.querySelectorAll('[data-a]').forEach(b => b.onclick = () => quickAction(b.dataset.a, b.dataset.r));
    const be = body.querySelector('#bEdit'); if (be) be.onclick = editBluffs;
    bindAdvice(body);
    $('toDay').onclick = () => mut(() => { st.phase = 'day'; st.noms = []; });
  } else {
    const a = alive(), need = Math.ceil(a / 2);
    const max = Math.max(0, ...st.noms.map(n => n.votes));
    const top = st.noms.filter(n => n.votes === max);
    const block = max >= need && top.length === 1 ? top[0].id : null;
    body.innerHTML = balanceHTML() + `<div class="blk row" style="justify-content:space-between"><div><div class="big-n">${a}</div>vivants</div><div><div class="big-n">${need}</div>votes pour exécuter</div><div><div class="big-n">${st.players.filter(p => p.dead && !p.voteUsed).length}</div>votes fantômes</div></div>
      <h3 style="margin:14px 0 4px">Nominations</h3>
      ${st.noms.map(n => `<div class="nom${n.id === block ? ' block' : ''}"><span class="n">${esc(P(n.t)?.name || '?')}</span>
        <button class="btn icon" data-m="${n.id}" aria-label="Moins un vote">−</button><span class="v">${n.votes}</span><button class="btn icon" data-p="${n.id}" aria-label="Plus un vote">+</button><button class="btn icon" data-d="${n.id}" aria-label="Supprimer">${ICON.close}</button></div>`).join('') || '<p style="margin:4px 0">Aucune nomination pour l\'instant.</p>'}
      <div class="acts"><button class="btn" id="addNom">${ICON.plus}Nomination</button>${block ? `<button class="btn wine" id="exec">Exécuter ${esc(P(st.noms.find(n => n.id === block).t)?.name || '')}</button>` : ''}</div>
      <div class="acts" style="margin-top:22px"><button class="btn big" id="toNight">${ICON.moon}Passer à la nuit ${st.n + 1}</button></div>`;
    body.querySelectorAll('[data-p]').forEach(b => b.onclick = () => mut(() => { st.noms.find(n => n.id == b.dataset.p).votes++; }));
    body.querySelectorAll('[data-m]').forEach(b => b.onclick = () => mut(() => { const n = st.noms.find(n => n.id == b.dataset.m); n.votes = Math.max(0, n.votes - 1); }));
    body.querySelectorAll('[data-d]').forEach(b => b.onclick = () => mut(() => { st.noms = st.noms.filter(n => n.id != b.dataset.d); }));
    $('addNom').onclick = () => pickPlayer('Qui est nominé ?', pid => mut(() => { st.noms.push({ id: uid(), t: pid, votes: 0 }); }));
    const ex = $('exec'); if (ex) ex.onclick = () => { const n = st.noms.find(n => n.id === block); mut(() => { const p = P(n.t); if (p) p.dead = true; st.lastExec = { id: n.t, n: st.n }; }); toast('Exécution enregistrée'); };
    bindAdvice(body);
    $('toNight').onclick = () => mut(() => { st.phase = 'night'; st.n++; st.checks = {}; st.noms = []; st.adv = {}; });
  }
}
function advBox(s, sig) {
  const c = adviceFor(s, sig); if (!c) return '';
  const acts = (c.acts || []).map((a, i) => `<button class="btn" data-adv="${s.id}" data-i="${i}">${esc(a.label)}</button>`).join('');
  return `<div class="adv"><div>${c.html}</div>${acts ? `<div class="acts">${acts}<button class="btn" data-reroll="${s.id}">Autre suggestion</button></div>` : ''}</div>`;
}
function pickPlayer(title, cb) {
  openModal(`<h2>${esc(title)}</h2><div class="acts">${st.players.map(p => `<button class="btn${p.dead ? '' : ''}" data-p="${p.id}">${esc(p.name)}${p.dead ? ' †' : ''}</button>`).join('')}</div><div class="acts"><button class="btn" id="ppX">Annuler</button></div>`, s => {
    s.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { closeModal(); cb(+b.dataset.p); });
    s.querySelector('#ppX').onclick = closeModal;
  });
}
function editBluffs() {
  const sel = new Set(st.bluffs), ip = inPlay();
  const draw = s => {
    s.innerHTML = `<h2>Bluffs du Démon <span class="cnt ${sel.size === 3 ? 'ok' : 'ko'}">${sel.size}/3</span></h2><p>Personnages bons qui ne sont pas en jeu.</p>
      <div class="rgrid">${SCRIPT.roles.filter(GOOD).map(r => `<button class="rcell${sel.has(r.id) ? ' sel' : ''}${ip.has(r.id) ? ' off' : ''}" data-r="${r.id}"><img src="${tokSrc(r.id)}" alt="">${esc(r.name)}</button>`).join('')}</div>
      <div class="acts"><button class="btn" id="bRnd">Au hasard</button><button class="btn wine" id="bOk">Valider</button><button class="btn" id="bX">Annuler</button></div>`;
    s.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const r = b.dataset.r; sel.has(r) ? sel.delete(r) : sel.size < 3 && sel.add(r); draw(s); });
    s.querySelector('#bRnd').onclick = () => { sel.clear(); randomBluffs(st.players).forEach(r => sel.add(r)); draw(s); };
    s.querySelector('#bOk').onclick = () => { closeModal(); mut(() => { st.bluffs = [...sel]; }); };
    s.querySelector('#bX').onclick = closeModal;
  };
  openModal('', draw);
}
function quickAction(a, rid) {
  if (a === 'spy') return enterSpy();
  if (a === 'bluffs') return reveal({ title: 'Ces personnages ne sont pas en jeu', roles: st.bluffs });
  if (a === 'number') return pickNumber();
  if (a === 'yesno') return pickYesNo();
  if (a === 'role') return pickRole('Rôle à montrer', null, r => reveal({ title: rid === 'confidente' ? 'Tu es maintenant' : 'Ce rôle', role: r }));
}
function pickNumber() {
  openModal(`<h2>Nombre à montrer</h2><div class="keypad">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="btn" data-n="${n}">${n}</button>`).join('')}</div><div class="acts"><button class="btn" id="kX">Annuler</button></div>`, s => {
    s.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { closeModal(); reveal({ num: b.dataset.n }); });
    s.querySelector('#kX').onclick = closeModal;
  });
}
function pickYesNo() {
  openModal(`<h2>Réponse à montrer</h2><div class="acts"><button class="btn big blue" data-y="1">Oui</button><button class="btn big wine" data-y="0">Non</button><button class="btn" id="yX">Annuler</button></div>`, s => {
    s.querySelectorAll('[data-y]').forEach(b => b.onclick = () => { closeModal(); reveal({ yn: b.dataset.y === '1' }); });
    s.querySelector('#yX').onclick = closeModal;
  });
}

// ---------- écran à montrer au joueur ----------
function reveal(o) {
  let h = '';
  if (o.title) h += `<h2>${esc(o.title)}</h2>`;
  if (o.role) h += `<img class="one" src="${tokSrc(o.role)}" alt="${esc(ROLE[o.role].name)}">`;
  if (o.roles) h += `<div class="many">${o.roles.map(r => `<img src="${tokSrc(r)}" alt="${esc(ROLE[r].name)}">`).join('')}</div>`;
  if (o.num != null) h += `<div class="num">${esc(o.num)}</div>`;
  if (o.yn != null) h += `<div class="yn" style="color:${o.yn ? '#7fb2f0' : '#e07a6a'}">${o.yn ? 'OUI' : 'NON'}</div>`;
  if (o.text) h += `<div class="txt">${esc(o.text)}</div>`;
  $('rvBox').innerHTML = h; $('reveal').classList.remove('flip'); $('reveal').classList.add('on');
}
$('rvClose').onclick = () => $('reveal').classList.remove('on');
$('rvFlip').onclick = () => $('reveal').classList.toggle('flip');
function openShowMenu() {
  openModal(`<h2>Montrer aux joueurs</h2><div class="acts">
    <button class="btn" id="sRole">Un rôle</button><button class="btn" id="sNum">Un nombre</button><button class="btn" id="sYn">Oui / Non</button>
    <button class="btn" id="sBl">Les bluffs</button><button class="btn" id="sMin">« Tu es un Sbire »</button><button class="btn" id="sDem">« Tu es le Démon »</button></div>
    <h3>Texte libre</h3><form class="free" id="sF" style="display:flex;gap:8px"><input class="field" id="sT" placeholder="Ex. : Choisis un joueur" autocomplete="off"><button class="btn">Montrer</button></form>
    <div class="acts"><button class="btn" id="sX">Fermer</button></div>`, s => {
    s.querySelector('#sRole').onclick = () => pickRole('Rôle à montrer', null, r => reveal({ title: 'Ce rôle', role: r }));
    s.querySelector('#sNum').onclick = pickNumber;
    s.querySelector('#sYn').onclick = pickYesNo;
    s.querySelector('#sBl').onclick = () => { closeModal(); reveal({ title: 'Ces personnages ne sont pas en jeu', roles: st.bluffs }); };
    s.querySelector('#sMin').onclick = () => { closeModal(); reveal({ text: 'Tu es un Sbire. Voici ton Démon.' }); };
    s.querySelector('#sDem').onclick = () => { closeModal(); reveal({ text: 'Tu es le Démon. Voici tes Sbires.' }); };
    s.querySelector('#sF').onsubmit = e => { e.preventDefault(); const v = s.querySelector('#sT').value.trim(); if (v) { closeModal(); reveal({ text: v }); } };
    s.querySelector('#sX').onclick = closeModal;
  });
}

// ---------- mode Espion ----------
function enterSpy() { closeModal(); closeDrawer(); $('side').classList.remove('open'); document.body.classList.add('spy'); }
{
  const b = $('spyExit'); let t = null;
  const stop = () => { clearTimeout(t); b.classList.remove('hold'); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('hold'); t = setTimeout(() => { stop(); document.body.classList.remove('spy'); }, 1200); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, stop));
}

// ---------- mise en place ----------
function need(n, sel) {
  const d = SCRIPT.distribution[n].slice();
  for (const id of sel) { const m = ROLE[id].setup; if (m) { d[0] += m.villageois || 0; d[1] += m.paria || 0; } }
  return d;
}
function drunkPick(exclude = new Set()) {
  const ip = new Set([...inPlay(), ...exclude]);
  const c = SCRIPT.roles.filter(r => r.team === 'villageois' && !ip.has(r.id));
  return c.length ? shuffle(c)[0].id : 'lavandiere';
}
function randomBluffs(players) {
  const taken = new Set(players.flatMap(p => [p.role, p.thinks]));
  return shuffle(SCRIPT.roles.filter(r => GOOD(r) && !taken.has(r.id) && !r.drunk)).slice(0, 3).map(r => r.id);
}
function randomRoles(n) {
  const pick = (team, k, pool) => shuffle(SCRIPT.roles.filter(r => r.team === team && !pool.has(r.id))).slice(0, k).forEach(r => pool.add(r.id));
  const sel = new Set(), d = SCRIPT.distribution[n];
  pick('demon', d[3], sel); pick('sbire', d[2], sel);
  const nd = need(n, sel);
  pick('paria', nd[1], sel); pick('villageois', nd[0], sel);
  return sel;
}
function openSetup() {
  const prev = st.players;
  const draft = { n: Math.min(15, Math.max(5, prev.length || 7)), names: prev.map(p => p.name), sel: new Set(), shuffle: true };
  const draw = s => {
    const nd = need(draft.n, draft.sel);
    const have = TEAMS.map(([t]) => [...draft.sel].filter(id => ROLE[id].team === t).length);
    const ok = have.every((h, i) => h === nd[i]);
    const names = Array.from({ length: draft.n }, (_, i) => draft.names[i] || '');
    s.innerHTML = `<h2>Nouvelle partie</h2>
      <h3>Joueurs</h3><div class="stepper"><button class="btn icon" id="nMinus" aria-label="Moins">−</button><span class="big-n">${draft.n}</span><button class="btn icon" id="nPlus" aria-label="Plus">+</button></div>
      <h3>Noms <span style="font-weight:400;font-size:15px">(dans l'ordre de la table, optionnel)</span></h3>
      <div class="names">${names.map((v, i) => `<input id="nm-${i}" value="${esc(v)}" placeholder="Joueur ${i + 1}" autocomplete="off">`).join('')}</div>
      <h3>Rôles</h3><div class="acts" style="margin:0 0 6px"><button class="btn" id="rRnd">Tirage au hasard</button><button class="btn" id="rClr">Tout désélectionner</button></div>
      ${TEAMS.map(([t, lab], i) => `<h3>${lab}<span class="cnt ${have[i] === nd[i] ? 'ok' : 'ko'}">${have[i]}/${nd[i]}</span>${t === 'paria' && nd[1] !== SCRIPT.distribution[draft.n][1] ? ' <span style="font-weight:400;font-size:15px">(Baron : +2)</span>' : ''}</h3>
        <div class="rgrid">${SCRIPT.roles.filter(r => r.team === t).map(r => `<button class="rcell${draft.sel.has(r.id) ? ' sel' : ''}" data-r="${r.id}"><img src="${tokSrc(r.id)}" alt="">${esc(r.name)}</button>`).join('')}</div>`).join('')}
      <label class="chk2"><input type="checkbox" id="shuf" ${draft.shuffle ? 'checked' : ''}> Distribuer les rôles au hasard autour de la table</label>
      ${ok ? '' : '<p class="warn">La répartition ne correspond pas au nombre de joueurs. Vous pouvez quand même lancer.</p>'}
      ${prev.length ? '<p class="warn">La partie en cours sera remplacée (vous pourrez annuler).</p>' : ''}
      <div class="acts"><button class="btn big wine" id="go" ${draft.sel.size ? '' : 'disabled'}>Lancer la partie</button><button class="btn" id="gX">Annuler</button></div>`;
    const keepNames = () => names.forEach((_, i) => { const e = s.querySelector('#nm-' + i); if (e) draft.names[i] = e.value; });
    s.querySelector('#nMinus').onclick = () => { keepNames(); draft.n = Math.max(5, draft.n - 1); draw(s); };
    s.querySelector('#nPlus').onclick = () => { keepNames(); draft.n = Math.min(15, draft.n + 1); draw(s); };
    s.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { keepNames(); const r = b.dataset.r; draft.sel.has(r) ? draft.sel.delete(r) : draft.sel.add(r); draw(s); });
    s.querySelector('#rRnd').onclick = () => { keepNames(); draft.sel = randomRoles(draft.n); draw(s); };
    s.querySelector('#rClr').onclick = () => { keepNames(); draft.sel.clear(); draw(s); };
    s.querySelector('#shuf').onchange = e => { draft.shuffle = e.target.checked; };
    s.querySelector('#gX').onclick = closeModal;
    s.querySelector('#go').onclick = () => { keepNames(); closeModal(); startGame(draft); };
  };
  openModal('', draw);
}
function seatPositions(n) {
  // ellipse qui laisse libres la barre du haut et le nom sous les jetons du bas
  const w = innerWidth, h = innerHeight, t = fitTok(n);
  const top = TOP_UI + t / 2, bot = t / 2 + BOT_NAME, side = t / 2 + 10;
  const ry = Math.max(30, (h - top - bot) / 2), rx = Math.max(30, Math.min((w - 2 * side) / 2, ry * 1.9)), cy = (top + h - bot) / 2;
  return Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return { x: (w / 2 + rx * Math.cos(a)) / w, y: (cy + ry * Math.sin(a)) / h }; });
}
function startGame(d) {
  let roles = [...d.sel]; if (d.shuffle) roles = shuffle(roles);
  const pos = seatPositions(d.n);
  mut(() => {
    const keepSize = st.size; st = blank(); st.size = keepSize;
    st.players = Array.from({ length: d.n }, (_, i) => ({ id: uid(), name: (d.names[i] || '').trim() || `Joueur ${i + 1}`, role: roles[i % roles.length], thinks: null, dead: false, voteUsed: false, x: pos[i].x, y: pos[i].y }));
    const used = new Set();
    st.players.forEach(p => { if (ROLE[p.role].drunk) { p.thinks = drunkPick(used); used.add(p.thinks); } });
    st.bluffs = randomBluffs(st.players);
  });
  toast('Partie lancée — Nuit 1');
}

// ---------- transfert de partie (code / QR) ----------
// La partie est réduite à l'essentiel, compressée puis encodée en texte : « G1.xxxx » (G0 = sans compression).
const RID = SCRIPT.roles.map(r => r.id);
function packState() {
  const k = v => Math.round(v * 1000), ri = id => RID.indexOf(id), pi = id => st.players.findIndex(p => p.id === id);
  return {
    s: SCRIPT.id, n: st.n, ph: st.phase === 'day' ? 1 : 0, l: st.lean || 0, z: st.size,
    p: st.players.map(p => [p.name, ri(p.role), p.thinks ? ri(p.thinks) : -1, (p.dead ? 1 : 0) | (p.voteUsed ? 2 : 0), k(p.x), k(p.y), p.was ? ri(p.was) : -1]),
    r: st.rem.map(r => [r.label, r.icon ? ri(r.icon) : -1, k(r.x), k(r.y)]),
    b: st.bluffs.map(ri),
    e: st.lastExec ? [pi(st.lastExec.id), st.lastExec.n] : null,
    c: Object.keys(st.checks).filter(x => st.checks[x]),
    m: st.noms.map(m => [pi(m.t), m.votes]),
    f: st.ftPick ? [st.ftPick.n, ...st.ftPick.ids.map(pi)] : null,
  };
}
function unpackState(o) {
  if (!o || o.s !== SCRIPT.id || !Array.isArray(o.p)) throw new Error('code invalide');
  const s = blank(); s.size = o.z || 104; s.n = o.n || 1; s.phase = o.ph ? 'day' : 'night'; s.lean = o.l || 0;
  s.players = o.p.map(a => ({ id: s.next++, name: String(a[0]).slice(0, 40), role: RID[a[1]], thinks: a[2] >= 0 ? RID[a[2]] : null, dead: !!(a[3] & 1), voteUsed: !!(a[3] & 2), x: a[4] / 1000, y: a[5] / 1000, was: a[6] >= 0 ? RID[a[6]] || null : null }));
  if (s.players.some(p => !p.role)) throw new Error('rôle inconnu');
  s.rem = (o.r || []).map(a => ({ id: s.next++, label: String(a[0]).slice(0, 30), icon: a[1] >= 0 ? RID[a[1]] : null, x: a[2] / 1000, y: a[3] / 1000, on: null }));
  s.bluffs = (o.b || []).map(i => RID[i]).filter(Boolean);
  const P_ = i => s.players[i];
  if (o.e && P_(o.e[0])) s.lastExec = { id: P_(o.e[0]).id, n: o.e[1] };
  (o.c || []).forEach(x => { s.checks[x] = true; });
  s.noms = (o.m || []).filter(a => P_(a[0])).map(a => ({ id: s.next++, t: P_(a[0]).id, votes: a[1] | 0 }));
  if (o.f && o.f.length === 3 && P_(o.f[1]) && P_(o.f[2])) s.ftPick = { n: o.f[0], ids: [P_(o.f[1]).id, P_(o.f[2]).id] };
  return s;
}
const b64u = u => { let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = t => { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; return Uint8Array.from(atob(t), c => c.charCodeAt(0)); };
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function encodeGame() {
  const raw = new TextEncoder().encode(JSON.stringify(packState()));
  try { return 'G1.' + b64u(await pipe(raw, new CompressionStream('deflate-raw'))); } catch (e) { return 'G0.' + b64u(raw); }
}
async function decodeGame(text) {
  const t = String(text).trim().replace(/^.*#partie=/, '').replace(/\s+/g, '');
  const m = t.match(/^G([01])\.([A-Za-z0-9_-]+)$/); if (!m) throw new Error('format');
  let bytes = unb64u(m[2]);
  if (m[1] === '1') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  return unpackState(JSON.parse(new TextDecoder().decode(bytes)));
}
// le lien direct ne marche que sur une vraie adresse web (GitHub Pages…), pas dans la fenêtre claude.ai
const shareBase = () => (window.top === window && /^https?:$/.test(location.protocol)) ? location.origin + location.pathname : null;
function qrSVG(text) {
  try { const q = qrcode(0, 'L'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 3, scalable: true }); } catch (e) { return ''; }
}
function summary(s) { return `${s.players.length} joueurs, ${s.phase === 'night' ? 'nuit' : 'jour'} ${s.n}, ${s.players.filter(p => p.dead).length} mort(s)`; }
function importGame(s) { closeModal(); mut(() => { st = s; }); toast('Partie reprise : ' + summary(s)); }
async function openTransfer() {
  if (!st.players.length) return openImport();
  const code = await encodeGame(), base = shareBase(), link = base ? base + '#partie=' + code : null;
  const qr = qrSVG(link || code);
  openModal(`<h2>Transférer la partie</h2>
    <div class="xfer">${qr ? `<div class="qr">${qr}</div>` : ''}
    <div class="stack"><p style="margin:0">${link ? "Scannez ce QR code avec l'appareil photo de l'autre appareil : la partie s'ouvre directement." : "Le QR code contient le code de la partie. Sur l'autre appareil, copiez-le puis collez-le dans « Reprendre une partie »."}</p>
      <p style="margin:0;font-size:15px">Partie : ${esc(summary(st))}. Le code est une photo de l'instant : refaites-en un après chaque changement.</p>
      <textarea class="field code" id="xCode" readonly rows="4">${esc(code)}</textarea>
      <div class="acts" style="margin:0"><button class="btn blue" id="xCopy">Copier le code</button>${link ? '<button class="btn" id="xLink">Copier le lien</button>' : ''}<button class="btn" id="xImp">Reprendre une partie</button><button class="btn" id="xX">Fermer</button></div></div></div>`, s => {
    const copy = async (t, msg) => { try { await navigator.clipboard.writeText(t); toast(msg); } catch (e) { const a = s.querySelector('#xCode'); a.focus(); a.select(); toast('Sélectionné : copiez-le à la main'); } };
    s.querySelector('#xCopy').onclick = () => copy(code, 'Code copié');
    const l = s.querySelector('#xLink'); if (l) l.onclick = () => copy(link, 'Lien copié');
    s.querySelector('#xImp').onclick = openImport;
    s.querySelector('#xX').onclick = closeModal;
  });
}
function openImport() {
  openModal(`<h2>Reprendre une partie</h2><p>Collez le code (il commence par « G1. ») ou le lien reçu depuis l'autre appareil.</p>
    <textarea class="field code" id="iCode" rows="5" placeholder="G1.…" autocomplete="off"></textarea><p class="warn" id="iErr" hidden></p>
    ${st.players.length ? '<p style="font-size:15px">La partie en cours sera remplacée. Le bouton Annuler permet de revenir en arrière.</p>' : ''}
    <div class="acts"><button class="btn wine" id="iGo">Reprendre</button><button class="btn" id="iX">Fermer</button></div>`, s => {
    s.querySelector('#iGo').onclick = async () => {
      try { importGame(await decodeGame(s.querySelector('#iCode').value)); }
      catch (e) { const er = s.querySelector('#iErr'); er.hidden = false; er.textContent = 'Code illisible : vérifiez qu\'il a été copié en entier.'; }
    };
    s.querySelector('#iX').onclick = closeModal;
  });
}
async function checkHashImport() {
  if (!location.hash.startsWith('#partie=')) return;
  const h = location.hash; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
  try {
    const s = await decodeGame(h);
    openModal(`<h2>Partie reçue</h2><p>${esc(summary(s))}.</p>${st.players.length ? '<p>La partie en cours sur cet appareil sera remplacée (Annuler permet de revenir).</p>' : ''}
      <div class="acts"><button class="btn wine" id="hGo">Reprendre cette partie</button><button class="btn" id="hX">Ignorer</button></div>`, m => {
      m.querySelector('#hGo').onclick = () => importGame(s);
      m.querySelector('#hX').onclick = closeModal;
    });
  } catch (e) { toast('Lien de partie illisible'); }
}

// ---------- réglages ----------
function openSettings() {
  openModal(`<h2>Réglages</h2>
    <h3>Taille maximale des jetons : <span id="szV">${st.size}</span> px</h3><p style="margin:0;font-size:15px">Réduite automatiquement si l'écran est petit ou les joueurs nombreux (actuellement ${TOK} px).</p><input type="range" id="sz" min="70" max="160" step="2" value="${st.size}">
    <h3>Changer d'appareil</h3><div class="acts" style="margin-top:0"><button class="btn blue" id="xfer">Transférer la partie (code / QR)</button><button class="btn" id="imp">Reprendre une partie</button></div>
    <h3>Table</h3>
    <div class="acts" style="margin-top:0"><button class="btn" id="circ">Replacer les joueurs en cercle</button><button class="btn" id="fs">Plein écran</button>
    <button class="btn" id="clrRem">Retirer tous les jetons d'état</button><button class="btn wine" id="wipe">Effacer la partie</button></div>
    <p style="font-size:15px;margin-top:16px">La partie est enregistrée automatiquement sur cette tablette.</p>
    <div class="acts"><button class="btn" id="stX">Fermer</button></div>`, s => {
    const sz = s.querySelector('#sz');
    sz.oninput = () => { s.querySelector('#szV').textContent = sz.value; document.documentElement.style.setProperty('--tok', fitTok(st.players.length, +sz.value) + 'px'); };
    sz.onchange = () => mut(() => { st.size = +sz.value; });
    s.querySelector('#xfer').onclick = openTransfer;
    s.querySelector('#imp').onclick = openImport;
    s.querySelector('#circ').onclick = () => { closeModal(); const pos = seatPositions(st.players.length); mut(() => st.players.forEach((p, i) => Object.assign(p, pos[i]))); };
    s.querySelector('#fs').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch (e) { toast('Plein écran indisponible ici'); } };
    s.querySelector('#clrRem').onclick = () => { closeModal(); mut(() => { st.rem = []; }); };
    s.querySelector('#wipe').onclick = () => { closeModal(); mut(() => { const k = st.size; st = blank(); st.size = k; }); };
    s.querySelector('#stX').onclick = closeModal;
  });
}

// ---------- barre d'outils ----------
$('undoBtn').innerHTML = ICON.undo;
$('showBtn').innerHTML = ICON.eye + '<span>Montrer</span>';
$('spyBtn').innerHTML = ICON.spy + '<span>Espion</span>';
$('newBtn').innerHTML = ICON.plus;
$('setBtn').innerHTML = ICON.gear;
$('drawerBtn').innerHTML = ICON.bag + '<span>Jetons</span>';
$('sideClose').innerHTML = ICON.close; $('drawerClose').innerHTML = ICON.close;
$('undoBtn').onclick = () => { if (!undo.length) return; st = JSON.parse(undo.pop()); save(); renderAll(); toast('Annulé'); };
$('showBtn').onclick = openShowMenu;
$('spyBtn').onclick = enterSpy;
$('newBtn').onclick = openSetup; $('startBtn').onclick = openSetup;
$('setBtn').onclick = openSettings;
$('drawerBtn').onclick = () => $('drawer').classList.contains('open') ? closeDrawer() : openDrawer();
$('drawerClose').onclick = closeDrawer;
$('phase').onclick = () => { const s = $('side'); if (s.classList.toggle('open')) { closeDrawer(); renderSide(); } };
$('sideClose').onclick = () => $('side').classList.remove('open');
addEventListener('resize', renderBoard);
addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
addEventListener('dragstart', e => e.preventDefault());

// ---------- démarrage ----------
const hot = window.claude && window.claude.hot;
function start(d) {
  st = (d && d.v === 1) ? Object.assign(blank(), d) : (load() || blank());
  renderAll();
  if (hot && hot.snapshot) hot.snapshot(() => st);
  checkHashImport();
}
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
