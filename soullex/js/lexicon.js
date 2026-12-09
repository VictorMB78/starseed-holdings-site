// Pure word logic shared by the app and the tests. No network, no AI model.

export function normalize(text) {
  return String(text || '').toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9' .-]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function shardKey(word) {
  return (word.slice(0, 2).padEnd(2, '_')).replace(/[^a-z]/g, '_');
}

/** Parse words.tsv into a sorted list plus a frequency map. */
export function parseWordList(tsv) {
  const words = [], freq = new Map();
  for (const line of tsv.split('\n')) {
    if (!line) continue;
    const tab = line.indexOf('\t');
    const w = line.slice(0, tab), f = Number(line.slice(tab + 1)) || 0;
    words.push(w); freq.set(w, f);
  }
  return { words, freq, set: new Set(words) };
}

/** WordNet-style base forms ("morphy" detachment rules); the irregular-forms lists were not part of the package. */
const RULES = [
  ['s', ''], ['ses', 's'], ['xes', 'x'], ['zes', 'z'], ['ches', 'ch'], ['shes', 'sh'], ['men', 'man'], ['ies', 'y'],
  ['es', 'e'], ['es', ''], ['ed', 'e'], ['ed', ''], ['ing', 'e'], ['ing', ''], ['er', ''], ['est', ''], ['er', 'e'],
  ['est', 'e'], ['ied', 'y'], ['ier', 'y'], ['iest', 'y'],
];
export function baseForms(word, lex) {
  const out = [];
  if (lex.set.has(word)) return [word]; // a real dictionary word is shown as itself ("flower" is not "flow" + er)
  for (const [suf, rep] of RULES) {
    if (word.length > suf.length + 1 && word.endsWith(suf)) {
      const b = word.slice(0, -suf.length) + rep;
      if (lex.set.has(b) && !out.includes(b)) out.push(b);
      // doubled consonant: running -> run, bigger -> big
      const m = /([bcdfgklmnprstvz])\1$/.exec(word.slice(0, -suf.length));
      if (m && rep === '') { const b2 = word.slice(0, -suf.length - 1); if (lex.set.has(b2) && !out.includes(b2)) out.push(b2); }
    }
  }
  return out;
}

/** Words that start with what was typed, most common first. */
export function prefixSuggestions(prefix, lex, limit = 8) {
  const p = normalize(prefix);
  if (!p) return [];
  let lo = 0, hi = lex.words.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (lex.words[mid] < p) lo = mid + 1; else hi = mid; }
  const found = [];
  for (let i = lo; i < lex.words.length && lex.words[i].startsWith(p) && found.length < 400; i++) found.push(lex.words[i]);
  return found
    .sort((a, b) => (lex.freq.get(b) - lex.freq.get(a)) || (a.length - b.length) || (a < b ? -1 : 1))
    .slice(0, limit);
}

/** A simple sound-alike key, so spellings like "fone"/"phone" or "nite"/"night" can find each other. */
export function soundKey(word) {
  let w = normalize(word).replace(/[^a-z]/g, '');
  if (!w) return '';
  w = w.replace(/^kn|^gn|^pn|^wr/, (m) => m[1])
    .replace(/ph/g, 'f').replace(/(?<=[ao]u)gh$/, 'f').replace(/gh(?=t|$)/g, '').replace(/ck/g, 'k').replace(/q/g, 'k').replace(/x/g, 'ks')
    .replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/dg(?=[eiy])/g, 'j').replace(/sch/g, 'sk').replace(/sh/g, 'x')
    .replace(/tch/g, 'x').replace(/ch/g, 'x').replace(/th/g, '0').replace(/z/g, 's').replace(/wh/g, 'w').replace(/y$/, 'e');
  const first = w[0];
  const rest = w.slice(1).replace(/[aeiouyhw]/g, '');
  return (/[aeiou]/.test(first) ? 'A' : first) + rest.replace(/(.)\1+/g, '$1');
}

/** Damerau–Levenshtein distance with an early exit above max. */
export function editDistance(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2 = new Array(b.length + 1), prev = new Array(b.length + 1), cur = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i; let best = cur[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v; if (v < best) best = v;
    }
    if (best > max) return max + 1;
    for (let j = 0; j <= b.length; j++) { prev2[j] = prev[j]; prev[j] = cur[j]; }
  }
  return prev[b.length];
}

let soundIndex = null;
function buildSoundIndex(lex) {
  const idx = new Map();
  for (const w of lex.words) {
    if (w.includes(' ')) continue;
    const k = soundKey(w);
    if (!idx.has(k)) idx.set(k, []);
    idx.get(k).push(w);
  }
  return idx;
}

/** Spelling corrections: sound-alike words and words a few letters away, most likely first. */
export function corrections(typed, lex, limit = 6) {
  const w = normalize(typed).replace(/\s+/g, ' ');
  if (!w || lex.set.has(w)) return [];
  if (!soundIndex || soundIndex.lex !== lex) { soundIndex = buildSoundIndex(lex); soundIndex.lex = lex; }
  const max = w.length <= 4 ? 1 : w.length <= 7 ? 2 : 3;
  const scored = new Map();
  const consider = (cand, bonus) => {
    const d = editDistance(w, cand, max + 1);
    if (d > max + (bonus ? 1 : 0)) return;
    const f = Math.log1p(lex.freq.get(cand) || 0);
    const score = d * 3 - bonus - f * 0.6 - (cand[0] === w[0] ? 0.5 : 0);
    if (!scored.has(cand) || scored.get(cand) > score) scored.set(cand, score);
  };
  for (const cand of soundIndex.get(soundKey(w)) || []) consider(cand, 4);
  for (const cand of lex.words) {
    if (cand.includes(' ') !== w.includes(' ')) continue;
    if (Math.abs(cand.length - w.length) > max) continue;
    consider(cand, 0);
  }
  return [...scored.entries()].sort((a, b) => a[1] - b[1]).slice(0, limit).map(([c]) => c);
}

/** CMUdict ARPAbet to an easy respelling: "B AE1 NG K" -> "BANGK", "F L AW1 ER0" -> "FLOW-ur". */
const SOUND = { AA: 'ah', AE: 'a', AH: 'uh', AO: 'aw', AW: 'ow', AY: 'eye', EH: 'eh', ER: 'ur', EY: 'ay', IH: 'ih', IY: 'ee',
  OW: 'oh', OY: 'oy', UH: 'uu', UW: 'oo', B: 'b', CH: 'ch', D: 'd', DH: 'th', F: 'f', G: 'g', HH: 'h', JH: 'j', K: 'k', L: 'l',
  M: 'm', N: 'n', NG: 'ng', P: 'p', R: 'r', S: 's', SH: 'sh', T: 't', TH: 'th', V: 'v', W: 'w', Y: 'y', Z: 'z', ZH: 'zh' };
export function respell(arpabet) {
  if (!arpabet) return '';
  const ph = arpabet.split(' ');
  const syl = []; let cur = { onset: [], vowel: null, stress: false, coda: [] };
  for (const p of ph) {
    const m = /^([A-Z]+)(\d)?$/.exec(p); if (!m) continue;
    if (m[2] !== undefined) {
      if (cur.vowel) { syl.push(cur); cur = { onset: cur.coda.splice(Math.max(0, cur.coda.length - 1)), vowel: null, stress: false, coda: [] }; }
      cur.vowel = m[1]; cur.stress = m[2] === '1';
    } else (cur.vowel ? cur.coda : cur.onset).push(m[1]);
  }
  if (cur.vowel) syl.push(cur); else if (syl.length) syl.at(-1).coda.push(...cur.onset);
  const parts = syl.map((s) => {
    const t = [...s.onset, s.vowel, ...s.coda].map((x) => SOUND[x] || '').join('');
    return s.stress && syl.length > 1 ? t.toUpperCase() : t;
  });
  return syl.length === 1 ? parts[0].toUpperCase() : parts.join('-');
}
