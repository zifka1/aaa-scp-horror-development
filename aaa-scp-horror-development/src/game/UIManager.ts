import type { DocDef, TermDef } from './types';
import type { Settings, Quality } from './config';
import { CHAPTERS, PUZZLES } from './story';
import type { Flags } from './state';

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
const el = (cls: string, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };

export interface TermCtx { flags: Flags; cams: Record<string, string>; onAction: (a: NonNullable<TermDef['actions']>[number]) => void; onCam: (id: string | null) => void; onLogin: () => void; onPage: (id: string) => void; }

/** All DOM UI: main menu, loading, HUD, document/terminal/keypad/puzzle/map modals, pause/settings, death & ending screens. */
export class UIManager {
  root = el('ui-root'); hud = el('hud'); modal: HTMLElement | null = null; modalClose?: () => void; camCanvas?: HTMLCanvasElement;
  private elSector!: HTMLElement; private elTime!: HTMLElement; private elPrompt!: HTMLElement; private elObj!: HTMLElement; private elSub!: HTMLElement; private elToast!: HTMLElement; private elCharge!: HTMLElement; private elBlink!: HTMLElement; private elItems!: HTMLElement; private elDot!: HTMLElement; private elChapter!: HTMLElement; private elStam!: HTMLElement; private elDebug!: HTMLElement;
  private subT = 0; private toastT = 0; private objT = 0; private chT = 0;

  constructor(parent: HTMLElement) {
    parent.appendChild(this.root); this.root.appendChild(this.hud);
    this.hud.innerHTML = `<div class="hud-tl"><div class="rec"><span class="rdot">●</span> ЗАПИСЬ</div><div>НАГРУДНАЯ КАМЕРА 04</div><div id="h-sector">СЕКТОР A</div><div id="h-time">21:47:32</div></div>
      <div class="hud-tr"><div id="h-obj"></div></div><div class="crosshair" id="h-dot"></div><div id="h-prompt" class="prompt"></div><div id="h-sub" class="sub"></div><div id="h-toast" class="toast"></div><div id="h-chapter" class="chapter"></div>
      <div class="hud-bl"><div class="row">ФОНАРЬ <span class="bar"><i id="h-charge"></i></span> <span id="h-items" class="items"></span></div><div class="row small">ВЫНОСЛИВОСТЬ <span class="bar thin"><i id="h-stam"></i></span></div></div>
      <div class="hud-bc"><span class="bar thin eye"><i id="h-blink"></i></span><div class="eye-l">ГЛАЗА</div></div><div id="h-debug" class="dbg"></div>`;
    this.elSector = this.q('h-sector'); this.elTime = this.q('h-time'); this.elPrompt = this.q('h-prompt'); this.elObj = this.q('h-obj'); this.elSub = this.q('h-sub'); this.elToast = this.q('h-toast'); this.elCharge = this.q('h-charge'); this.elBlink = this.q('h-blink'); this.elItems = this.q('h-items'); this.elDot = this.q('h-dot'); this.elChapter = this.q('h-chapter'); this.elStam = this.q('h-stam'); this.elDebug = this.q('h-debug');
    this.hud.style.display = 'none';
  }
  private q(id: string) { return this.hud.querySelector('#' + id) as HTMLElement; }

  /* ---------------- HUD ---------------- */
  showHud(v: boolean) { this.hud.style.display = v ? 'block' : 'none'; }
  setSector(s: string) { if (this.elSector.textContent !== s) this.elSector.textContent = s; }
  setTime(s: string) { this.elTime.textContent = s; }
  setCharge(p: number, on: boolean, batteries: number, items: string[]) { this.elCharge.style.width = Math.max(0, p) + '%'; this.elCharge.style.background = p < 20 ? '#d44' : on ? '#e8e0c0' : '#6b7a6b'; const t = `ЗАПАС БАТ. ×${batteries}` + (items.length ? '  ·  ' + items.join(' · ') : ''); if (this.elItems.textContent !== t) this.elItems.textContent = t; }
  setBlink(p: number, lid: number) { this.elBlink.style.width = p + '%'; this.elBlink.style.background = p < 22 ? '#d99' : '#cfd8cf'; this.elDot.style.opacity = String(1 - lid); }
  setStamina(p: number) { this.elStam.style.width = p * 100 + '%'; }
  setPrompt(t: string | null) { if (!t) { this.elPrompt.style.opacity = '0'; return; } this.elPrompt.innerHTML = `<b>E</b> ${esc(t)}`; this.elPrompt.style.opacity = '1'; }
  debug(t: string) { this.elDebug.textContent = t; }
  toast(t: string, secs = 3.2) { this.elToast.textContent = t; this.elToast.style.opacity = '1'; this.toastT = secs; }
  subtitle(speaker: string, text: string, secs = 5) { this.elSub.innerHTML = (speaker ? `<span class="spk">${esc(speaker)}</span> ` : '') + esc(text); this.elSub.style.opacity = '1'; this.subT = secs; }
  objective(text: string, chapter?: number) { this.elObj.innerHTML = `<span class="ot">ЗАДАЧА</span>${esc(text)}`; this.elObj.classList.add('flash'); this.objT = 6; setTimeout(() => this.elObj.classList.remove('flash'), 1200); if (chapter) { this.elChapter.innerHTML = `<small>ГЛАВА ${chapter}</small>${CHAPTERS[chapter]}`; this.elChapter.style.opacity = '1'; this.chT = 4.5; } }
  setObjective(text: string) { this.elObj.innerHTML = `<span class="ot">ЗАДАЧА</span>${esc(text)}`; }
  tick(dt: number) {
    if (this.subT > 0 && (this.subT -= dt) <= 0) this.elSub.style.opacity = '0'; if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.elToast.style.opacity = '0';
    if (this.chT > 0 && (this.chT -= dt) <= 0) this.elChapter.style.opacity = '0'; void this.objT;
  }

  /* ---------------- screens ---------------- */
  private screen: HTMLElement | null = null;
  private setScreen(e: HTMLElement | null) { this.screen?.remove(); this.screen = e; if (e) this.root.appendChild(e); }
  menu(hasSave: boolean, h: { onNew: () => void; onContinue: () => void; onSettings: () => void; onCredits: () => void }) {
    const s = el('screen menu', `<div class="menu-bg"></div><div class="menu-box"><div class="logo-mark">◬</div><div class="m-sub">ФОНД SCP</div><h1>ПРОТОКОЛ<br>ПРОРЫВА</h1><div class="m-line"></div>
      <button data-a="new">НОВАЯ ИГРА</button><button data-a="cont" ${hasSave ? '' : 'disabled'}>ПРОДОЛЖИТЬ</button><button data-a="set">НАСТРОЙКИ</button><button data-a="cred">АВТОРЫ</button>
      <div class="m-foot">КОМПЛЕКС-19 · ЗАПИСЬ НАГРУДНОЙ КАМЕРЫ · СЕКРЕТНО<br><span>WASD — движение · SHIFT — бег · C — присесть · F — фонарь · R — батарея · ПРОБЕЛ — моргнуть · E — действие · TAB — карта</span></div></div>`);
    s.querySelector('[data-a=new]')!.addEventListener('click', h.onNew); s.querySelector('[data-a=cont]')!.addEventListener('click', h.onContinue); s.querySelector('[data-a=set]')!.addEventListener('click', h.onSettings); s.querySelector('[data-a=cred]')!.addEventListener('click', h.onCredits); this.setScreen(s);
  }
  loading(p: number, label: string) {
    let s = this.screen; if (!s || !s.classList.contains('loading')) { s = el('screen loading', `<div class="ld-t">КОМПЛЕКС-19 · ЗАПУСК</div><div class="ld-bar"><i></i></div><div class="ld-l"></div>`); this.setScreen(s); }
    (s.querySelector('i') as HTMLElement).style.width = p * 100 + '%'; (s.querySelector('.ld-l') as HTMLElement).textContent = label;
  }
  clearScreen() { this.setScreen(null); }
  death(deaths: number, h: { onRetry: () => void; onMenu: () => void }, hasCp: boolean) {
    const s = el('screen death', `<div class="d-rec">■ ЗАПИСЬ — СИГНАЛ ПОТЕРЯН</div><h2>НАГРУДНАЯ КАМЕРА 04 — ПЕРЕДАЧА ПРЕРВАНА</h2><p>Причина: нападение SCP-173.</p><p class="small">Попыток: ${deaths}</p><div class="d-btns"><button data-a="r">${hasCp ? 'ЗАГРУЗИТЬ ПОСЛЕДНЮЮ КОНТРОЛЬНУЮ ТОЧКУ' : 'НАЧАТЬ ЗАНОВО'}</button><button data-a="m">ГЛАВНОЕ МЕНЮ</button></div>`);
    s.querySelector('[data-a=r]')!.addEventListener('click', h.onRetry); s.querySelector('[data-a=m]')!.addEventListener('click', h.onMenu); this.setScreen(s); setTimeout(() => s.classList.add('on'), 30);
  }
  ending(stats: string, onMenu: () => void) {
    const s = el('screen ending', `<h2>ЭВАКУАЦИЯ ЗАВЕРШЕНА</h2><p>Запись камеры 04 восстановлена полевой группой Фонда.</p><p class="small">${stats}</p><p>"Ты моргнул. Оно ждало. Ты первый, кому удалось выбраться."</p><div class="d-btns"><button data-a="m">ГЛАВНОЕ МЕНЮ</button></div>`);
    s.querySelector('[data-a=m]')!.addEventListener('click', onMenu); this.setScreen(s); setTimeout(() => s.classList.add('on'), 30);
  }

  /* ---------------- modals ---------------- */
  get isModal() { return !!this.modal; }
  open(content: HTMLElement, cls: string, onClose?: () => void, replaceCurrent = false) {
    // Settings replaces Pause without invoking Pause's Resume callback.
    // Other modal transitions retain the normal close-callback behavior.
    if (replaceCurrent) {
      this.modal?.remove();
      this.modal = null;
      this.modalClose = undefined;
      this.camCanvas = undefined;
    } else {
      this.closeModal();
    }

    const m = el('modal ' + cls);
    if (cls === 'switch-modal') {
      m.style.position = 'fixed';
      m.style.inset = '0';
      m.style.width = '100vw';
      m.style.height = '100dvh';
      m.style.display = 'grid';
      m.style.placeItems = 'center';
      m.style.boxSizing = 'border-box';
      m.style.padding = '16px';
      m.style.overflow = 'auto';
      m.style.background = 'transparent';
      m.style.pointerEvents = 'auto';
      content.style.boxSizing = 'border-box';
      content.style.display = 'block';
      content.style.width = 'min(620px, calc(100vw - 32px))';
      content.style.minWidth = '0';
      content.style.maxWidth = '620px';
      content.style.maxHeight = 'calc(100dvh - 32px)';
      content.style.overflow = 'auto';
      content.style.margin = '0';
    }
    m.appendChild(content);
    this.root.appendChild(m);
    this.modal = m;
    this.modalClose = onClose;
  }
  closeModal() { if (!this.modal) return; this.modal.remove(); this.modal = null; this.camCanvas = undefined; const c = this.modalClose; this.modalClose = undefined; c?.(); }

  doc(d: DocDef, onClose: () => void) {
    const c = el(`paper ${d.style ?? 'memo'}`, `<div class="p-head">${d.from ? `<span>ОТ: ${esc(d.from)}</span>` : ''}${d.date ? `<span>${esc(d.date)}</span>` : ''}</div><h3>${esc(d.title)}</h3><div class="p-body">${d.body.split('\n').map((l) => (l ? `<p>${esc(l)}</p>` : '<br>')).join('')}</div><div class="p-foot">[E / ESC] закрыть</div>`);
    this.open(c, 'doc', onClose);
  }

  keypad(title: string, hint: string, len: number, onSubmit: (code: string) => boolean, onClose: () => void) {
    let code = ''; const c = el('keypad', `<h3>${esc(title)}</h3><div class="kp-h">${esc(hint)}</div><div class="kp-d"></div><div class="kp-g">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '⏎'].map((k) => `<button data-k="${k}">${k}</button>`).join('')}</div>`);
    const d = c.querySelector('.kp-d') as HTMLElement; const draw = () => { d.textContent = (code + '_'.repeat(len - code.length)).split('').join(' '); }; draw();
    const press = (k: string) => { if (k === '⌫') code = code.slice(0, -1); else if (k === '⏎') { if (code.length === len) { const ok = onSubmit(code); if (ok) { this.closeModal(); return; } c.classList.add('bad'); setTimeout(() => c.classList.remove('bad'), 400); code = ''; } } else if (code.length < len) code += k; draw(); };
    c.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => press((b as HTMLElement).dataset.k!)));
    const key = (e: KeyboardEvent) => { if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('⌫'); else if (e.key === 'Enter') press('⏎'); }; window.addEventListener('keydown', key);
    this.open(c, 'kp', () => { window.removeEventListener('keydown', key); onClose(); });
  }

  switches(key: 'junction' | 'breakers', onApply: (pattern: string) => boolean, onClose: () => void) {
    const P = PUZZLES[key]; const st = P.labels.map(() => 0);
    const c = el('switches', `<h3>${P.title}</h3><div class="kp-h">${P.hint}</div><div class="sw-row">${P.labels.map((l, i) => `<div class="sw"><div class="sw-l">${l}</div><button data-i="${i}" class="sw-b"><i></i></button><div class="sw-s">ВНИЗ</div></div>`).join('')}</div><div class="sw-lamps">${P.labels.map(() => '<b></b>').join('')}</div><button class="apply">ПРИМЕНИТЬ</button><div class="kp-h msg"></div>`);
    const row = c.querySelector('.sw-row') as HTMLElement;
    const columns = `repeat(${P.labels.length}, minmax(0, 1fr))`;
    row.style.display = 'grid';
    row.style.gridTemplateColumns = columns;
    row.style.gap = '12px';
    row.style.width = '100%';
    row.style.boxSizing = 'border-box';
    row.querySelectorAll('.sw').forEach((item) => {
      const switchItem = item as HTMLElement;
      switchItem.style.display = 'flex';
      switchItem.style.flexDirection = 'column';
      switchItem.style.alignItems = 'center';
      switchItem.style.width = '100%';
      switchItem.style.minWidth = '0';
      switchItem.style.boxSizing = 'border-box';
    });
    c.querySelectorAll<HTMLButtonElement>('.sw-b').forEach((button) => {
      button.style.width = '40px';
      button.style.height = '80px';
      button.style.padding = '0';
    });
    const lamps = c.querySelector('.sw-lamps') as HTMLElement;
    lamps.style.display = 'grid';
    lamps.style.gridTemplateColumns = columns;
    lamps.style.gap = '12px';
    lamps.style.width = '100%';
    lamps.style.boxSizing = 'border-box';
    lamps.querySelectorAll('b').forEach((lamp) => { (lamp as HTMLElement).style.margin = '0 auto'; });
    const render = () => c.querySelectorAll('.sw').forEach((s, i) => { s.classList.toggle('up', !!st[i]); (s.querySelector('.sw-s') as HTMLElement).textContent = st[i] ? 'ВВЕРХ' : 'ВНИЗ'; });
    c.querySelectorAll('.sw-b').forEach((b) => b.addEventListener('click', () => { const i = +(b as HTMLElement).dataset.i!; st[i] ^= 1; render(); }));
    c.querySelector('.apply')!.addEventListener('click', () => { const ok = onApply(st.join('')); const lamps = c.querySelectorAll('.sw-lamps b'); const sol = (P as { solution: string }).solution; lamps.forEach((l, i) => l.className = st[i] === +sol[i] ? 'g' : 'r'); (c.querySelector('.msg') as HTMLElement).textContent = ok ? P.ok : 'ПОСЛЕДОВАТЕЛЬНОСТЬ НЕ ПРИНЯТА — индикаторы показывают, какие переключатели установлены верно.'; if (ok) setTimeout(() => this.closeModal(), 1400); });
    this.open(c, 'switch-modal', onClose);
  }

  terminal(t: TermDef, ctx: TermCtx, onClose: () => void) {
    const f = ctx.flags; const logged = () => !t.login || f.has('login:' + t.id); let page = 0; let cam: string | null = null;
    const c = el('terminal', ''); const render = () => {
      if (!logged()) { c.innerHTML = `<div class="t-h">${esc(t.title)}</div><div class="t-b"><p>ТРЕБУЕТСЯ АВТОРИЗАЦИЯ</p><p class="dim">${esc(t.login!.hint)}</p><input class="t-in" placeholder="пароль" autocomplete="off" spellcheck="false" /><button class="t-go">ВОЙТИ</button><p class="t-err"></p></div><div class="t-f">[ESC] отключиться</div>`;
        const inp = c.querySelector('.t-in') as HTMLInputElement; setTimeout(() => inp.focus(), 30); const go = () => { if (inp.value.trim().toUpperCase() === t.login!.password) { f.set('login:' + t.id); ctx.onLogin(); render(); } else { (c.querySelector('.t-err') as HTMLElement).textContent = 'ДОСТУП ЗАПРЕЩЁН'; inp.value = ''; } };
        c.querySelector('.t-go')!.addEventListener('click', go); inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); if (e.key === 'Escape') this.closeModal(); }); return; }
      const pages = t.pages; const p = pages[page];
      const tabs = pages.map((pg, i) => `<button class="t-tab ${i === page && !cam ? 'on' : ''}" data-p="${i}">${esc(pg.title)}</button>`).join('') + (t.cams ? t.cams.map((cid) => `<button class="t-tab cam ${cam === cid ? 'on' : ''}" data-c="${cid}">${esc(ctx.cams[cid])}</button>`).join('') : '');
      const acts = (t.actions ?? []).map((a, i) => { const ok = !a.requires || f.hasAll(a.requires); const done = f.has(a.flag); return `<button class="t-act" data-a="${i}" ${done || !ok ? 'disabled' : ''}>${done ? '✔ ' : ''}${esc(a.label)}${!ok && !done ? ' (недоступно)' : ''}</button>`; }).join('');
      c.innerHTML = `<div class="t-h">${esc(t.title)}<span>● В СЕТИ</span></div><div class="t-tabs">${tabs}</div><div class="t-b">${cam ? `<div class="cam-wrap"><canvas width="480" height="270"></canvas><div class="cam-l">${esc(ctx.cams[cam])} · ЭФИР</div></div><p class="dim">Наблюдение через камеру засчитывается, но вы видите только то, что попадает в объектив. Что происходит вокруг вас, остаётся неизвестным.</p>` : `<pre>${esc(p.body)}</pre>`}${acts}</div><div class="t-f">[ESC] отключиться — комната никуда не исчезла. Возможно, в ней что-то движется.</div>`;
      c.querySelectorAll('.t-tab').forEach((b) => b.addEventListener('click', () => { const e = b as HTMLElement; if (e.dataset.c) { cam = e.dataset.c; ctx.onCam(cam); } else { cam = null; page = +e.dataset.p!; ctx.onCam(null); ctx.onPage(pages[page].id); } render(); }));
      c.querySelectorAll('.t-act').forEach((b) => b.addEventListener('click', () => { const a = t.actions![+(b as HTMLElement).dataset.a!]; ctx.onAction(a); render(); }));
      this.camCanvas = c.querySelector('canvas') as HTMLCanvasElement | undefined;
    };
    render(); this.open(c, 'term', () => { ctx.onCam(null); onClose(); });
  }

  map(rooms: { x0: number; z0: number; x1: number; z1: number; name: string; id: string; sector: string }[], visited: Set<string>, px: number, pz: number, hasMap: boolean, onClose: () => void) {
    const c = el('mapbox', `<h3>КАРТА КОМПЛЕКСА — ОБЪЕКТ 19</h3><canvas width="900" height="620"></canvas><div class="p-foot">${hasMap ? 'Посещённые помещения отмечены белым. [TAB / ESC] закрыть' : 'У вас нет карты комплекса. По памяти отмечены только помещения, в которых вы уже побывали. [TAB / ESC] закрыть'}</div>`);
    const cv = c.querySelector('canvas') as HTMLCanvasElement; const g = cv.getContext('2d')!; g.fillStyle = '#070b0b'; g.fillRect(0, 0, 900, 620);
    const s = Math.min(880 / 245, 600 / 195); const X = (x: number) => 10 + x * s, Z = (z: number) => 10 + z * s; const col: Record<string, string> = { A: '#7fd', AB: '#9a9', B: '#8bf', C: '#f98', D: '#fc6', E: '#9f9' };
    for (const r of rooms) { const seen = visited.has(r.id); if (!seen && !hasMap) continue; g.strokeStyle = seen ? '#e8f0e8' : col[r.sector] + '66'; g.fillStyle = seen ? 'rgba(160,200,170,0.12)' : 'rgba(80,100,100,0.05)'; g.lineWidth = seen ? 1.5 : 1; g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * s, (r.z1 - r.z0) * s); g.strokeRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * s, (r.z1 - r.z0) * s); if ((r.x1 - r.x0) * s > 60 && (r.z1 - r.z0) * s > 16) { g.fillStyle = seen ? '#cde' : '#6a7'; g.font = '9px monospace'; g.fillText(r.name.slice(0, 22), X(r.x0) + 3, Z(r.z0) + 11); } }
    g.fillStyle = '#f33'; g.beginPath(); g.arc(X(px), Z(pz), 5, 0, 6.3); g.fill(); g.fillStyle = '#f66'; g.font = '11px monospace'; g.fillText('ВЫ', X(px) + 8, Z(pz) + 4);
    this.open(c, 'map', onClose);
  }

  pause(h: { onResume: () => void; onSettings: () => void; onMenu: () => void }, stats: string) {
    const c = el('pausebox', `<h3>ПАУЗА</h3><p class="small">${stats}</p><button data-a="r">ВОЗОБНОВИТЬ</button><button data-a="s">НАСТРОЙКИ</button><button data-a="m">ВЫЙТИ В МЕНЮ</button>`);
    c.querySelector('[data-a=r]')!.addEventListener('click', () => { this.closeModal(); }); c.querySelector('[data-a=s]')!.addEventListener('click', h.onSettings); c.querySelector('[data-a=m]')!.addEventListener('click', h.onMenu);
    this.open(c, 'pause', h.onResume);
  }

  settings(s: Settings, onChange: (s: Settings) => void, onClose: () => void, ingame: boolean) {
    const c = el('settings', `<h3>НАСТРОЙКИ</h3>
      <label>Качество графики <select id="s-q">${(['LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as Quality[]).map((q) => `<option value="${q}" ${q === s.quality ? 'selected' : ''}>${({ LOW: 'НИЗКОЕ', MEDIUM: 'СРЕДНЕЕ', HIGH: 'ВЫСОКОЕ', ULTRA: 'УЛЬТРА' } as Record<Quality, string>)[q]}</option>`).join('')}</select></label>
      <div class="small">${ingame ? 'Тени, освещение, постобработка и дальность прорисовки применятся после загрузки контрольной точки; текстуры — при следующем запуске.' : 'НИЗКОЕ — 256 px · СРЕДНЕЕ — 512 px · ВЫСОКОЕ — 1024 px + SSAO · УЛЬТРА — материалы 2048 px. Динамические тени отключены, чтобы двери и стёкла не мерцали.'}</div>
      <label>Чувствительность мыши <input id="s-sens" type="range" min="0.2" max="3" step="0.05" value="${s.sensitivity}"></label>
      <label>Общая громкость <input id="s-vol" type="range" min="0" max="1" step="0.05" value="${s.volume}"></label>
      <label>Угол обзора <input id="s-fov" type="range" min="65" max="105" step="1" value="${s.fov}"></label>
      <label>Покачивание камеры <input id="s-bob" type="range" min="0" max="2" step="0.1" value="${s.bob}"></label>
      <label>Эффекты нагрудной камеры <input id="s-fx" type="range" min="0" max="1.5" step="0.05" value="${s.bodycamFx}"></label>
      <label>Инвертировать ось Y <input id="s-inv" type="checkbox" ${s.invertY ? 'checked' : ''}></label><button data-a="c">ГОТОВО</button>`);
    const upd = () => { onChange({ quality: (c.querySelector('#s-q') as HTMLSelectElement).value as Quality, sensitivity: +(c.querySelector('#s-sens') as HTMLInputElement).value, volume: +(c.querySelector('#s-vol') as HTMLInputElement).value, fov: +(c.querySelector('#s-fov') as HTMLInputElement).value, bob: +(c.querySelector('#s-bob') as HTMLInputElement).value, bodycamFx: +(c.querySelector('#s-fx') as HTMLInputElement).value, invertY: (c.querySelector('#s-inv') as HTMLInputElement).checked }); };
    c.querySelectorAll('input,select').forEach((i) => i.addEventListener('input', upd)); c.querySelector('[data-a=c]')!.addEventListener('click', () => this.closeModal()); this.open(c, 'set', onClose, ingame);
  }
  credits(onClose: () => void) {
    const c = el('credits', `<h3>АВТОРЫ</h3><p>SCP: ПРОТОКОЛ ПРОРЫВА — фанатская игра в жанре хоррора на выживание, созданная на TypeScript, Three.js и Web Audio.</p><p>SCP-173 — «Скульптура» — оригинальная концепция Moto42 из вики Фонда SCP (CC BY-SA 3.0). Модель, текстуры, звуки и ИИ в этой игре создаются процедурно.</p><p>Все поверхности создаются при загрузке (PBR: цвет, нормали, AO и шероховатость); все звуки генерируются в реальном времени.</p><button data-a="c">НАЗАД</button>`);
    c.querySelector('button')!.addEventListener('click', () => this.closeModal()); this.open(c, 'cred', onClose);
  }
}
