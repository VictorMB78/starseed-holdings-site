(() => {
  // js/lexicon.js
  function normalize(text2) {
    return String(text2 || "").toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9' .-]/g, " ").replace(/\s+/g, " ").trim();
  }
  function shardKey(word) {
    return word.slice(0, 2).padEnd(2, "_").replace(/[^a-z]/g, "_");
  }
  function parseWordList(tsv) {
    const words = [], freq = /* @__PURE__ */ new Map();
    for (const line of tsv.split("\n")) {
      if (!line) continue;
      const tab = line.indexOf("	");
      const w = line.slice(0, tab), f = Number(line.slice(tab + 1)) || 0;
      words.push(w);
      freq.set(w, f);
    }
    return { words, freq, set: new Set(words) };
  }
  var RULES = [
    ["s", ""],
    ["ses", "s"],
    ["xes", "x"],
    ["zes", "z"],
    ["ches", "ch"],
    ["shes", "sh"],
    ["men", "man"],
    ["ies", "y"],
    ["es", "e"],
    ["es", ""],
    ["ed", "e"],
    ["ed", ""],
    ["ing", "e"],
    ["ing", ""],
    ["er", ""],
    ["est", ""],
    ["er", "e"],
    ["est", "e"],
    ["ied", "y"],
    ["ier", "y"],
    ["iest", "y"]
  ];
  function baseForms(word, lex2) {
    const out = [];
    if (lex2.set.has(word)) return [word];
    for (const [suf, rep] of RULES) {
      if (word.length > suf.length + 1 && word.endsWith(suf)) {
        const b = word.slice(0, -suf.length) + rep;
        if (lex2.set.has(b) && !out.includes(b)) out.push(b);
        const m = /([bcdfgklmnprstvz])\1$/.exec(word.slice(0, -suf.length));
        if (m && rep === "") {
          const b2 = word.slice(0, -suf.length - 1);
          if (lex2.set.has(b2) && !out.includes(b2)) out.push(b2);
        }
      }
    }
    return out;
  }
  function prefixSuggestions(prefix, lex2, limit = 8) {
    const p = normalize(prefix);
    if (!p) return [];
    let lo = 0, hi = lex2.words.length;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      if (lex2.words[mid] < p) lo = mid + 1;
      else hi = mid;
    }
    const found = [];
    for (let i = lo; i < lex2.words.length && lex2.words[i].startsWith(p) && found.length < 400; i++) found.push(lex2.words[i]);
    return found.sort((a, b) => lex2.freq.get(b) - lex2.freq.get(a) || a.length - b.length || (a < b ? -1 : 1)).slice(0, limit);
  }
  function soundKey(word) {
    let w = normalize(word).replace(/[^a-z]/g, "");
    if (!w) return "";
    w = w.replace(/^kn|^gn|^pn|^wr/, (m) => m[1]).replace(/ph/g, "f").replace(new RegExp("(?<=[ao]u)gh$"), "f").replace(/gh(?=t|$)/g, "").replace(/ck/g, "k").replace(/q/g, "k").replace(/x/g, "ks").replace(/c(?=[eiy])/g, "s").replace(/c/g, "k").replace(/dg(?=[eiy])/g, "j").replace(/sch/g, "sk").replace(/sh/g, "x").replace(/tch/g, "x").replace(/ch/g, "x").replace(/th/g, "0").replace(/z/g, "s").replace(/wh/g, "w").replace(/y$/, "e");
    const first = w[0];
    const rest = w.slice(1).replace(/[aeiouyhw]/g, "");
    return (/[aeiou]/.test(first) ? "A" : first) + rest.replace(/(.)\1+/g, "$1");
  }
  function editDistance(a, b, max = 3) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const prev2 = new Array(b.length + 1), prev = new Array(b.length + 1), cur = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      cur[0] = i;
      let best = cur[0];
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v;
        if (v < best) best = v;
      }
      if (best > max) return max + 1;
      for (let j = 0; j <= b.length; j++) {
        prev2[j] = prev[j];
        prev[j] = cur[j];
      }
    }
    return prev[b.length];
  }
  var soundIndex = null;
  function buildSoundIndex(lex2) {
    const idx = /* @__PURE__ */ new Map();
    for (const w of lex2.words) {
      if (w.includes(" ")) continue;
      const k = soundKey(w);
      if (!idx.has(k)) idx.set(k, []);
      idx.get(k).push(w);
    }
    return idx;
  }
  function corrections(typed, lex2, limit = 6) {
    const w = normalize(typed).replace(/\s+/g, " ");
    if (!w || lex2.set.has(w)) return [];
    if (!soundIndex || soundIndex.lex !== lex2) {
      soundIndex = buildSoundIndex(lex2);
      soundIndex.lex = lex2;
    }
    const max = w.length <= 4 ? 1 : w.length <= 7 ? 2 : 3;
    const scored = /* @__PURE__ */ new Map();
    const consider = (cand, bonus) => {
      const d = editDistance(w, cand, max + 1);
      if (d > max + (bonus ? 1 : 0)) return;
      const f = Math.log1p(lex2.freq.get(cand) || 0);
      const score = d * 3 - bonus - f * 0.6 - (cand[0] === w[0] ? 0.5 : 0);
      if (!scored.has(cand) || scored.get(cand) > score) scored.set(cand, score);
    };
    for (const cand of soundIndex.get(soundKey(w)) || []) consider(cand, 4);
    for (const cand of lex2.words) {
      if (cand.includes(" ") !== w.includes(" ")) continue;
      if (Math.abs(cand.length - w.length) > max) continue;
      consider(cand, 0);
    }
    return [...scored.entries()].sort((a, b) => a[1] - b[1]).slice(0, limit).map(([c]) => c);
  }
  var SOUND = {
    AA: "ah",
    AE: "a",
    AH: "uh",
    AO: "aw",
    AW: "ow",
    AY: "eye",
    EH: "eh",
    ER: "ur",
    EY: "ay",
    IH: "ih",
    IY: "ee",
    OW: "oh",
    OY: "oy",
    UH: "uu",
    UW: "oo",
    B: "b",
    CH: "ch",
    D: "d",
    DH: "th",
    F: "f",
    G: "g",
    HH: "h",
    JH: "j",
    K: "k",
    L: "l",
    M: "m",
    N: "n",
    NG: "ng",
    P: "p",
    R: "r",
    S: "s",
    SH: "sh",
    T: "t",
    TH: "th",
    V: "v",
    W: "w",
    Y: "y",
    Z: "z",
    ZH: "zh"
  };
  function respell(arpabet) {
    if (!arpabet) return "";
    const ph = arpabet.split(" ");
    const syl = [];
    let cur = { onset: [], vowel: null, stress: false, coda: [] };
    for (const p of ph) {
      const m = /^([A-Z]+)(\d)?$/.exec(p);
      if (!m) continue;
      if (m[2] !== void 0) {
        if (cur.vowel) {
          syl.push(cur);
          cur = { onset: cur.coda.splice(Math.max(0, cur.coda.length - 1)), vowel: null, stress: false, coda: [] };
        }
        cur.vowel = m[1];
        cur.stress = m[2] === "1";
      } else (cur.vowel ? cur.coda : cur.onset).push(m[1]);
    }
    if (cur.vowel) syl.push(cur);
    else if (syl.length) syl.at(-1).coda.push(...cur.onset);
    const parts = syl.map((s) => {
      const t = [...s.onset, s.vowel, ...s.coda].map((x) => SOUND[x] || "").join("");
      return s.stress && syl.length > 1 ? t.toUpperCase() : t;
    });
    return syl.length === 1 ? parts[0].toUpperCase() : parts.join("-");
  }

  // js/creative.js
  function rhymeKey(arpabet) {
    if (!arpabet) return null;
    const p = arpabet.split(" ");
    let i = p.map((x) => /[12]$/.test(x)).lastIndexOf(true);
    if (i < 0) i = p.map((x) => /0$/.test(x)).lastIndexOf(true);
    return i < 0 ? null : p.slice(i).map((x) => x.replace(/\d/g, "")).join(" ");
  }
  var syllableCount = (arpabet) => arpabet ? arpabet.split(" ").filter((x) => /\d$/.test(x)).length : 0;
  var FAMILY = {
    P: "stop",
    B: "stop",
    T: "stop",
    D: "stop",
    K: "stop",
    G: "stop",
    M: "nasal",
    N: "nasal",
    NG: "nasal",
    F: "hiss",
    V: "hiss",
    TH: "hiss",
    DH: "hiss",
    S: "hiss",
    Z: "hiss",
    SH: "hiss",
    ZH: "hiss",
    CH: "hiss",
    JH: "hiss",
    L: "liquid",
    R: "liquid",
    W: "glide",
    Y: "glide",
    HH: "glide"
  };
  var VOWEL = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)$/;
  function nearKey(key) {
    const [v, ...tail] = key.split(" ");
    return v + "|" + tail.map((x) => VOWEL.test(x) ? x : FAMILY[x] || x).join(" ");
  }
  function findRhymes(word, pron, index, syllables, limit = 60) {
    const key = rhymeKey(pron);
    if (!key) return { key: null, exact: [], near: [] };
    const exact = (index[key] || []).filter((w) => w !== word).slice(0, limit);
    const nk = nearKey(key), vowel = key.split(" ")[0], tailLen = key.split(" ").length;
    const near = [];
    for (const [k, words] of Object.entries(index)) {
      if (k === key || !k.startsWith(vowel + " ") && k !== vowel) continue;
      const len = k.split(" ").length;
      if (nearKey(k) === nk || Math.abs(len - tailLen) === 1 && (k.startsWith(key) || key.startsWith(k))) near.push(...words.slice(0, 6));
      if (near.length > limit * 2) break;
    }
    const withSyl = (ws) => ws.map((w) => ({ w, n: syllables[w] || null }));
    return { key, exact: withSyl(exact), near: withSyl([...new Set(near)].filter((w) => w !== word).slice(0, limit)) };
  }
  var WORD_QUESTIONS = [
    "What could exist in {w} that cannot survive in {opp}?",
    "If {w} and {opp} met, what would they argue about?",
    "Who would miss {w} most if it disappeared tomorrow?",
    "What does {w} sound like at three in the morning?",
    "Where in your town could someone find {w} without looking for it?",
    "What would {w} say if it could write you a letter?",
    "What is the smallest {part} of {w}, and why does it matter?",
    "Which {kind} would you choose to describe {w} to someone who has never known it?",
    "How is {w} a kind of {big}, and how is it different from every other kind?",
    "What does {w} smell, taste or feel like? Use one {sense} word.",
    "What memory comes back when you think of {w}?",
    "If {w} were a place, who would live there?",
    "What is {w} hiding?",
    "What changes when {w} turns into {opp}?",
    "Describe {w} without using the word itself.",
    "What would a child notice about {w} that an adult would miss?",
    "What colour is {w}, and why that colour?",
    "What promise could {w} make, and could it keep it?"
  ];
  var GENERAL_QUESTIONS = [
    "What is something you believed as a child that you still half-believe?",
    "What sound always makes you stop and listen?",
    "Which room in your home holds the most stories?",
    "What would you say to yourself one year ago?",
    "What is a small thing that feels enormous to you?",
    "Who taught you something without meaning to?",
    "What place do you go to in your mind when you need courage?",
    "What would the weather be if it matched your mood today?",
    "Which object near you has travelled the farthest?",
    "What is a question you are afraid to ask out loud?",
    "What makes a promise worth keeping?",
    "What would change if everyone told the truth for one day?",
    "Which ordinary moment from this week deserves a song?",
    "What does home sound like?",
    "What is the bravest thing a quiet person can do?",
    "If your shadow could speak, what would it ask you?"
  ];
  var PROMPTS = [
    "Write the first line of a letter that is never sent.",
    "Describe a room using only sounds.",
    'Begin with: "Nobody noticed when\u2026"',
    'Write four lines where every line ends with a word that rhymes with "{rhyme}".',
    "Tell a story in exactly six words about {theme}.",
    "Describe {theme} as if it were weather.",
    "Write about a door you have never opened.",
    "Give an object in your bag a secret life.",
    "Start with the last moment of a story and work backwards.",
    "Write a list of five things {theme} would never say.",
    "Describe a friend using only things from nature.",
    "Write about the moment just before everything changed.",
    "Turn a school day into a journey through an unknown land.",
    'Write a chorus line that uses the word "{word}".',
    "Describe the same street at noon and at midnight.",
    "Write what the moon would write in its diary."
  ];
  var THEMES = [
    "love",
    "happiness",
    "sadness",
    "anger",
    "fear",
    "hope",
    "courage",
    "loneliness",
    "darkness",
    "mystery",
    "calm",
    "wonder",
    "longing",
    "freedom",
    "light",
    "dreams"
  ];
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s ^= s << 13;
      s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5;
      s >>>= 0;
      return s / 4294967296;
    };
  }
  var pick = (arr, r) => arr[Math.floor(r() * arr.length)];
  function fill(t, v) {
    const needs = [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    if (needs.some((k) => !v[k])) return null;
    return t.replace(/\{(\w+)\}/g, (_, k) => v[k]);
  }
  function wordQuestions(word, entry, senseWords, r = Math.random, count = 3) {
    const s = (entry == null ? void 0 : entry.s) || [];
    const first = (key) => s.flatMap((x) => {
      var _a;
      return key === "ant" ? x.ant : ((_a = x.rel) == null ? void 0 : _a[key]) || [];
    }).find((w) => !w.includes(" "));
    const vals = { w: word, opp: first("ant"), big: first("broader"), part: first("parts"), kind: first("kinds"), sense: senseWords.length ? pick(senseWords, r) : null };
    const usable = WORD_QUESTIONS.map((t) => fill(t, vals)).filter(Boolean);
    const out = [];
    while (out.length < Math.min(count, usable.length)) {
      const q = pick(usable, r);
      if (!out.includes(q)) out.push(q);
    }
    return out;
  }
  function inspiration(pool, rhymeWord, r = Math.random) {
    const word = pick(pool, r), theme = pick(THEMES, r);
    const prompt = fill(pick(PROMPTS, r), { theme, word, rhyme: rhymeWord || word }) || "Write about a door you have never opened.";
    return { word, theme, question: pick(GENERAL_QUESTIONS, r), prompt };
  }

  // js/student.js
  var FALLBACK_HIDE = [
    "fuck",
    "fucking",
    "fucker",
    "motherfucker",
    "shit",
    "shitty",
    "bullshit",
    "cunt",
    "twat",
    "bitch",
    "slut",
    "whore",
    "dildo",
    "porn",
    "porno",
    "pussy",
    "titty",
    "cocksucker",
    "asshole",
    "arsehole"
  ];
  var text = (w) => typeof w === "string" ? w : w == null ? void 0 : w.w;
  function studentFilter(data) {
    const hide = new Set((data == null ? void 0 : data.hide) ? Object.keys(data.hide) : FALLBACK_HIDE);
    const quiet = new Set((data == null ? void 0 : data.quiet) || []);
    const senses = (data == null ? void 0 : data.senses) || {};
    const okChip = (w) => !hide.has(text(w));
    const okSuggest = (w) => okChip(w) && !quiet.has(text(w));
    const cleanSense = (s) => ({
      ...s,
      syn: (s.syn || []).filter(okChip),
      ant: (s.ant || []).filter(okChip),
      rel: Object.fromEntries(Object.entries(s.rel || {}).map(([k, v]) => [k, v.filter(okChip)]).filter(([, v]) => v.length))
    });
    return {
      loaded: !!(data == null ? void 0 : data.hide),
      hidden: (w) => hide.has(w),
      quiet: (w) => quiet.has(w),
      okChip,
      okSuggest,
      chips: (list) => (list || []).filter(okChip),
      suggestions: (list) => (list || []).filter(okSuggest),
      /** What a student sees for one entry: hidden senses removed, hidden words removed from every word list. */
      entry(word, e) {
        var _a;
        if (hide.has(word)) return { entry: { s: [] }, hiddenSenses: ((_a = e == null ? void 0 : e.s) == null ? void 0 : _a.length) || 0, blocked: true };
        if (!e) return { entry: e, hiddenSenses: 0, blocked: false };
        const drop = new Set(Object.hasOwn(senses, word) ? senses[word] : []);
        const keep = e.s.filter((_, i) => !drop.has(i));
        const out = { ...e, s: keep.map(cleanSense) };
        if (e.h) out.h = e.h.filter(okChip);
        return { entry: out, hiddenSenses: e.s.length - keep.length, blocked: e.s.length > 0 && keep.length === 0 };
      }
    };
  }
  var enc = new TextEncoder();
  var hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  var PIN_RULE = /^\d{4,8}$/;
  async function hashPin(pin, saltHex) {
    const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
    const key = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveBits"]);
    return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 15e4, hash: "SHA-256" }, key, 256));
  }
  async function makePinRecord(pin) {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    return { v: 1, salt, hash: await hashPin(pin, salt) };
  }
  async function checkPin(pin, record) {
    if (!(record == null ? void 0 : record.salt) || !(record == null ? void 0 : record.hash) || !PIN_RULE.test(pin)) return false;
    const h = await hashPin(pin, record.salt);
    let diff = h.length ^ record.hash.length;
    for (let i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ record.hash.charCodeAt(i);
    return diff === 0;
  }

  // js/app.js
  var $ = (id) => document.getElementById(id);
  var view = $("view");
  var root = document.documentElement;
  var lex = null;
  var shards = /* @__PURE__ */ new Map();
  var cache = {};
  var store = {
    get(k, d) {
      var _a;
      try {
        return (_a = localStorage.getItem("wh." + k)) != null ? _a : d;
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem("wh." + k, v);
      } catch (e) {
      }
    }
  };
  var THEME_ORDER = ["auto", "light", "dark"];
  function applySettings() {
    const t = store.get("theme", "auto");
    if (t === "auto") delete root.dataset.theme;
    else root.dataset.theme = t;
    root.style.setProperty("--size", store.get("size", "20") + "px");
    root.classList.toggle("wide", store.get("wide", "0") === "1");
    document.querySelectorAll('[data-setting="theme"]').forEach((b) => b.querySelector("span").textContent = t[0].toUpperCase() + t.slice(1));
    document.querySelectorAll('[data-setting="wide"]').forEach((b) => b.setAttribute("aria-pressed", String(store.get("wide", "0") === "1")));
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-setting]");
    if (!b) return;
    const k = b.dataset.setting;
    if (k === "theme") {
      const t = store.get("theme", "auto");
      store.set("theme", THEME_ORDER[(THEME_ORDER.indexOf(t) + 1) % 3]);
    }
    if (k === "bigger") store.set("size", Math.min(32, +store.get("size", "20") + 2));
    if (k === "smaller") store.set("size", Math.max(16, +store.get("size", "20") - 2));
    if (k === "wide") store.set("wide", store.get("wide", "0") === "1" ? "0" : "1");
    applySettings();
  });
  applySettings();
  var collection = {
    all() {
      try {
        return JSON.parse(store.get("collection", "[]"));
      } catch (e) {
        return [];
      }
    },
    save(list) {
      store.set("collection", JSON.stringify(list));
    },
    has(word) {
      return this.all().some((x) => x.word === word);
    },
    toggle(word, note = "") {
      const list = this.all();
      const i = list.findIndex((x) => x.word === word);
      if (i >= 0) list.splice(i, 1);
      else list.unshift({ word, note, saved: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) });
      this.save(list);
      return i < 0;
    },
    setNote(word, note) {
      const list = this.all();
      const x = list.find((y) => y.word === word);
      if (x) {
        x.note = note;
        this.save(list);
      }
    }
  };
  var getJSON = (url) => cache[url] || (cache[url] = fetch(url).then((r) => r.ok ? r.json() : null).catch(() => null));
  function loadShard(word) {
    const k = shardKey(word);
    if (!shards.has(k)) shards.set(k, fetch("data/shards/".concat(k, ".json")).then((r) => r.ok ? r.json() : {}).catch(() => ({})));
    return shards.get(k);
  }
  var entryFor = async (word) => (await loadShard(word))[word];
  var SM = studentFilter(null);
  var smReady = getJSON("data/sensitive.json").then((d) => {
    if (d == null ? void 0 : d.hide) SM = studentFilter(d);
  });
  var studentOn = () => store.get("student", "1") !== "0";
  var forStudent = (list, kind = "suggest") => !studentOn() ? list : kind === "chip" ? SM.chips(list) : SM.suggestions(list);
  var el = (tag, cls, text2) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text2 != null) n.textContent = text2;
    return n;
  };
  var go = (hash) => {
    if (location.hash === hash) route();
    else location.hash = hash;
  };
  var wordLink = (w) => "#/w/".concat(encodeURIComponent(w));
  function chips(label, words, cls, hint) {
    const row = el("div", "rel " + cls);
    if (label) row.append(el("span", "rel-label", label));
    for (const w of words) {
      const text2 = typeof w === "string" ? w : w.w;
      const b = el("a", "chip", text2);
      b.href = wordLink(text2);
      if (typeof w === "object" && w.n) {
        const s = el("span", "syl", String(w.n));
        s.title = "".concat(w.n, " syllable").concat(w.n > 1 ? "s" : "");
        b.append(s);
      }
      row.append(b);
    }
    if (hint) row.title = hint;
    return row;
  }
  function tappable(text2) {
    const frag = document.createDocumentFragment();
    for (const part of String(text2).split(/([A-Za-z][A-Za-z'-]*)/)) {
      if (/^[A-Za-z]/.test(part)) {
        const a = el("a", "w", part);
        a.href = wordLink(part.toLowerCase());
        frag.append(a);
      } else if (part) frag.append(part);
    }
    return frag;
  }
  function speak(word) {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(word);
    u.lang = "en-US";
    u.rate = 0.8;
    speechSynthesis.speak(u);
  }
  function backBar(title) {
    const bar = el("div", "backbar");
    const a = el("a", "back", "\u2190 Menu");
    a.href = "#/";
    bar.append(a);
    if (title) bar.append(el("h1", "page-title", title));
    return bar;
  }
  function searchBox(onPick, placeholder = "Type a word\u2026", autofocus = false) {
    const wrap = el("div", "searchwrap");
    const form = el("form", "search");
    form.setAttribute("role", "search");
    form.autocomplete = "off";
    const id = "q" + Math.random().toString(36).slice(2, 7);
    const label = el("label", "visually-hidden", "Type a word");
    label.htmlFor = id;
    const q = el("input");
    Object.assign(q, { id, type: "search", placeholder, spellcheck: false });
    q.setAttribute("autocapitalize", "none");
    q.setAttribute("autocorrect", "off");
    q.setAttribute("aria-autocomplete", "list");
    const btn = el("button", "go", "Look up");
    btn.type = "submit";
    const list = el("ul", "suggest");
    list.setAttribute("role", "listbox");
    list.hidden = true;
    list.id = id + "l";
    q.setAttribute("aria-controls", list.id);
    let active = -1;
    const render = (items) => {
      list.replaceChildren(...items.map((w, i) => {
        const li = el("li", null, w);
        li.id = "".concat(id, "o").concat(i);
        li.setAttribute("role", "option");
        li.onmousedown = (e) => e.preventDefault();
        li.onclick = () => onPick(w);
        return li;
      }));
      list.hidden = !items.length;
      active = -1;
    };
    q.addEventListener("input", () => lex && render(studentOn() ? SM.suggestions(prefixSuggestions(q.value, lex, 24)).slice(0, 8) : prefixSuggestions(q.value, lex, 8)));
    q.addEventListener("keydown", (e) => {
      const items = [...list.children];
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!items.length) return;
        active = (active + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items.forEach((li, j) => li.setAttribute("aria-selected", String(j === active)));
        q.setAttribute("aria-activedescendant", items[active].id);
      } else if (e.key === "Escape") render([]);
      else if (e.key === "Enter" && active >= 0) {
        e.preventDefault();
        onPick(items[active].textContent);
      }
    });
    form.onsubmit = (e) => {
      e.preventDefault();
      onPick(q.value);
    };
    form.append(label, q, btn);
    wrap.append(form, list);
    if (autofocus) setTimeout(() => q.focus(), 0);
    return wrap;
  }
  var lookupHash = (tab) => (w) => {
    const t = normalize(w);
    if (t) go("#/w/".concat(encodeURIComponent(t)).concat(tab ? "/" + tab : ""));
  };
  var MENU = [
    ["inspire", "Inspire me", "A surprising word, a question and a prompt to start you writing.", "\u2726"],
    ["block", "Writer's block", "Opposites, senses, images and questions to find a new direction.", "\u270E"],
    ["rhymes", "Rhyming dictionary", "Exact and near rhymes with syllable counts.", "\u266A"],
    ["moods", "Moods and emotions", "Words for love, fear, hope, darkness, courage and more.", "\u2764"],
    ["synonyms", "Synonyms and antonyms", "Words that mean the same, and their opposites.", "\u21C4"],
    ["sounds", "Homonyms and homophones", "Same spelling, different meaning; same sound, different spelling.", "\u25CE"],
    ["collection", "My word collection", "Words and ideas you saved, kept privately on this device.", "\u2605"]
  ];
  function home() {
    const page = el("div", "home");
    const hero = el("figure", "hero");
    const pic = el("picture");
    for (const [t, f] of [["image/avif", "hero.avif"], ["image/webp", "hero.webp"]]) {
      const s = el("source");
      s.type = t;
      s.srcset = f;
      pic.append(s);
    }
    const img = el("img");
    Object.assign(img, { src: "hero.jpg", alt: "Four teenage friends laughing together on a navy velvet sofa in a bright, modern living room, sharing ideas: one holds a tablet showing a colour mood board, one types on a laptop, one writes in a notebook, and one points at her page.", width: 960, height: 540, decoding: "async" });
    pic.append(img);
    hero.append(pic);
    const sub = el("p", "subtitle", "Find your words. Unlock your imagination.");
    const grid = el("nav", "menu");
    grid.setAttribute("aria-label", "Tools");
    for (const [key, title, text2, icon] of MENU) {
      const a = el("a", "menu-card");
      a.href = "#/" + key;
      const i = el("span", "menu-icon", icon);
      i.setAttribute("aria-hidden", "true");
      const t = el("span", "menu-text");
      t.append(el("strong", null, title), el("span", null, text2));
      a.append(i, t);
      grid.append(a);
    }
    const settings = el("section", "settings card");
    settings.append(el("h2", null, "Settings and accessibility"));
    const row = el("div", "tools");
    row.innerHTML = '<button type="button" class="tool" data-setting="theme" >\u25D0 <span>Auto</span><span class="visually-hidden"> colour mode: switch light, dark or automatic</span></button>\n    <button type="button" class="tool" data-setting="bigger" aria-label="A+ bigger letters">A+</button>\n    <button type="button" class="tool" data-setting="smaller" aria-label="A\u2212 smaller letters">A\u2212</button>\n    <button type="button" class="tool" data-setting="wide" aria-pressed="false" aria-label="a b c: wider letter spacing">a b c</button>\n    <button type="button" class="tool" id="offline">Save all words for offline use</button>';
    settings.append(row, studentSettings());
    page.append(el("h1", "visually-hidden", "SoulLex \u2014 The Inspirational Dictionary"), hero, sub, searchBox(lookupHash(""), "Type a word\u2026"), el("p", "status", lex ? "".concat(lex.words.length.toLocaleString(), " words ready.") : "Loading words\u2026"), grid, settings);
    return page;
  }
  var PIN_KEY = "studentPin";
  var FAIL_KEY = "pinFails";
  var LOCK_KEY = "pinLockUntil";
  function studentSettings() {
    const box = el("div", "student");
    const on = studentOn();
    const b = el("button", "tool student-toggle");
    b.type = "button";
    b.id = "student-toggle";
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", "student-panel");
    b.textContent = "Student Mode: ".concat(on ? "On" : "Off");
    const info = el("p", "small", on ? "On: vulgar words, slurs and explicit sexual terms are hidden. Adults can turn this off with a PIN." : "Off: every word and meaning is shown. Tap to turn Student Mode back on.");
    const panel = el("div", "student-panel");
    panel.id = "student-panel";
    panel.hidden = true;
    b.onclick = () => {
      var _a;
      if (!studentOn()) {
        store.set("student", "1");
        route();
        return;
      }
      panel.hidden = !panel.hidden;
      b.setAttribute("aria-expanded", String(!panel.hidden));
      if (!panel.hidden) {
        panel.replaceChildren(adultGate());
        (_a = panel.querySelector("input")) == null ? void 0 : _a.focus();
      }
    };
    box.append(b, info, panel);
    return box;
  }
  function adultGate() {
    let rec = null;
    try {
      rec = JSON.parse(store.get(PIN_KEY, "null"));
    } catch (e) {
      rec = null;
    }
    const form = el("form", "adult-gate");
    form.noValidate = true;
    const field = (label, id, auto) => {
      const l = el("label", "gate-field");
      l.htmlFor = id;
      l.append(el("span", null, label));
      const i = el("input");
      Object.assign(i, { id, type: "password", inputMode: "numeric", autocomplete: auto, maxLength: 8 });
      i.setAttribute("pattern", "[0-9]*");
      l.append(i);
      return [l, i];
    };
    form.append(
      el("h3", null, "For parents, teachers and other adults"),
      el("p", "small", rec ? "Type the adult PIN for this device to turn Student Mode off." : "Student Mode protects students. To turn it off, confirm you are an adult and create a PIN (4 to 8 digits). It is stored only on this device; no account is used and nothing is sent anywhere.")
    );
    const adultL = el("label", "gate-check");
    const adult = el("input");
    adult.type = "checkbox";
    adult.id = "sm-adult";
    adultL.htmlFor = "sm-adult";
    adultL.append(adult, el("span", null, " I am an adult (18 or older) and I choose to turn Student Mode off on this device."));
    form.append(adultL);
    const [l1, p1] = field(rec ? "Adult PIN" : "Create an adult PIN (4\u20138 digits)", "sm-pin", rec ? "current-password" : "new-password");
    form.append(l1);
    let p2 = null;
    if (!rec) {
      const [l2, i2] = field("Type the PIN again", "sm-pin2", "new-password");
      p2 = i2;
      form.append(l2);
    }
    const msg = el("p", "gate-msg");
    msg.setAttribute("role", "status");
    const row = el("div", "actions");
    const ok = el("button", "button gold", "Turn Student Mode off");
    ok.type = "submit";
    ok.id = "sm-confirm";
    const cancel = el("button", "button outline", "Cancel");
    cancel.type = "button";
    cancel.onclick = () => {
      var _a;
      const p = form.closest(".student-panel");
      p.hidden = true;
      (_a = $("student-toggle")) == null ? void 0 : _a.setAttribute("aria-expanded", "false");
    };
    row.append(ok, cancel);
    form.append(row, msg);
    if (rec) form.append(el("p", "small", "Forgot the PIN? Clearing this app\u2019s site data in the browser or phone settings resets SoulLex to Student Mode on with no PIN (saved words are cleared too)."));
    form.onsubmit = async (ev) => {
      var _a;
      ev.preventDefault();
      const lock = +store.get(LOCK_KEY, "0");
      if (Date.now() < lock) {
        msg.textContent = "Too many tries. Please wait ".concat(Math.ceil((lock - Date.now()) / 6e4), " minute(s).");
        return;
      }
      if (!adult.checked) {
        msg.textContent = "Please confirm that you are an adult.";
        adult.focus();
        return;
      }
      const pin = p1.value.trim();
      if (!PIN_RULE.test(pin)) {
        msg.textContent = "The PIN must be 4 to 8 digits.";
        p1.focus();
        return;
      }
      if (!((_a = globalThis.crypto) == null ? void 0 : _a.subtle)) {
        msg.textContent = "This browser cannot protect a PIN here, so Student Mode stays on.";
        return;
      }
      if (!rec) {
        if (p2.value.trim() !== pin) {
          msg.textContent = "The two PINs do not match.";
          p2.focus();
          return;
        }
        store.set(PIN_KEY, JSON.stringify(await makePinRecord(pin)));
      } else if (!await checkPin(pin, rec)) {
        const fails = +store.get(FAIL_KEY, "0") + 1;
        store.set(FAIL_KEY, String(fails));
        if (fails >= 5) {
          store.set(LOCK_KEY, String(Date.now() + 5 * 6e4));
          store.set(FAIL_KEY, "0");
        }
        msg.textContent = fails >= 5 ? "Too many tries. Please wait 5 minutes." : "That PIN is not right.";
        p1.value = "";
        p1.focus();
        return;
      }
      store.set(FAIL_KEY, "0");
      store.set("student", "0");
      route();
    };
    return form;
  }
  async function wordPage(raw, tab = "meanings") {
    const typed = normalize(raw);
    const page = el("div", "wordpage");
    page.append(backBar(""), searchBox(lookupHash(tab === "meanings" ? "" : tab), typed));
    const forms = baseForms(typed, lex);
    if (!forms.length) {
      page.append(correctionCard(typed, tab));
      return page;
    }
    const word = forms[0];
    let e = await entryFor(word) || { s: [] }, hiddenSenses = 0;
    if (studentOn()) {
      const f = SM.entry(word, e);
      if (f.blocked || SM.hidden(typed)) {
        page.replaceChildren(backBar(""), searchBox(lookupHash(""), "Type a word\u2026"), studentNotice());
        return page;
      }
      e = f.entry;
      hiddenSenses = f.hiddenSenses;
    }
    if (word !== typed) page.append(el("p", "note", "\u201C".concat(typed, "\u201D is a form of \u201C").concat(forms.join("\u201D, \u201C"), "\u201D.")));
    const card = el("article", "card entry");
    const head = el("div", "headword");
    head.append(el("h1", null, word));
    if (e.p) head.append(el("span", "say", "Say it: ".concat(respell(e.p), " \xB7 ").concat(syllableCount(e.p), " syllable").concat(syllableCount(e.p) === 1 ? "" : "s")));
    const actions = el("div", "head-actions");
    if ("speechSynthesis" in window) {
      const b = el("button", "pill", "\u{1F50A} Hear it");
      b.type = "button";
      b.onclick = () => speak(word);
      actions.append(b);
    }
    const star = el("button", "pill save");
    star.type = "button";
    const paint = () => {
      const on = collection.has(word);
      star.textContent = on ? "\u2605 Saved" : "\u2606 Save word";
      star.setAttribute("aria-pressed", String(on));
    };
    star.onclick = () => {
      collection.toggle(word);
      paint();
    };
    paint();
    actions.append(star);
    head.append(actions);
    card.append(head);
    const TABS = [["meanings", "Meanings"], ["rhymes", "Rhymes"], ["ideas", "Ideas"], ["block", "Writer's block"]];
    const tabs = el("div", "tabs");
    tabs.setAttribute("role", "tablist");
    for (const [k, label] of TABS) {
      const a = el("a", "tab", label);
      a.href = "#/w/".concat(encodeURIComponent(word)).concat(k === "meanings" ? "" : "/" + k);
      a.setAttribute("role", "tab");
      a.setAttribute("aria-selected", String(k === tab));
      tabs.append(a);
    }
    card.append(tabs);
    const body = el("div", "tabpanel");
    body.setAttribute("role", "tabpanel");
    body.append(el("h2", "visually-hidden", (TABS.find(([k]) => k === tab) || TABS[0])[1]));
    if (tab === "rhymes") body.append(await rhymePanel(word, e));
    else if (tab === "ideas") body.append(ideasPanel(word, e));
    else if (tab === "block") body.append(await blockPanel(word, e));
    else body.append(meaningsPanel(word, e, hiddenSenses));
    card.append(body);
    page.append(card);
    return page;
  }
  function studentNotice() {
    const card = el("article", "card student-notice");
    card.append(
      el("h1", null, "Not shown in Student Mode"),
      el("p", null, "SoulLex hides vulgar words, slurs and explicit sexual terms while Student Mode is on. Try another word, or explore one of the tools below."),
      el("p", "small", "A parent, teacher or other adult can change Student Mode in Settings on the main menu.")
    );
    const row = el("div", "actions");
    for (const [href, label] of [["#/inspire", "Inspire me"], ["#/moods", "Moods and emotions"], ["#/", "Main menu"]]) {
      const a = el("a", "button outline", label);
      a.href = href;
      row.append(a);
    }
    card.append(row);
    return card;
  }
  function meaningsPanel(word, e, hiddenSenses = 0) {
    var _a;
    const box = el("div");
    if (hiddenSenses) box.append(el("p", "note student-hidden", "Student Mode: ".concat(hiddenSenses === 1 ? "one meaning of this word is" : "".concat(hiddenSenses, " meanings of this word are"), " not shown.")));
    if (e.s.length) {
      const h = el("h3", null, "Meanings");
      h.append(el("span", "count", e.s.length === 1 ? "1 meaning" : "".concat(e.s.length, " different meanings")));
      box.append(h);
      const ol = el("ol", "meanings");
      for (const s of e.s) {
        const li = el("li", "meaning");
        const mh = el("div", "meaning-head");
        mh.append(el("span", "tag", s.pos));
        if (s.topic) mh.append(el("span", "tag", s.topic));
        li.append(mh);
        const d = el("p", "def");
        d.append(tappable(s.def));
        li.append(d);
        for (const x of s.ex) {
          const p = el("p", "example");
          p.append("Example: ", tappable(x));
          li.append(p);
        }
        if (s.syn.length) li.append(chips("Same meaning:", s.syn, "syn"));
        if (s.ant.length) li.append(chips("Opposite:", s.ant, "ant"));
        ol.append(li);
      }
      box.append(ol);
      const groups = new Set(e.s.map((s) => s.pos + "|" + s.topic));
      if (e.s.length > 1 && groups.size > 1) {
        box.append(
          el("h3", null, "Homonyms: same spelling, different meaning"),
          el("p", "empty", "\u201C".concat(word, "\u201D is spelled the same for ").concat(e.s.length, " meanings above, in ").concat(groups.size, " different groups. Each one is numbered separately."))
        );
      }
    } else box.append(el("p", "empty", "This is a common word. WordNet does not define small words like this, but its sound-alike words are below."));
    if ((_a = e.h) == null ? void 0 : _a.length) {
      box.append(el("h3", null, "Homophones: sounds the same, spelled differently"), chips("", e.h, "hom"));
    }
    return box;
  }
  async function rhymePanel(word, e) {
    const box = el("div");
    if (!e.p) {
      box.append(el("p", "empty", "No pronunciation is recorded for this word, so rhymes cannot be found."));
      return box;
    }
    const [index, syl] = await Promise.all([getJSON("data/rhymes.json"), getJSON("data/syllables.json")]);
    const r = findRhymes(word, e.p, index || {}, syl || {});
    r.exact = forStudent(r.exact);
    r.near = forStudent(r.near);
    box.append(el("p", "empty", "Rhymes with the sound \u201C".concat(respell(e.p.split(" ").slice(e.p.split(" ").length - r.key.split(" ").length).join(" ")), "\u201D. The small number is the syllable count.")));
    box.append(el("h3", null, "Exact rhymes (".concat(r.exact.length, ")")));
    box.append(r.exact.length ? chips("", r.exact, "rhyme") : el("p", "empty", "No exact rhymes in this dictionary. Try the near rhymes."));
    box.append(el("h3", null, "Near rhymes (".concat(r.near.length, ")")));
    box.append(r.near.length ? chips("", r.near, "near") : el("p", "empty", "No near rhymes found."));
    return box;
  }
  function ideasPanel(word, e) {
    const box = el("div");
    const gather = (key) => [...new Set(e.s.flatMap((s) => {
      var _a;
      return ((_a = s.rel) == null ? void 0 : _a[key]) || [];
    }))].slice(0, 16);
    const groups = [["Bigger ideas", "broader"], ["Kinds and examples", "kinds"], ["Parts", "parts"], ["Part of", "partof"], ["Related words", "linked"], ["Similar", "similar"]];
    let any = false;
    box.append(el("p", "empty", "Follow a connection: tap any word to explore it next."));
    for (const [label, key] of groups) {
      const ws = gather(key);
      if (ws.length) {
        any = true;
        box.append(el("h3", null, label), chips("", ws, "idea"));
      }
    }
    const opp = [...new Set(e.s.flatMap((s) => s.ant))];
    if (opp.length) {
      any = true;
      box.append(el("h3", null, "Opposite directions"), chips("", opp, "ant"));
    }
    if (!any) box.append(el("p", "empty", "WordNet lists no connections for this word. Try one of its synonyms."));
    return box;
  }
  async function blockPanel(word, e) {
    const box = el("div");
    const c = await getJSON("data/creative.json");
    const senseWords = forStudent(Object.values((c == null ? void 0 : c.senses) || {}).flat());
    const r = rng(hashCode(word + (/* @__PURE__ */ new Date()).toDateString()));
    const qs = wordQuestions(word, e, senseWords, r, 3);
    box.append(el("h3", null, "Questions to explore"));
    const ul = el("ul", "questions");
    for (const q of qs) {
      const li = el("li");
      li.append(tappable(q));
      ul.append(li);
    }
    box.append(ul);
    const opp = [...new Set(e.s.flatMap((s) => s.ant))];
    const kinds = [...new Set(e.s.flatMap((s) => {
      var _a;
      return ((_a = s.rel) == null ? void 0 : _a.kinds) || [];
    }))];
    const parts = [...new Set(e.s.flatMap((s) => {
      var _a, _b;
      return [...((_a = s.rel) == null ? void 0 : _a.parts) || [], ...((_b = s.rel) == null ? void 0 : _b.partof) || []];
    }))];
    if (opp.length) box.append(el("h3", null, "Contrast: turn it around"), chips("", opp, "ant"));
    if (kinds.length || parts.length) box.append(el("h3", null, "Images: make it concrete"), chips("", [...kinds, ...parts].slice(0, 16), "idea"));
    box.append(el("h3", null, "Senses: how does it look, sound, feel, smell, taste?"));
    for (const [sense, words] of Object.entries((c == null ? void 0 : c.senses) || {})) box.append(chips(sense[0].toUpperCase() + sense.slice(1) + ":", pickN(forStudent(words), 6, r), "sense"));
    box.append(el("p", "small", "These are starting points, not answers. Your writing is yours."));
    return box;
  }
  var hashCode = (s) => [...s].reduce((h, ch) => h * 31 + ch.charCodeAt(0) >>> 0, 7);
  function pickN(arr, n, r) {
    const a = [...arr];
    const out = [];
    while (a.length && out.length < n) out.push(a.splice(Math.floor(r() * a.length), 1)[0]);
    return out;
  }
  function correctionCard(typed, tab) {
    const fixes = studentOn() ? SM.suggestions(corrections(typed, lex, 18)).slice(0, 6) : corrections(typed, lex, 6);
    const card = el("article", "card");
    card.append(el("h1", "card-title", "Did you mean\u2026"));
    if (fixes.length) {
      card.append(el("p", "empty", "We could not find \u201C".concat(typed, "\u201D. Tap the word you meant:")));
      const row = chips("", fixes, "fix");
      if (tab && tab !== "meanings") row.querySelectorAll("a").forEach((a) => a.href += "/" + tab);
      card.append(row);
    } else card.append(el("p", "empty", "We could not find \u201C".concat(typed, "\u201D, and no close spelling was found. Try typing how it sounds.")));
    return card;
  }
  function toolPage(title, intro, tab) {
    const page = el("div", "toolpage");
    page.append(backBar(title), el("p", "lead", intro), searchBox(lookupHash(tab), "Type a word\u2026", true));
    return page;
  }
  async function moodsPage(mood) {
    var _a;
    const c = await getJSON("data/creative.json");
    const page = el("div", "moodpage");
    page.append(backBar("Moods and emotions"));
    const list = el("nav", "mood-list");
    list.setAttribute("aria-label", "Moods");
    for (const m of THEMES) {
      const a = el("a", "mood" + (m === mood ? " on" : ""), m);
      a.href = "#/moods/" + m;
      if (m === mood) a.setAttribute("aria-current", "page");
      list.append(a);
    }
    page.append(list);
    if (mood && ((_a = c == null ? void 0 : c.moods) == null ? void 0 : _a[mood])) {
      const card = el("article", "card");
      card.append(el("h2", null, mood[0].toUpperCase() + mood.slice(1)));
      card.append(el("p", "empty", "Words linked to this feeling in WordNet. Tap one to explore it."));
      card.append(chips("", forStudent(c.moods[mood]), "mood-words"));
      let e = await entryFor(mood);
      if (studentOn()) e = SM.entry(mood, e).entry;
      const qs = wordQuestions(mood, e, forStudent(Object.values(c.senses).flat()), rng(hashCode(mood)), 2);
      if (qs.length) {
        card.append(el("h3", null, "A question to start"));
        const ul = el("ul", "questions");
        qs.forEach((q) => ul.append(el("li", null, q)));
        card.append(ul);
      }
      page.append(card);
    } else page.append(el("p", "lead", "Choose a feeling to see words that carry it."));
    return page;
  }
  async function inspirePage() {
    const c = await getJSON("data/creative.json");
    const page = el("div", "inspirepage");
    page.append(backBar("Inspire me"));
    const card = el("article", "card inspire");
    const draw = async () => {
      var _a;
      const it = inspiration(forStudent((c == null ? void 0 : c.inspire) || ["wonder"]), null);
      let e = await entryFor(it.word);
      if (studentOn()) e = SM.entry(it.word, e).entry;
      card.replaceChildren();
      card.append(el("p", "eyebrow", "Your word"));
      const h = el("h2");
      const a = el("a", null, it.word);
      a.href = wordLink(it.word);
      h.append(a);
      card.append(h);
      if ((_a = e == null ? void 0 : e.s) == null ? void 0 : _a[0]) {
        const d = el("p", "def");
        d.append(tappable(e.s[0].def));
        card.append(d);
      }
      card.append(el("p", "eyebrow", "Theme"));
      const t = el("p");
      const ta = el("a", "chip", it.theme);
      ta.href = "#/moods/" + it.theme;
      t.append(ta);
      card.append(t);
      card.append(el("p", "eyebrow", "A question"), el("p", "question", it.question));
      card.append(el("p", "eyebrow", "A writing prompt"), el("p", "question", it.prompt));
      const row = el("div", "actions");
      const again = el("button", "button gold", "Show me another");
      again.type = "button";
      again.onclick = draw;
      const save = el("button", "button outline", "\u2606 Save this word");
      save.type = "button";
      save.onclick = () => {
        if (!collection.has(it.word)) collection.toggle(it.word, "".concat(it.question, " \u2014 ").concat(it.prompt));
        save.textContent = "\u2605 Saved";
      };
      row.append(again, save);
      card.append(row);
    };
    await draw();
    page.append(card, el("p", "small", "Inspire me picks real dictionary words and original prompts. It never writes for you."));
    return page;
  }
  async function blockPage() {
    const page = toolPage("Writer's block", "Type the word you are stuck on. You will get opposites, images, sense words and questions to open a new direction.", "block");
    const c = await getJSON("data/creative.json");
    const r = rng(Date.now());
    const card = el("article", "card");
    card.append(el("h2", null, "No word yet? Start with your senses"));
    for (const [sense, words] of Object.entries((c == null ? void 0 : c.senses) || {})) card.append(chips(sense[0].toUpperCase() + sense.slice(1) + ":", pickN(forStudent(words), 6, r), "sense"));
    const it = inspiration(forStudent((c == null ? void 0 : c.inspire) || ["wonder"]), null, r);
    card.append(el("h3", null, "A question"), el("p", "question", it.question));
    page.append(card);
    return page;
  }
  function collectionPage() {
    const page = el("div", "collectionpage");
    page.append(backBar("My word collection"), el("p", "lead", "Saved only on this device. Nobody else can see it."));
    const list = collection.all();
    if (!list.length) {
      page.append(el("p", "empty card", "Nothing saved yet. Tap \u201C\u2606 Save word\u201D on any word page."));
      return page;
    }
    const ul = el("ul", "collection");
    for (const item of list) {
      const li = el("li", "card saved");
      const top = el("div", "saved-top");
      const a = el("a", "saved-word", item.word);
      a.href = wordLink(item.word);
      const rm = el("button", "pill", "Remove");
      rm.type = "button";
      rm.onclick = () => {
        collection.toggle(item.word);
        route();
      };
      top.append(a, el("span", "small", "Saved " + item.saved), rm);
      const label = el("label", "small", "My idea");
      const ta = el("textarea");
      ta.value = item.note || "";
      ta.rows = 2;
      const tid = "n" + hashCode(item.word);
      ta.id = tid;
      label.htmlFor = tid;
      ta.oninput = () => collection.setNote(item.word, ta.value);
      li.append(top, label, ta);
      ul.append(li);
    }
    const exp = el("button", "button gold", "Download my collection (.txt)");
    exp.type = "button";
    exp.onclick = () => {
      const text2 = collection.all().map((x) => "".concat(x.word).concat(x.note ? " \u2014 " + x.note : "")).join("\n");
      const url = URL.createObjectURL(new Blob([text2 + "\n"], { type: "text/plain" }));
      const link = Object.assign(document.createElement("a"), { href: url, download: "my-word-collection.txt" });
      link.click();
      URL.revokeObjectURL(url);
    };
    page.append(ul, exp);
    return page;
  }
  async function route() {
    var _a, _b;
    const [, part, a, b] = (location.hash.slice(1) || "/").split("/").map((x) => decodeURIComponent(x || ""));
    if (!lex && part) return;
    if (part) await smReady;
    let node;
    if (part === "w" && a) node = await wordPage(a, b || "meanings");
    else if (part === "inspire") node = await inspirePage();
    else if (part === "block") node = await blockPage();
    else if (part === "rhymes") node = toolPage("Rhyming dictionary", "Type a word to see exact rhymes, near rhymes and syllable counts.", "rhymes");
    else if (part === "synonyms") node = toolPage("Synonyms and antonyms", "Type a word. Each meaning lists its synonyms and its opposites.", "");
    else if (part === "sounds") node = toolPage("Homonyms and homophones", "Type a word to see its separate meanings and the words that sound the same.", "");
    else if (part === "moods") node = await moodsPage(a);
    else if (part === "collection") node = collectionPage();
    else node = home();
    view.replaceChildren(node);
    applySettings();
    document.title = part === "w" && a && !view.querySelector(".student-notice") ? "".concat(a, " \xB7 SoulLex") : "SoulLex \u2014 The Inspirational Dictionary";
    if (part) {
      window.scrollTo({ top: 0 });
      (_b = (_a = view.querySelector("h1, h2") || view).focus) == null ? void 0 : _b.call(_a, { preventScroll: true });
    }
  }
  window.addEventListener("hashchange", route);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {
  });
  document.addEventListener("click", async (e) => {
    if (e.target.id !== "offline") return;
    const b = e.target;
    b.disabled = true;
    try {
      const names = await (await fetch("data/shards/index.json")).json();
      for (const u of ["data/rhymes.json", "data/syllables.json", "data/creative.json", "data/sensitive.json"]) await fetch(u);
      let n = 0;
      for (const k of names) {
        await fetch("data/shards/".concat(k, ".json"));
        if (++n % 25 === 0) b.textContent = "Saving\u2026 ".concat(Math.round(n / names.length * 100), "%");
      }
      b.textContent = "All words saved for offline use";
    } catch (e2) {
      b.textContent = "Could not save everything. Try again when online.";
      b.disabled = false;
    }
  });
  route();
  fetch("data/words.tsv").then((r) => r.text()).then((t) => {
    lex = parseWordList(t);
    const st = view.querySelector(".status");
    if (st) st.textContent = "".concat(lex.words.length.toLocaleString(), " words ready.");
    if (location.hash.length > 2) route();
  }).catch(() => {
    view.replaceChildren(el("p", "note", "The word list could not load. Please reload the page."));
  });
})();
