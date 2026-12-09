import { normalize, shardKey, parseWordList, prefixSuggestions, corrections, baseForms, respell } from './lexicon.js';
import { findRhymes, syllableCount, wordQuestions, inspiration, THEMES, rng } from './creative.js';
import { studentFilter, makePinRecord, checkPin, PIN_RULE } from './student.js';

const $ = (id) => document.getElementById(id);
const view = $('view'), root = document.documentElement;
let lex = null; const shards = new Map(); const cache = {};

/* ---------- settings and collection: kept on this device only ---------- */
const store = {
  get(k, d) { try { return localStorage.getItem('wh.' + k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('wh.' + k, v); } catch { /* private browsing: lasts for this visit */ } },
};
const THEME_ORDER = ['auto', 'light', 'dark'];
function applySettings() {
  const t = store.get('theme', 'auto');
  if (t === 'auto') delete root.dataset.theme; else root.dataset.theme = t;
  root.style.setProperty('--size', store.get('size', '20') + 'px');
  root.classList.toggle('wide', store.get('wide', '0') === '1');
  document.querySelectorAll('[data-setting="theme"]').forEach((b) => (b.querySelector('span').textContent = t[0].toUpperCase() + t.slice(1)));
  document.querySelectorAll('[data-setting="wide"]').forEach((b) => b.setAttribute('aria-pressed', String(store.get('wide', '0') === '1')));
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-setting]'); if (!b) return;
  const k = b.dataset.setting;
  if (k === 'theme') { const t = store.get('theme', 'auto'); store.set('theme', THEME_ORDER[(THEME_ORDER.indexOf(t) + 1) % 3]); }
  if (k === 'bigger') store.set('size', Math.min(32, +store.get('size', '20') + 2));
  if (k === 'smaller') store.set('size', Math.max(16, +store.get('size', '20') - 2));
  if (k === 'wide') store.set('wide', store.get('wide', '0') === '1' ? '0' : '1');
  applySettings();
});
applySettings();

const collection = {
  all() { try { return JSON.parse(store.get('collection', '[]')); } catch { return []; } },
  save(list) { store.set('collection', JSON.stringify(list)); },
  has(word) { return this.all().some((x) => x.word === word); },
  toggle(word, note = '') {
    const list = this.all(); const i = list.findIndex((x) => x.word === word);
    if (i >= 0) list.splice(i, 1); else list.unshift({ word, note, saved: new Date().toISOString().slice(0, 10) });
    this.save(list); return i < 0;
  },
  setNote(word, note) { const list = this.all(); const x = list.find((y) => y.word === word); if (x) { x.note = note; this.save(list); } },
};

/* ---------- data (fetched once, then served from the offline cache) ---------- */
const getJSON = (url) => (cache[url] ||= fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null));
function loadShard(word) {
  const k = shardKey(word);
  if (!shards.has(k)) shards.set(k, fetch(`data/shards/${k}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
  return shards.get(k);
}
const entryFor = async (word) => (await loadShard(word))[word];

/* ---------- Student Mode (on by default; see js/student.js and docs/STUDENT_MODE.md) ---------- */
let SM = studentFilter(null); // built-in fallback list until data/sensitive.json loads, so it never fails open
const smReady = getJSON('data/sensitive.json').then((d) => { if (d?.hide) SM = studentFilter(d); });
const studentOn = () => store.get('student', '1') !== '0';
const forStudent = (list, kind = 'suggest') => (!studentOn() ? list : kind === 'chip' ? SM.chips(list) : SM.suggestions(list));

/* ---------- small DOM helpers ---------- */
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
const wordLink = (w) => `#/w/${encodeURIComponent(w)}`;
function chips(label, words, cls, hint) {
  const row = el('div', 'rel ' + cls);
  if (label) row.append(el('span', 'rel-label', label));
  for (const w of words) {
    const text = typeof w === 'string' ? w : w.w;
    const b = el('a', 'chip', text); b.href = wordLink(text);
    if (typeof w === 'object' && w.n) { const s = el('span', 'syl', String(w.n)); s.title = `${w.n} syllable${w.n > 1 ? 's' : ''}`; b.append(s); }
    row.append(b);
  }
  if (hint) row.title = hint;
  return row;
}
function tappable(text) {
  const frag = document.createDocumentFragment();
  for (const part of String(text).split(/([A-Za-z][A-Za-z'-]*)/)) {
    if (/^[A-Za-z]/.test(part)) { const a = el('a', 'w', part); a.href = wordLink(part.toLowerCase()); frag.append(a); }
    else if (part) frag.append(part);
  }
  return frag;
}
function speak(word) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(word); u.lang = 'en-US'; u.rate = 0.8; speechSynthesis.speak(u);
}
function backBar(title) {
  const bar = el('div', 'backbar');
  const a = el('a', 'back', '← Menu'); a.href = '#/'; bar.append(a); if (title) bar.append(el('h1', 'page-title', title)); // no empty heading (axe)
  return bar;
}

/* ---------- search box with live suggestions (used on several screens) ---------- */
function searchBox(onPick, placeholder = 'Type a word…', autofocus = false) {
  const wrap = el('div', 'searchwrap');
  const form = el('form', 'search'); form.setAttribute('role', 'search'); form.autocomplete = 'off';
  const id = 'q' + Math.random().toString(36).slice(2, 7);
  const label = el('label', 'visually-hidden', 'Type a word'); label.htmlFor = id;
  const q = el('input'); Object.assign(q, { id, type: 'search', placeholder, spellcheck: false });
  q.setAttribute('autocapitalize', 'none'); q.setAttribute('autocorrect', 'off'); q.setAttribute('aria-autocomplete', 'list');
  const btn = el('button', 'go', 'Look up'); btn.type = 'submit';
  const list = el('ul', 'suggest'); list.setAttribute('role', 'listbox'); list.hidden = true; list.id = id + 'l';
  q.setAttribute('aria-controls', list.id);
  let active = -1;
  const render = (items) => {
    list.replaceChildren(...items.map((w, i) => { const li = el('li', null, w); li.id = `${id}o${i}`; li.setAttribute('role', 'option'); li.onmousedown = (e) => e.preventDefault(); li.onclick = () => onPick(w); return li; }));
    list.hidden = !items.length; active = -1;
  };
  q.addEventListener('input', () => lex && render(studentOn() ? SM.suggestions(prefixSuggestions(q.value, lex, 24)).slice(0, 8) : prefixSuggestions(q.value, lex, 8)));
  q.addEventListener('keydown', (e) => {
    const items = [...list.children];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (!items.length) return;
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((li, j) => li.setAttribute('aria-selected', String(j === active))); q.setAttribute('aria-activedescendant', items[active].id);
    } else if (e.key === 'Escape') render([]);
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); onPick(items[active].textContent); }
  });
  form.onsubmit = (e) => { e.preventDefault(); onPick(q.value); };
  form.append(label, q, btn); wrap.append(form, list);
  if (autofocus) setTimeout(() => q.focus(), 0);
  return wrap;
}
const lookupHash = (tab) => (w) => { const t = normalize(w); if (t) go(`#/w/${encodeURIComponent(t)}${tab ? '/' + tab : ''}`); };

/* ---------- screens ---------- */
const MENU = [
  ['inspire', 'Inspire me', 'A surprising word, a question and a prompt to start you writing.', '✦'],
  ['block', "Writer's block", 'Opposites, senses, images and questions to find a new direction.', '✎'],
  ['rhymes', 'Rhyming dictionary', 'Exact and near rhymes with syllable counts.', '♪'],
  ['moods', 'Moods and emotions', 'Words for love, fear, hope, darkness, courage and more.', '❤'],
  ['synonyms', 'Synonyms and antonyms', 'Words that mean the same, and their opposites.', '⇄'],
  ['sounds', 'Homonyms and homophones', 'Same spelling, different meaning; same sound, different spelling.', '◎'],
  ['collection', 'My word collection', 'Words and ideas you saved, kept privately on this device.', '★'],
];
function home() {
  const page = el('div', 'home');
  const hero = el('figure', 'hero');
  // Realistic hero (AI-generated, original; see LICENSES.html). AVIF/WebP with a JPG fallback.
  const pic = el('picture');
  for (const [t, f] of [['image/avif', 'hero.avif'], ['image/webp', 'hero.webp']]) { const s = el('source'); s.type = t; s.srcset = f; pic.append(s); }
  const img = el('img'); Object.assign(img, { src: 'hero.jpg', alt: 'Four teenage friends laughing together on a navy velvet sofa in a bright, modern living room, sharing ideas: one holds a tablet showing a colour mood board, one types on a laptop, one writes in a notebook, and one points at her page.', width: 960, height: 540, decoding: 'async' });
  pic.append(img); hero.append(pic);
  const sub = el('p', 'subtitle', 'Find your words. Unlock your imagination.');
  const grid = el('nav', 'menu'); grid.setAttribute('aria-label', 'Tools');
  for (const [key, title, text, icon] of MENU) {
    const a = el('a', 'menu-card'); a.href = '#/' + key;
    const i = el('span', 'menu-icon', icon); i.setAttribute('aria-hidden', 'true');
    const t = el('span', 'menu-text'); t.append(el('strong', null, title), el('span', null, text));
    a.append(i, t); grid.append(a);
  }
  const settings = el('section', 'settings card');
  settings.append(el('h2', null, 'Settings and accessibility'));
  const row = el('div', 'tools');
  row.innerHTML = `<button type="button" class="tool" data-setting="theme" >◐ <span>Auto</span><span class="visually-hidden"> colour mode: switch light, dark or automatic</span></button>
    <button type="button" class="tool" data-setting="bigger" aria-label="A+ bigger letters">A+</button>
    <button type="button" class="tool" data-setting="smaller" aria-label="A− smaller letters">A−</button>
    <button type="button" class="tool" data-setting="wide" aria-pressed="false" aria-label="a b c: wider letter spacing">a b c</button>
    <button type="button" class="tool" id="offline">Save all words for offline use</button>`;
  settings.append(row, studentSettings());
  page.append(el('h1', 'visually-hidden', 'SoulLex — The Inspirational Dictionary'), hero, sub, searchBox(lookupHash(''), 'Type a word…'), el('p', 'status', lex ? `${lex.words.length.toLocaleString()} words ready.` : 'Loading words…'), grid, settings);
  return page;
}

/* Student Mode switch. Turning it ON is instant. Turning it OFF needs an adult: a yes to "I am an adult" plus a PIN
   (4–8 digits) the adult creates on first use. The PIN is kept only on this device, as a salted PBKDF2 hash. */
const PIN_KEY = 'studentPin', FAIL_KEY = 'pinFails', LOCK_KEY = 'pinLockUntil';
function studentSettings() {
  const box = el('div', 'student');
  const on = studentOn();
  const b = el('button', 'tool student-toggle'); b.type = 'button'; b.id = 'student-toggle';
  b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'student-panel');
  b.textContent = `Student Mode: ${on ? 'On' : 'Off'}`;
  const info = el('p', 'small', on ? 'On: vulgar words, slurs and explicit sexual terms are hidden. Adults can turn this off with a PIN.'
    : 'Off: every word and meaning is shown. Tap to turn Student Mode back on.');
  const panel = el('div', 'student-panel'); panel.id = 'student-panel'; panel.hidden = true;
  b.onclick = () => {
    if (!studentOn()) { store.set('student', '1'); route(); return; }
    panel.hidden = !panel.hidden; b.setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) { panel.replaceChildren(adultGate()); panel.querySelector('input')?.focus(); }
  };
  box.append(b, info, panel);
  return box;
}
function adultGate() {
  let rec = null; try { rec = JSON.parse(store.get(PIN_KEY, 'null')); } catch { rec = null; }
  const form = el('form', 'adult-gate'); form.noValidate = true;
  const field = (label, id, auto) => {
    const l = el('label', 'gate-field'); l.htmlFor = id; l.append(el('span', null, label));
    const i = el('input'); Object.assign(i, { id, type: 'password', inputMode: 'numeric', autocomplete: auto, maxLength: 8 }); i.setAttribute('pattern', '[0-9]*');
    l.append(i); return [l, i];
  };
  form.append(el('h3', null, 'For parents, teachers and other adults'),
    el('p', 'small', rec ? 'Type the adult PIN for this device to turn Student Mode off.'
      : 'Student Mode protects students. To turn it off, confirm you are an adult and create a PIN (4 to 8 digits). It is stored only on this device; no account is used and nothing is sent anywhere.'));
  const adultL = el('label', 'gate-check'); const adult = el('input'); adult.type = 'checkbox'; adult.id = 'sm-adult';
  adultL.htmlFor = 'sm-adult'; adultL.append(adult, el('span', null, ' I am an adult (18 or older) and I choose to turn Student Mode off on this device.'));
  form.append(adultL);
  const [l1, p1] = field(rec ? 'Adult PIN' : 'Create an adult PIN (4–8 digits)', 'sm-pin', rec ? 'current-password' : 'new-password');
  form.append(l1);
  let p2 = null;
  if (!rec) { const [l2, i2] = field('Type the PIN again', 'sm-pin2', 'new-password'); p2 = i2; form.append(l2); }
  const msg = el('p', 'gate-msg'); msg.setAttribute('role', 'status');
  const row = el('div', 'actions');
  const ok = el('button', 'button gold', 'Turn Student Mode off'); ok.type = 'submit'; ok.id = 'sm-confirm';
  const cancel = el('button', 'button outline', 'Cancel'); cancel.type = 'button';
  cancel.onclick = () => { const p = form.closest('.student-panel'); p.hidden = true; $('student-toggle')?.setAttribute('aria-expanded', 'false'); };
  row.append(ok, cancel);
  form.append(row, msg);
  if (rec) form.append(el('p', 'small', 'Forgot the PIN? Clearing this app’s site data in the browser or phone settings resets SoulLex to Student Mode on with no PIN (saved words are cleared too).'));
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const lock = +store.get(LOCK_KEY, '0');
    if (Date.now() < lock) { msg.textContent = `Too many tries. Please wait ${Math.ceil((lock - Date.now()) / 60000)} minute(s).`; return; }
    if (!adult.checked) { msg.textContent = 'Please confirm that you are an adult.'; adult.focus(); return; }
    const pin = p1.value.trim();
    if (!PIN_RULE.test(pin)) { msg.textContent = 'The PIN must be 4 to 8 digits.'; p1.focus(); return; }
    if (!globalThis.crypto?.subtle) { msg.textContent = 'This browser cannot protect a PIN here, so Student Mode stays on.'; return; }
    if (!rec) {
      if (p2.value.trim() !== pin) { msg.textContent = 'The two PINs do not match.'; p2.focus(); return; }
      store.set(PIN_KEY, JSON.stringify(await makePinRecord(pin)));
    } else if (!(await checkPin(pin, rec))) {
      const fails = +store.get(FAIL_KEY, '0') + 1; store.set(FAIL_KEY, String(fails));
      if (fails >= 5) { store.set(LOCK_KEY, String(Date.now() + 5 * 60000)); store.set(FAIL_KEY, '0'); }
      msg.textContent = fails >= 5 ? 'Too many tries. Please wait 5 minutes.' : 'That PIN is not right.'; p1.value = ''; p1.focus(); return;
    }
    store.set(FAIL_KEY, '0'); store.set('student', '0'); route();
  };
  return form;
}

async function wordPage(raw, tab = 'meanings') {
  const typed = normalize(raw);
  const page = el('div', 'wordpage');
  page.append(backBar(''), searchBox(lookupHash(tab === 'meanings' ? '' : tab), typed));
  const forms = baseForms(typed, lex);
  if (!forms.length) { page.append(correctionCard(typed, tab)); return page; }
  const word = forms[0];
  let e = (await entryFor(word)) || { s: [] }, hiddenSenses = 0;
  if (studentOn()) {
    const f = SM.entry(word, e);
    if (f.blocked || SM.hidden(typed)) { page.replaceChildren(backBar(''), searchBox(lookupHash(''), 'Type a word…'), studentNotice()); return page; }
    e = f.entry; hiddenSenses = f.hiddenSenses;
  }
  if (word !== typed) page.append(el('p', 'note', `“${typed}” is a form of “${forms.join('”, “')}”.`));
  const card = el('article', 'card entry');
  const head = el('div', 'headword');
  head.append(el('h1', null, word)); // h1: the word is the page's main heading (axe page-has-heading-one)
  if (e.p) head.append(el('span', 'say', `Say it: ${respell(e.p)} · ${syllableCount(e.p)} syllable${syllableCount(e.p) === 1 ? '' : 's'}`));
  const actions = el('div', 'head-actions');
  if ('speechSynthesis' in window) { const b = el('button', 'pill', '🔊 Hear it'); b.type = 'button'; b.onclick = () => speak(word); actions.append(b); }
  const star = el('button', 'pill save'); star.type = 'button';
  const paint = () => { const on = collection.has(word); star.textContent = on ? '★ Saved' : '☆ Save word'; star.setAttribute('aria-pressed', String(on)); };
  star.onclick = () => { collection.toggle(word); paint(); }; paint(); actions.append(star);
  head.append(actions); card.append(head);
  const TABS = [['meanings', 'Meanings'], ['rhymes', 'Rhymes'], ['ideas', 'Ideas'], ['block', "Writer's block"]];
  const tabs = el('div', 'tabs'); tabs.setAttribute('role', 'tablist');
  for (const [k, label] of TABS) {
    const a = el('a', 'tab', label); a.href = `#/w/${encodeURIComponent(word)}${k === 'meanings' ? '' : '/' + k}`;
    a.setAttribute('role', 'tab'); a.setAttribute('aria-selected', String(k === tab)); tabs.append(a);
  }
  card.append(tabs);
  const body = el('div', 'tabpanel'); body.setAttribute('role', 'tabpanel');
  body.append(el('h2', 'visually-hidden', (TABS.find(([k]) => k === tab) || TABS[0])[1])); // keeps heading order h1 → h2 → h3 (axe)
  if (tab === 'rhymes') body.append(await rhymePanel(word, e));
  else if (tab === 'ideas') body.append(ideasPanel(word, e));
  else if (tab === 'block') body.append(await blockPanel(word, e));
  else body.append(meaningsPanel(word, e, hiddenSenses));
  card.append(body); page.append(card);
  return page;
}

function studentNotice() {
  const card = el('article', 'card student-notice');
  card.append(el('h1', null, 'Not shown in Student Mode'),
    el('p', null, 'SoulLex hides vulgar words, slurs and explicit sexual terms while Student Mode is on. Try another word, or explore one of the tools below.'),
    el('p', 'small', 'A parent, teacher or other adult can change Student Mode in Settings on the main menu.'));
  const row = el('div', 'actions');
  for (const [href, label] of [['#/inspire', 'Inspire me'], ['#/moods', 'Moods and emotions'], ['#/', 'Main menu']]) { const a = el('a', 'button outline', label); a.href = href; row.append(a); }
  card.append(row);
  return card;
}

function meaningsPanel(word, e, hiddenSenses = 0) {
  const box = el('div');
  if (hiddenSenses) box.append(el('p', 'note student-hidden', `Student Mode: ${hiddenSenses === 1 ? 'one meaning of this word is' : `${hiddenSenses} meanings of this word are`} not shown.`));
  if (e.s.length) {
    const h = el('h3', null, 'Meanings'); h.append(el('span', 'count', e.s.length === 1 ? '1 meaning' : `${e.s.length} different meanings`)); box.append(h);
    const ol = el('ol', 'meanings');
    for (const s of e.s) {
      const li = el('li', 'meaning');
      const mh = el('div', 'meaning-head'); mh.append(el('span', 'tag', s.pos)); if (s.topic) mh.append(el('span', 'tag', s.topic)); li.append(mh);
      const d = el('p', 'def'); d.append(tappable(s.def)); li.append(d);
      for (const x of s.ex) { const p = el('p', 'example'); p.append('Example: ', tappable(x)); li.append(p); }
      if (s.syn.length) li.append(chips('Same meaning:', s.syn, 'syn'));
      if (s.ant.length) li.append(chips('Opposite:', s.ant, 'ant'));
      ol.append(li);
    }
    box.append(ol);
    const groups = new Set(e.s.map((s) => s.pos + '|' + s.topic));
    if (e.s.length > 1 && groups.size > 1) {
      box.append(el('h3', null, 'Homonyms: same spelling, different meaning'),
        el('p', 'empty', `“${word}” is spelled the same for ${e.s.length} meanings above, in ${groups.size} different groups. Each one is numbered separately.`));
    }
  } else box.append(el('p', 'empty', 'This is a common word. WordNet does not define small words like this, but its sound-alike words are below.'));
  if (e.h?.length) { box.append(el('h3', null, 'Homophones: sounds the same, spelled differently'), chips('', e.h, 'hom')); }
  return box;
}

async function rhymePanel(word, e) {
  const box = el('div');
  if (!e.p) { box.append(el('p', 'empty', 'No pronunciation is recorded for this word, so rhymes cannot be found.')); return box; }
  const [index, syl] = await Promise.all([getJSON('data/rhymes.json'), getJSON('data/syllables.json')]);
  const r = findRhymes(word, e.p, index || {}, syl || {});
  r.exact = forStudent(r.exact); r.near = forStudent(r.near);
  box.append(el('p', 'empty', `Rhymes with the sound “${respell(e.p.split(' ').slice(e.p.split(' ').length - r.key.split(' ').length).join(' '))}”. The small number is the syllable count.`));
  box.append(el('h3', null, `Exact rhymes (${r.exact.length})`));
  box.append(r.exact.length ? chips('', r.exact, 'rhyme') : el('p', 'empty', 'No exact rhymes in this dictionary. Try the near rhymes.'));
  box.append(el('h3', null, `Near rhymes (${r.near.length})`));
  box.append(r.near.length ? chips('', r.near, 'near') : el('p', 'empty', 'No near rhymes found.'));
  return box;
}

function ideasPanel(word, e) {
  const box = el('div');
  const gather = (key) => [...new Set(e.s.flatMap((s) => s.rel?.[key] || []))].slice(0, 16);
  const groups = [['Bigger ideas', 'broader'], ['Kinds and examples', 'kinds'], ['Parts', 'parts'], ['Part of', 'partof'], ['Related words', 'linked'], ['Similar', 'similar']];
  let any = false;
  box.append(el('p', 'empty', 'Follow a connection: tap any word to explore it next.'));
  for (const [label, key] of groups) { const ws = gather(key); if (ws.length) { any = true; box.append(el('h3', null, label), chips('', ws, 'idea')); } }
  const opp = [...new Set(e.s.flatMap((s) => s.ant))];
  if (opp.length) { any = true; box.append(el('h3', null, 'Opposite directions'), chips('', opp, 'ant')); }
  if (!any) box.append(el('p', 'empty', 'WordNet lists no connections for this word. Try one of its synonyms.'));
  return box;
}

async function blockPanel(word, e) {
  const box = el('div');
  const c = await getJSON('data/creative.json');
  const senseWords = forStudent(Object.values(c?.senses || {}).flat());
  const r = rng(hashCode(word + new Date().toDateString()));
  const qs = wordQuestions(word, e, senseWords, r, 3);
  box.append(el('h3', null, 'Questions to explore'));
  const ul = el('ul', 'questions'); for (const q of qs) { const li = el('li'); li.append(tappable(q)); ul.append(li); } box.append(ul);
  const opp = [...new Set(e.s.flatMap((s) => s.ant))];
  const kinds = [...new Set(e.s.flatMap((s) => s.rel?.kinds || []))];
  const parts = [...new Set(e.s.flatMap((s) => [...(s.rel?.parts || []), ...(s.rel?.partof || [])]))];
  if (opp.length) box.append(el('h3', null, 'Contrast: turn it around'), chips('', opp, 'ant'));
  if (kinds.length || parts.length) box.append(el('h3', null, 'Images: make it concrete'), chips('', [...kinds, ...parts].slice(0, 16), 'idea'));
  box.append(el('h3', null, 'Senses: how does it look, sound, feel, smell, taste?'));
  for (const [sense, words] of Object.entries(c?.senses || {})) box.append(chips(sense[0].toUpperCase() + sense.slice(1) + ':', pickN(forStudent(words), 6, r), 'sense'));
  box.append(el('p', 'small', 'These are starting points, not answers. Your writing is yours.'));
  return box;
}
const hashCode = (s) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
function pickN(arr, n, r) { const a = [...arr]; const out = []; while (a.length && out.length < n) out.push(a.splice(Math.floor(r() * a.length), 1)[0]); return out; }

function correctionCard(typed, tab) {
  const fixes = studentOn() ? SM.suggestions(corrections(typed, lex, 18)).slice(0, 6) : corrections(typed, lex, 6);
  const card = el('article', 'card');
  card.append(el('h1', 'card-title', 'Did you mean…'));
  if (fixes.length) {
    card.append(el('p', 'empty', `We could not find “${typed}”. Tap the word you meant:`));
    const row = chips('', fixes, 'fix');
    if (tab && tab !== 'meanings') row.querySelectorAll('a').forEach((a) => (a.href += '/' + tab));
    card.append(row);
  } else card.append(el('p', 'empty', `We could not find “${typed}”, and no close spelling was found. Try typing how it sounds.`));
  return card;
}

function toolPage(title, intro, tab) {
  const page = el('div', 'toolpage');
  page.append(backBar(title), el('p', 'lead', intro), searchBox(lookupHash(tab), 'Type a word…', true));
  return page;
}

async function moodsPage(mood) {
  const c = await getJSON('data/creative.json');
  const page = el('div', 'moodpage');
  page.append(backBar('Moods and emotions'));
  const list = el('nav', 'mood-list'); list.setAttribute('aria-label', 'Moods');
  for (const m of THEMES) { const a = el('a', 'mood' + (m === mood ? ' on' : ''), m); a.href = '#/moods/' + m; if (m === mood) a.setAttribute('aria-current', 'page'); list.append(a); }
  page.append(list);
  if (mood && c?.moods?.[mood]) {
    const card = el('article', 'card');
    card.append(el('h2', null, mood[0].toUpperCase() + mood.slice(1)));
    card.append(el('p', 'empty', 'Words linked to this feeling in WordNet. Tap one to explore it.'));
    card.append(chips('', forStudent(c.moods[mood]), 'mood-words'));
    let e = await entryFor(mood); if (studentOn()) e = SM.entry(mood, e).entry;
    const qs = wordQuestions(mood, e, forStudent(Object.values(c.senses).flat()), rng(hashCode(mood)), 2);
    if (qs.length) { card.append(el('h3', null, 'A question to start')); const ul = el('ul', 'questions'); qs.forEach((q) => ul.append(el('li', null, q))); card.append(ul); }
    page.append(card);
  } else page.append(el('p', 'lead', 'Choose a feeling to see words that carry it.'));
  return page;
}

async function inspirePage() {
  const c = await getJSON('data/creative.json');
  const page = el('div', 'inspirepage');
  page.append(backBar('Inspire me'));
  const card = el('article', 'card inspire');
  const draw = async () => {
    const it = inspiration(forStudent(c?.inspire || ['wonder']), null);
    let e = await entryFor(it.word); if (studentOn()) e = SM.entry(it.word, e).entry;
    card.replaceChildren();
    card.append(el('p', 'eyebrow', 'Your word'));
    const h = el('h2'); const a = el('a', null, it.word); a.href = wordLink(it.word); h.append(a); card.append(h);
    if (e?.s?.[0]) { const d = el('p', 'def'); d.append(tappable(e.s[0].def)); card.append(d); }
    card.append(el('p', 'eyebrow', 'Theme'));
    const t = el('p'); const ta = el('a', 'chip', it.theme); ta.href = '#/moods/' + it.theme; t.append(ta); card.append(t);
    card.append(el('p', 'eyebrow', 'A question'), el('p', 'question', it.question));
    card.append(el('p', 'eyebrow', 'A writing prompt'), el('p', 'question', it.prompt));
    const row = el('div', 'actions');
    const again = el('button', 'button gold', 'Show me another'); again.type = 'button'; again.onclick = draw;
    const save = el('button', 'button outline', '☆ Save this word'); save.type = 'button';
    save.onclick = () => { if (!collection.has(it.word)) collection.toggle(it.word, `${it.question} — ${it.prompt}`); save.textContent = '★ Saved'; };
    row.append(again, save); card.append(row);
  };
  await draw(); page.append(card, el('p', 'small', 'Inspire me picks real dictionary words and original prompts. It never writes for you.'));
  return page;
}

async function blockPage() {
  const page = toolPage("Writer's block", 'Type the word you are stuck on. You will get opposites, images, sense words and questions to open a new direction.', 'block');
  const c = await getJSON('data/creative.json');
  const r = rng(Date.now());
  const card = el('article', 'card');
  card.append(el('h2', null, 'No word yet? Start with your senses'));
  for (const [sense, words] of Object.entries(c?.senses || {})) card.append(chips(sense[0].toUpperCase() + sense.slice(1) + ':', pickN(forStudent(words), 6, r), 'sense'));
  const it = inspiration(forStudent(c?.inspire || ['wonder']), null, r);
  card.append(el('h3', null, 'A question'), el('p', 'question', it.question));
  page.append(card);
  return page;
}

function collectionPage() {
  const page = el('div', 'collectionpage');
  page.append(backBar('My word collection'), el('p', 'lead', 'Saved only on this device. Nobody else can see it.'));
  const list = collection.all();
  if (!list.length) { page.append(el('p', 'empty card', 'Nothing saved yet. Tap “☆ Save word” on any word page.')); return page; }
  const ul = el('ul', 'collection');
  for (const item of list) {
    const li = el('li', 'card saved');
    const top = el('div', 'saved-top');
    const a = el('a', 'saved-word', item.word); a.href = wordLink(item.word);
    const rm = el('button', 'pill', 'Remove'); rm.type = 'button'; rm.onclick = () => { collection.toggle(item.word); route(); };
    top.append(a, el('span', 'small', 'Saved ' + item.saved), rm);
    const label = el('label', 'small', 'My idea'); const ta = el('textarea'); ta.value = item.note || ''; ta.rows = 2;
    const tid = 'n' + hashCode(item.word); ta.id = tid; label.htmlFor = tid;
    ta.oninput = () => collection.setNote(item.word, ta.value);
    li.append(top, label, ta); ul.append(li);
  }
  const exp = el('button', 'button gold', 'Download my collection (.txt)'); exp.type = 'button';
  exp.onclick = () => {
    const text = collection.all().map((x) => `${x.word}${x.note ? ' — ' + x.note : ''}`).join('\n');
    const url = URL.createObjectURL(new Blob([text + '\n'], { type: 'text/plain' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'my-word-collection.txt' }); link.click(); URL.revokeObjectURL(url);
  };
  page.append(ul, exp);
  return page;
}

/* ---------- router ---------- */
async function route() {
  const [, part, a, b] = (location.hash.slice(1) || '/').split('/').map((x) => decodeURIComponent(x || ''));
  if (!lex && part) return; // other screens wait for the word list; the menu shows at once
  if (part) await smReady;
  let node;
  if (part === 'w' && a) node = await wordPage(a, b || 'meanings');
  else if (part === 'inspire') node = await inspirePage();
  else if (part === 'block') node = await blockPage();
  else if (part === 'rhymes') node = toolPage('Rhyming dictionary', 'Type a word to see exact rhymes, near rhymes and syllable counts.', 'rhymes');
  else if (part === 'synonyms') node = toolPage('Synonyms and antonyms', 'Type a word. Each meaning lists its synonyms and its opposites.', '');
  else if (part === 'sounds') node = toolPage('Homonyms and homophones', 'Type a word to see its separate meanings and the words that sound the same.', '');
  else if (part === 'moods') node = await moodsPage(a);
  else if (part === 'collection') node = collectionPage();
  else node = home();
  view.replaceChildren(node); applySettings();
  document.title = part === 'w' && a && !view.querySelector('.student-notice') ? `${a} · SoulLex` : 'SoulLex — The Inspirational Dictionary';
  if (part) { window.scrollTo({ top: 0 }); (view.querySelector('h1, h2') || view).focus?.({ preventScroll: true }); }
}
window.addEventListener('hashchange', route);

/* ---------- offline ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
document.addEventListener('click', async (e) => {
  if (e.target.id !== 'offline') return;
  const b = e.target; b.disabled = true;
  try {
    const names = await (await fetch('data/shards/index.json')).json();
    for (const u of ['data/rhymes.json', 'data/syllables.json', 'data/creative.json', 'data/sensitive.json']) await fetch(u);
    let n = 0;
    for (const k of names) { await fetch(`data/shards/${k}.json`); if (++n % 25 === 0) b.textContent = `Saving… ${Math.round((n / names.length) * 100)}%`; }
    b.textContent = 'All words saved for offline use';
  } catch { b.textContent = 'Could not save everything. Try again when online.'; b.disabled = false; }
});

/* ---------- start ---------- */
route();
fetch('data/words.tsv').then((r) => r.text()).then((t) => {
  lex = parseWordList(t);
  const st = view.querySelector('.status'); if (st) st.textContent = `${lex.words.length.toLocaleString()} words ready.`;
  if (location.hash.length > 2) route();
})
  .catch(() => { view.replaceChildren(el('p', 'note', 'The word list could not load. Please reload the page.')); });
