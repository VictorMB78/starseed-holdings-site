// Student Mode (on by default): hides vulgar words, slurs and explicit sexual senses for a teen audience.
// The lists come from data/sensitive.json, computed at build time from WordNet's own labels, sense by sense
// (see docs/STUDENT_MODE.md). The dictionary data itself is never changed; hiding happens only on screen.
//   hide   - words hidden as words (a direct lookup shows a neutral notice instead of definitions)
//   quiet  - words that can be looked up but are never volunteered (suggestions, corrections, rhymes, random draws)
//   senses - {word: [sense indexes]} hidden meanings of words that also have ordinary meanings ("blue", "screw", "cock")

// Used only if data/sensitive.json cannot load, so Student Mode never fails open.
const FALLBACK_HIDE = ['fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'shitty', 'bullshit', 'cunt', 'twat', 'bitch', 'slut', 'whore',
  'dildo', 'porn', 'porno', 'pussy', 'titty', 'cocksucker', 'asshole', 'arsehole'];

const text = (w) => (typeof w === 'string' ? w : w?.w);

export function studentFilter(data) {
  const hide = new Set(data?.hide ? Object.keys(data.hide) : FALLBACK_HIDE);
  const quiet = new Set(data?.quiet || []);
  const senses = data?.senses || {};
  const okChip = (w) => !hide.has(text(w));
  const okSuggest = (w) => okChip(w) && !quiet.has(text(w));
  const cleanSense = (s) => ({
    ...s,
    syn: (s.syn || []).filter(okChip),
    ant: (s.ant || []).filter(okChip),
    rel: Object.fromEntries(Object.entries(s.rel || {}).map(([k, v]) => [k, v.filter(okChip)]).filter(([, v]) => v.length)),
  });
  return {
    loaded: !!data?.hide,
    hidden: (w) => hide.has(w),
    quiet: (w) => quiet.has(w),
    okChip,
    okSuggest,
    chips: (list) => (list || []).filter(okChip),
    suggestions: (list) => (list || []).filter(okSuggest),
    /** What a student sees for one entry: hidden senses removed, hidden words removed from every word list. */
    entry(word, e) {
      if (hide.has(word)) return { entry: { s: [] }, hiddenSenses: e?.s?.length || 0, blocked: true };
      if (!e) return { entry: e, hiddenSenses: 0, blocked: false };
      const drop = new Set(Object.hasOwn(senses, word) ? senses[word] : []);
      const keep = e.s.filter((_, i) => !drop.has(i));
      const out = { ...e, s: keep.map(cleanSense) };
      if (e.h) out.h = e.h.filter(okChip);
      return { entry: out, hiddenSenses: e.s.length - keep.length, blocked: e.s.length > 0 && keep.length === 0 };
    },
  };
}

/* ---------- the adult PIN: stored on this device only, as a salted PBKDF2 hash ---------- */
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const PIN_RULE = /^\d{4,8}$/;
export async function hashPin(pin, saltHex) {
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256));
}
export async function makePinRecord(pin) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { v: 1, salt, hash: await hashPin(pin, salt) };
}
export async function checkPin(pin, record) {
  if (!record?.salt || !record?.hash || !PIN_RULE.test(pin)) return false;
  const h = await hashPin(pin, record.salt);
  let diff = h.length ^ record.hash.length;
  for (let i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ record.hash.charCodeAt(i);
  return diff === 0;
}
