// Creative tools: rhymes (CMUdict), questions and prompts (original text, Starseed and Soulcode Holdings LLC).
// Deterministic: no AI model, no network. Nothing here writes a poem, song or story for the user.

/** Sounds from the last stressed vowel to the end: "F L AW1 ER0" -> "AW ER" (same rule as the build script). */
export function rhymeKey(arpabet) {
  if (!arpabet) return null;
  const p = arpabet.split(' ');
  let i = p.map((x) => /[12]$/.test(x)).lastIndexOf(true);
  if (i < 0) i = p.map((x) => /0$/.test(x)).lastIndexOf(true);
  return i < 0 ? null : p.slice(i).map((x) => x.replace(/\d/g, '')).join(' ');
}
export const syllableCount = (arpabet) => (arpabet ? arpabet.split(' ').filter((x) => /\d$/.test(x)).length : 0);

// Consonants that sound alike, used for near rhymes (stop, nasal, hiss and hum families).
const FAMILY = { P: 'stop', B: 'stop', T: 'stop', D: 'stop', K: 'stop', G: 'stop', M: 'nasal', N: 'nasal', NG: 'nasal',
  F: 'hiss', V: 'hiss', TH: 'hiss', DH: 'hiss', S: 'hiss', Z: 'hiss', SH: 'hiss', ZH: 'hiss', CH: 'hiss', JH: 'hiss',
  L: 'liquid', R: 'liquid', W: 'glide', Y: 'glide', HH: 'glide' };
const VOWEL = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)$/;
function nearKey(key) {
  const [v, ...tail] = key.split(' ');
  return v + '|' + tail.map((x) => (VOWEL.test(x) ? x : FAMILY[x] || x)).join(' ');
}

/** Exact rhymes share the whole sound; near rhymes share the stressed vowel and a similar ending. */
export function findRhymes(word, pron, index, syllables, limit = 60) {
  const key = rhymeKey(pron);
  if (!key) return { key: null, exact: [], near: [] };
  const exact = (index[key] || []).filter((w) => w !== word).slice(0, limit);
  const nk = nearKey(key), vowel = key.split(' ')[0], tailLen = key.split(' ').length;
  const near = [];
  for (const [k, words] of Object.entries(index)) {
    if (k === key || !k.startsWith(vowel + ' ') && k !== vowel) continue;
    const len = k.split(' ').length;
    if (nearKey(k) === nk || (Math.abs(len - tailLen) === 1 && (k.startsWith(key) || key.startsWith(k)))) near.push(...words.slice(0, 6));
    if (near.length > limit * 2) break;
  }
  const withSyl = (ws) => ws.map((w) => ({ w, n: syllables[w] || null }));
  return { key, exact: withSyl(exact), near: withSyl([...new Set(near)].filter((w) => w !== word).slice(0, limit)) };
}

/* ---------- original creative questions and prompts ---------- */
// Each template uses real dictionary links for the looked-up word: {w} the word, {opp} an opposite, {big} a broader idea,
// {part} a part of it, {kind} a kind of it, {sense} a sense word. A template is used only when its links exist.
const WORD_QUESTIONS = [
  'What could exist in {w} that cannot survive in {opp}?',
  'If {w} and {opp} met, what would they argue about?',
  'Who would miss {w} most if it disappeared tomorrow?',
  'What does {w} sound like at three in the morning?',
  'Where in your town could someone find {w} without looking for it?',
  'What would {w} say if it could write you a letter?',
  'What is the smallest {part} of {w}, and why does it matter?',
  'Which {kind} would you choose to describe {w} to someone who has never known it?',
  'How is {w} a kind of {big}, and how is it different from every other kind?',
  'What does {w} smell, taste or feel like? Use one {sense} word.',
  'What memory comes back when you think of {w}?',
  'If {w} were a place, who would live there?',
  'What is {w} hiding?',
  'What changes when {w} turns into {opp}?',
  'Describe {w} without using the word itself.',
  'What would a child notice about {w} that an adult would miss?',
  'What colour is {w}, and why that colour?',
  'What promise could {w} make, and could it keep it?',
];
const GENERAL_QUESTIONS = [
  'What is something you believed as a child that you still half-believe?',
  'What sound always makes you stop and listen?',
  'Which room in your home holds the most stories?',
  'What would you say to yourself one year ago?',
  'What is a small thing that feels enormous to you?',
  'Who taught you something without meaning to?',
  'What place do you go to in your mind when you need courage?',
  'What would the weather be if it matched your mood today?',
  'Which object near you has travelled the farthest?',
  'What is a question you are afraid to ask out loud?',
  'What makes a promise worth keeping?',
  'What would change if everyone told the truth for one day?',
  'Which ordinary moment from this week deserves a song?',
  'What does home sound like?',
  'What is the bravest thing a quiet person can do?',
  'If your shadow could speak, what would it ask you?',
];
const PROMPTS = [
  'Write the first line of a letter that is never sent.',
  'Describe a room using only sounds.',
  'Begin with: "Nobody noticed when…"',
  'Write four lines where every line ends with a word that rhymes with "{rhyme}".',
  'Tell a story in exactly six words about {theme}.',
  'Describe {theme} as if it were weather.',
  'Write about a door you have never opened.',
  'Give an object in your bag a secret life.',
  'Start with the last moment of a story and work backwards.',
  'Write a list of five things {theme} would never say.',
  'Describe a friend using only things from nature.',
  'Write about the moment just before everything changed.',
  'Turn a school day into a journey through an unknown land.',
  'Write a chorus line that uses the word "{word}".',
  'Describe the same street at noon and at midnight.',
  'Write what the moon would write in its diary.',
];
export const THEMES = ['love', 'happiness', 'sadness', 'anger', 'fear', 'hope', 'courage', 'loneliness', 'darkness', 'mystery',
  'calm', 'wonder', 'longing', 'freedom', 'light', 'dreams'];

/** A small seeded generator so tests (and "show another") are repeatable. */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const pick = (arr, r) => arr[Math.floor(r() * arr.length)];

function fill(t, v) {
  const needs = [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  if (needs.some((k) => !v[k])) return null;
  return t.replace(/\{(\w+)\}/g, (_, k) => v[k]);
}

/** Questions for one word, built from its real dictionary links. */
export function wordQuestions(word, entry, senseWords, r = Math.random, count = 3) {
  const s = entry?.s || [];
  const first = (key) => s.flatMap((x) => (key === 'ant' ? x.ant : x.rel?.[key] || [])).find((w) => !w.includes(' '));
  const vals = { w: word, opp: first('ant'), big: first('broader'), part: first('parts'), kind: first('kinds'), sense: senseWords.length ? pick(senseWords, r) : null };
  const usable = WORD_QUESTIONS.map((t) => fill(t, vals)).filter(Boolean);
  const out = [];
  while (out.length < Math.min(count, usable.length)) { const q = pick(usable, r); if (!out.includes(q)) out.push(q); }
  return out;
}

/** One "Inspire me" card: a word, a theme, a question and a prompt. */
export function inspiration(pool, rhymeWord, r = Math.random) {
  const word = pick(pool, r), theme = pick(THEMES, r);
  const prompt = fill(pick(PROMPTS, r), { theme, word, rhyme: rhymeWord || word }) || 'Write about a door you have never opened.';
  return { word, theme, question: pick(GENERAL_QUESTIONS, r), prompt };
}
