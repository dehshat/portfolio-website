import { Character } from './character.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const { flagship, gridProjects } = window.PORTFOLIO_DATA;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 860px)');
const HERO_ACCENT = '#4f7dff';

/* ---------------------------------------------------------------- */
/* Intro line types itself out                                       */
/* ---------------------------------------------------------------- */

function typeIntro() {
  const h1 = $('#intro');
  if (reduced) return;
  const text = h1.textContent;
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');
  // words stay whole so lines never re-wrap while typing
  const chars = [];
  text.split(' ').forEach((word, i, all) => {
    const w = document.createElement('span');
    w.style.whiteSpace = 'nowrap';
    for (const c of word) {
      const s = document.createElement('span');
      s.className = 'ch';
      s.textContent = c;
      w.append(s);
      chars.push(s);
    }
    visual.append(w, i < all.length - 1 ? ' ' : '');
  });
  const sr = document.createElement('span');
  sr.className = 'sr';
  sr.textContent = text;
  h1.replaceChildren(sr, visual);
  const hero = $('.hero');
  hero.classList.add('typing');
  // schedule by elapsed time so a busy device catches up instead of stalling
  let at = 450;
  const due = chars.map((c) => {
    const t = at;
    at += c.textContent === '.' ? 300 : c.textContent === ',' ? 150 : 24;
    return t;
  });
  const t0 = performance.now();
  let i = 0;
  const tick = () => {
    const t = performance.now() - t0;
    while (i < chars.length && due[i] <= t) chars[i++].classList.add('on');
    if (i < chars.length) setTimeout(tick, 16);
    else hero.classList.remove('typing');
  };
  tick();
}

/* ---------------------------------------------------------------- */
/* Work                                                              */
/* ---------------------------------------------------------------- */

let character = null;
let active = 0;
let detail = 'stack';
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const visual = new window.ProjectVisualizer($('#project-canvas'), flagship[0].id);

$('#work-list').innerHTML = flagship.map((p, i) => `
  <button class="work-item" type="button" role="tab" id="project-${i}" aria-controls="work-panel" data-i="${i}">
    <span>${esc(p.name)}</span><small>${esc(p.tagline)}</small>
  </button>`).join('');

function renderDetail() {
  const p = flagship[active];
  $$('[data-detail]').forEach((b) => {
    const on = b.dataset.detail === detail;
    b.setAttribute('aria-selected', on);
    b.tabIndex = on ? 0 : -1;
  });
  const body = $('#detail-body');
  body.setAttribute('aria-labelledby', `tab-${detail}`);
  if (detail === 'stack') {
    body.innerHTML = `<ul class="rows">${p.stack.map((s) => `<li><span>${esc(s.name)}</span><span>${esc(s.role)}</span></li>`).join('')}</ul>`;
  } else if (detail === 'architecture') {
    body.innerHTML = `<div class="steps">${p.architecture.map((a) => `<div><h3>${esc(a.step.replace(/^\d+\.\s*/, ''))}</h3><p>${esc(a.detail)}</p></div>`).join('')}</div>`;
  } else {
    body.innerHTML = `<pre tabindex="0"><code>${esc(p.codeSnippet)}</code></pre>`;
  }
}

function selectProject(i) {
  active = i;
  const p = flagship[i];
  $$('.work-item').forEach((b, k) => {
    b.setAttribute('aria-selected', k === i);
    b.tabIndex = k === i ? 0 : -1;
  });
  $('#work-panel').setAttribute('aria-labelledby', `project-${i}`);
  $('#work-summary').textContent = p.summary;
  $('#work-metrics').innerHTML = p.metrics.map((m) => `<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}</dd></div>`).join('');
  $('#work-pulse').textContent = p.demoControls.actionLabel;
  $('#work-repo').href = p.repoUrl;
  visual.setProject(p.id);
  renderDetail();
}

$$('.work-item').forEach((b) => b.addEventListener('click', () => selectProject(+b.dataset.i)));
$$('[data-detail]').forEach((b) => b.addEventListener('click', () => { detail = b.dataset.detail; renderDetail(); }));
$('#work-pulse').addEventListener('click', () => {
  visual.triggerPulse();
  $('#live').textContent = flagship[active].demoControls.statusText;
});

// arrow keys move through either tab list
$$('[role="tablist"]').forEach((list) => list.addEventListener('keydown', (e) => {
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  const tabs = $$('[role="tab"]', list);
  const to = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
  e.preventDefault();
  to.click();
  to.focus();
}));

/* ---------------------------------------------------------------- */
/* Archive                                                           */
/* ---------------------------------------------------------------- */

const categories = ['All', ...new Set(gridProjects.map((p) => p.category))];
$('#filters').innerHTML = categories.map((c) => `<button type="button" data-filter="${c}">${c}</button>`).join('');

function renderArchive(filter) {
  $$('#filters button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.filter === filter));
  $('#archive-list').innerHTML = gridProjects
    .filter((p) => filter === 'All' || p.category === filter)
    .map((p) => {
      // only projects with their own write-up link back up to it
      const i = flagship.findIndex((f) => f.id === p.id);
      const inner = `<h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><span>${p.stack.map(esc).join(', ')}</span>`;
      return `<li>${i < 0 ? `<div class="archive-row">${inner}</div>` : `<a class="archive-row" href="#work" data-project="${i}">${inner}</a>`}</li>`;
    }).join('');
}
$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) renderArchive(b.dataset.filter);
});
$('#archive-list').addEventListener('click', (e) => {
  const a = e.target.closest('[data-project]');
  if (a) selectProject(+a.dataset.project);
});

/* ---------------------------------------------------------------- */
/* Menu, copy to clipboard                                           */
/* ---------------------------------------------------------------- */

const nav = $('.nav');
const menuButton = $('#menu-button');
const setMenu = (open) => {
  nav.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', open);
  menuButton.textContent = open ? 'Close' : 'Menu';
};
menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
$('#menu').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

$$('[data-copy]').forEach((b) => {
  const label = $('[data-copy-label]', b);
  const original = label.textContent;
  let timer;
  b.addEventListener('click', async () => {
    let text = 'Copied';
    try { await navigator.clipboard.writeText(b.dataset.copy); } catch { text = b.dataset.copy; }
    label.textContent = text;
    $('#live').textContent = text === 'Copied' ? 'Email address copied' : text;
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = original; }, 2000);
  });
});

/* ---------------------------------------------------------------- */
/* Character: position, attention, mood                              */
/* ---------------------------------------------------------------- */

const stage = $('#stage');
const contact = $('#contact');
let place = '';

function layoutFor(where) {
  if (narrow.matches) return { x: 0.5, y: where === 'hero' ? 0.355 : 0.34, height: 4.9 };
  return where === 'hero' ? { x: 0.71, y: 0.475, height: 3.35 } : { x: 0.28, y: 0.475, height: 3.35 };
}

function onScroll() {
  const vh = innerHeight;
  nav.classList.toggle('scrolled', scrollY > 40);
  const work = $('#work-stage').getBoundingClientRect();
  if (!reduced) $('#work-stage').style.setProperty('--grow', (0.92 + 0.08 * Math.min(1, Math.max(0, (vh - work.top) / (vh * 0.7)))).toFixed(4));

  const leaving = Math.min(1, Math.max(0, (scrollY / vh - 0.15) / 0.6));
  const arriving = Math.min(1, Math.max(0, (vh - contact.getBoundingClientRect().top) / vh - 0.35) / 0.5);
  const where = arriving > 0 ? 'contact' : 'hero';
  const opacity = where === 'contact' ? arriving : 1 - leaving;
  stage.style.setProperty('--stage-opacity', opacity.toFixed(3));
  if (!character) return;
  if (where !== place) {
    place = where;
    character.setLayout(layoutFor(where));
    character.setSmile(where === 'contact' ? 0.8 : 0);
  }
  const visible = opacity > 0.01 && !document.hidden;
  if (visible) character.start(); else character.stop();
}

const look = (x, y) => character?.lookAt(x, y);
addEventListener('pointermove', (e) => look(e.clientX, e.clientY), { passive: true });
addEventListener('pointerdown', (e) => look(e.clientX, e.clientY), { passive: true });
document.addEventListener('focusin', (e) => {
  if (!e.target.matches(':focus-visible')) return;
  const r = e.target.getBoundingClientRect();
  look(r.left + r.width / 2, r.top + r.height / 2);
});

$$('[data-mood]').forEach((el) => {
  const on = () => {
    if (!character) return;
    if (el.dataset.mood === 'smile') character.setSmile(1);
    character.setBrow(el.dataset.mood === 'brow' ? 0.9 : 0.35);
  };
  const off = () => { character?.setBrow(0); character?.setSmile(place === 'contact' ? 0.8 : 0); };
  el.addEventListener('pointerenter', on);
  el.addEventListener('focus', on);
  el.addEventListener('pointerleave', off);
  el.addEventListener('blur', off);
});

async function boot() {
  try {
    character = await Character.create($('#character'), 'assets/character.bin?v=4');
  } catch (err) {
    console.warn('3D character unavailable, showing the still instead.', err);
    stage.classList.add('fallback');
    return;
  }
  character.onTooSlow = () => {
    character = null;
    stage.classList.add('fallback');
  };
  character.setAccent(HERO_ACCENT);
  onScroll();
  requestAnimationFrame(() => stage.classList.add('ready'));
}

addEventListener('scroll', onScroll, { passive: true });
document.addEventListener('visibilitychange', onScroll);
let width = innerWidth;
addEventListener('resize', () => {
  // mobile browsers resize while the address bar collapses; ignore that
  if (narrow.matches && innerWidth === width) return;
  width = innerWidth;
  if (character) character.setLayout(layoutFor(place || 'hero'));
  onScroll();
});

typeIntro();
selectProject(0);
renderArchive('All');
onScroll();
boot();
