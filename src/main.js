import * as THREE from 'three';
import './tokens.css';
import './style.css';
import { createStage } from './core/stage.js';
import { Timeline } from './core/timeline.js';
import { makeCtx } from './core/ctx.js';
import { cache } from './core/sculpt.js';
import { PRINCIPLES } from './principles.js';
import { TRICKS, GROUPS } from './tricks/index.js';

const $ = (s) => document.querySelector(s);
const stage = createStage($('#view'));
const S = { trick: null, tl: null, root: null, ctx: null, t: 0, playing: false, speed: 1, xray: false, xk: 0, step: -1, loading: true };

const ICON = {
  play: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  replay: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/></svg>',
};

// ---------- 魔术装载 ----------
function unload() {
  if (!S.root) return;
  S.ctx._dispose();
  stage.scene.remove(S.root);
  S.root.traverse((o) => {
    if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
    [o.material].flat().forEach((m) => m?.dispose());
    if (o.isSkinnedMesh) o.skeleton.dispose();
    o.dispose?.();
  });
  S.root = null;
}

let loadId = 0;
async function load(trick) {
  const id = ++loadId;
  S.loading = true;
  $('#loading').classList.add('on');
  document.querySelectorAll('.trick').forEach((el) => el.classList.toggle('on', el.dataset.id === trick.id));
  document.querySelector('.trick.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  // 让加载提示先画出来，再开始雕刻
  await new Promise((r) => setTimeout(r, 40));
  if (id !== loadId) return;
  unload();
  stage.setDim(1);
  stage.setSet({ set: trick.set, table: trick.table, back: trick.back !== false, light: trick.light });
  S.trick = trick;
  S.root = new THREE.Group();
  S.tl = new Timeline();
  S.ctx = makeCtx({ root: S.root, tl: S.tl, stage, labelHost: $('#labels') });
  trick.build(S.ctx);
  S.tl.end();
  S.root.traverse((o) => {
    if (o.isMesh && !o.userData.noShadow) o.castShadow = o.receiveShadow = true;
  });
  stage.scene.add(S.root);
  S.ctx._setX(S.xray);
  S.ctx._setK(S.xk);
  S.tl.apply(0);
  S.ctx._frame(0, 0);
  await stage.warm();
  if (id !== loadId) return;
  measure();
  stage.flyTo(S.xray && trick.reveal ? trick.reveal : trick.camera);

  S.t = 0;
  S.step = -1;
  S.playing = true;
  buildTrack();
  buildDossier();
  $('#keys').innerHTML = trick.keys.map((k) => `<span>${k}</span>`).join('');
  $('#backCam').hidden = !trick.backstage;
  history.replaceState(null, '', '#' + trick.id);
  S.loading = false;
  $('#loading').classList.remove('on');
}
const loadById = (id) => load(TRICKS.find((t) => t.id === id) ?? TRICKS[0]);

// ---------- 界面 ----------
$('#tricks').innerHTML = GROUPS.map((g) => `<div class="tgroup"><h3>${g.name}</h3>${TRICKS.filter((t) => t.group === g.id).map(
  (t) => `<button class="trick" type="button" data-id="${t.id}">
    <img src="./thumbs/${t.id}.jpg" alt="" width="56" height="56" />
    <span class="trick-txt"><strong>${t.name}</strong><span class="trick-blurb">${t.blurb}</span></span>
  </button>`).join('')}</div>`).join('');
$('#tricks').addEventListener('click', (e) => {
  const el = e.target.closest('.trick');
  if (el) loadById(el.dataset.id);
});

function buildTrack() {
  const { steps, duration } = S.tl;
  $('#track').innerHTML = steps
    .map((s, i) => `<div class="tseg" style="flex:${(s.t1 - s.t0) / duration}" title="${i + 1}. ${s.title}"><i></i></div>`)
    .join('');
}

function buildDossier() {
  const d = S.trick.dossier;
  $('#dossier').innerHTML = `
    <header><h2>${S.trick.name}</h2><button class="modal-x" type="button" aria-label="关闭">✕</button></header>
    <section><h3>用到的原理</h3>${d.principles.map((p) => `<button class="pchip" type="button" data-p="${p}">${PRINCIPLES[p].name}</button>`).join('')}</section>
    <section><h3>为什么骗得过你</h3><p>${d.why}</p></section>
    <section><h3>来历</h3><p>${d.origin}</p></section>
    <section><h3>怎样看穿它</h3><p>${d.spot}</p></section>`;
}
function showDossier(on) {
  $('#dossier').hidden = !on;
  $('#dossierBtn').setAttribute('aria-expanded', on);
  $('#dossierBtn').classList.toggle('active', on);
  measure();
}
$('#dossierBtn').onclick = () => showDossier($('#dossier').hidden);
$('#dossier').addEventListener('click', (e) => {
  if (e.target.closest('.modal-x')) showDossier(false);
  const p = e.target.closest('.pchip');
  if (p) showAtlas(true, p.dataset.p);
});

$('#atlasBody').innerHTML = Object.entries(PRINCIPLES).map(([id, p]) => `
  <article id="p-${id}"><h3>${p.name}</h3><p>${p.text}</p>
  <div>${TRICKS.filter((t) => t.dossier.principles.includes(id)).map((t) => `<button class="chip" type="button" data-id="${t.id}">${t.name}</button>`).join('')}</div></article>`).join('');
let atlasFrom = null;
function showAtlas(on, focus) {
  if (on) atlasFrom = document.activeElement;
  $('#atlas').hidden = !on;
  document.querySelectorAll('#atlasBody article').forEach((a) => a.classList.toggle('hit', a.id === 'p-' + focus));
  if (on) { (focus ? $('#p-' + focus) : $('#atlasBody')).scrollIntoView({ block: 'nearest' }); $('#atlasX').focus(); } else atlasFrom?.focus();
}
$('#atlasBtn').onclick = () => showAtlas(true);
$('#atlasX').onclick = () => showAtlas(false);
$('#atlas').addEventListener('click', (e) => {
  if (e.target.id === 'atlas') showAtlas(false);
  const c = e.target.closest('.chip');
  if (c) { showAtlas(false); loadById(c.dataset.id); }
});

/** 量出顶栏和解说卡占了多少，交给镜头去让位 */
function measure() {
  const c = $('.caption'), v = $('#view');
  stage.setInsets(56, c.offsetHeight ? v.clientHeight - c.offsetTop + 8 : 8, $('#dossier').hidden || v.clientWidth < 900 ? 0 : 300);
}
new ResizeObserver(measure).observe($('.caption'));
window.addEventListener('resize', measure);

function setXray(on, fly = true) {
  const changed = on !== S.xray;
  S.xray = on;
  S.ctx?._setX(on);
  $('#modeShow').classList.toggle('on', !on);
  $('#modeReveal').classList.toggle('on', on);
  $('#modeShow').setAttribute('aria-selected', !on);
  $('#modeReveal').setAttribute('aria-selected', on);
  $('#secretBox').hidden = !on;
  $('#hint').hidden = on;
  measure();
  // 有些机关从观众席看不清，切换时自动换机位；用户自己转过镜头就不打扰
  if (changed && fly && S.trick && (S.trick.reveal || !stage.touched)) stage.flyTo((on && S.trick.reveal) || S.trick.camera);
}

function seek(t) {
  S.t = Math.max(0, Math.min(S.tl.duration, t));
}
function gotoStep(i) {
  const n = S.tl.steps.length;
  seek(S.tl.steps[Math.max(0, Math.min(n - 1, i))].t0);
}
function togglePlay() {
  if (S.t >= S.tl.duration) seek(0);
  S.playing = !S.playing;
}

$('#modeShow').onclick = () => setXray(false);
$('#modeReveal').onclick = () => setXray(true);
$('#resetCam').onclick = () => stage.flyTo(S.trick.camera);
$('#backCam').onclick = () => stage.flyTo(S.trick.backstage);
$('#play').onclick = togglePlay;
$('#prev').onclick = () => {
  const s = S.tl.steps[S.step];
  // 一步刚开始时再按“上一步”才真正回到前一步，否则先回到本步开头
  gotoStep(S.t - s.t0 < 0.6 ? S.step - 1 : S.step);
};
$('#next').onclick = () => (S.step < S.tl.steps.length - 1 ? gotoStep(S.step + 1) : seek(S.tl.duration));
$('#speed').onclick = () => {
  S.speed = S.speed === 1 ? 0.5 : S.speed === 0.5 ? 0.25 : 1;
  $('#speed').textContent = S.speed + '×';
};

const track = $('#track');
const scrub = (e) => {
  const r = track.getBoundingClientRect();
  seek(((e.clientX - r.left) / r.width) * S.tl.duration);
};
track.addEventListener('pointerdown', (e) => {
  track.setPointerCapture(e.pointerId);
  S.playing = false;
  scrub(e);
});
track.addEventListener('pointermove', (e) => track.hasPointerCapture(e.pointerId) && scrub(e));

window.addEventListener('keydown', (e) => {
  if (!$('#atlas').hidden) { if (e.code === 'Escape') showAtlas(false); return; }
  if (e.target.closest('input, textarea') || S.loading) return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) togglePlay(); }
  else if (e.code === 'ArrowLeft') $('#prev').click();
  else if (e.code === 'ArrowRight') $('#next').click();
  else if (e.code === 'KeyX') setXray(!S.xray);
  else if (e.code === 'Escape') showDossier(false);
});
// 按钮获得焦点时，空格由上面统一处理，避免触发两次
window.addEventListener('keyup', (e) => { if (e.code === 'Space' && $('#atlas').hidden) e.preventDefault(); });

// 主题（只影响界面；剧场永远是暗的）
const root = document.documentElement;
function setTheme(dark) {
  root.dataset.theme = dark ? 'dark' : 'light';
  $('#theme').textContent = dark ? '浅色' : '深色';
}
$('#theme').onclick = () => setTheme(root.dataset.theme !== 'dark');
setTheme(matchMedia('(prefers-color-scheme: dark)').matches);

// ---------- 主循环 ----------
let playIcon = '';
function syncUI() {
  const { tl } = S;
  const i = tl.stepAt(S.t);
  if (i !== S.step) {
    S.step = i;
    const s = tl.steps[i];
    $('#stepIdx').textContent = `${i + 1} / ${tl.steps.length}`;
    $('#stepTitle').textContent = s.title;
    $('#see').textContent = s.see;
    $('#secret').textContent = s.secret;
  }
  track.querySelectorAll('.tseg i').forEach((el, k) => {
    const s = tl.steps[k];
    el.style.width = Math.max(0, Math.min(1, (S.t - s.t0) / (s.t1 - s.t0))) * 100 + '%';
  });
  const icon = S.playing ? 'pause' : S.t >= tl.duration ? 'replay' : 'play';
  if (icon !== playIcon) $('#play').innerHTML = ICON[(playIcon = icon)];
}

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (S.loading || !S.tl) return;
  if (S.playing) {
    S.t += dt * S.speed;
    if (S.t >= S.tl.duration) {
      S.t = S.tl.duration;
      S.playing = false;
    }
  }
  const goal = S.xray ? 1 : 0;
  if (S.xk !== goal) {
    S.xk = goal > S.xk ? Math.min(1, S.xk + dt / 0.45) : Math.max(0, S.xk - dt / 0.45);
    S.ctx._setK(S.xk);
    stage.mood(S.xk);
  }
  S.tl.apply(S.t);
  S.ctx._frame(S.t, dt);
  syncUI();
  stage.render(dt);
  const v = $('#view');
  S.ctx._labels(v.clientWidth, v.clientHeight, $('.caption').offsetTop);
}

setXray(false);
loadById(location.hash.slice(1));
window.addEventListener('hashchange', () => { if (location.hash.slice(1) !== S.trick?.id) loadById(location.hash.slice(1)); });
frame();

// 调试用：在控制台里可以直接拖时间、切模式
window.__magic = {
  /** 立刻完成镜头飞行和透视过渡，截图用 */
  settle() { S.xk = S.xray ? 1 : 0; S.ctx._setK(S.xk); stage.mood(S.xk); stage.settle(); },
  cache, S, seek, setXray, load: loadById, TRICKS, stage, setCam: (c) => stage.flyTo({ pos: c.slice(0, 3), target: c.slice(3) }, 0) };
