/* The levels: who is in the woods and which sounds are asked. No screen code here, so tools/bot.js can test it. */
(function () {
  "use strict";
  const PD = window.PD, SKY = ["owl", "bbig", "bsmall"], ROUNDS = 5; PD.FREE = 3; PD.ROUNDS = ROUNDS; PD.SKY = SKY;
  // [who is there, how many sounds in a row]
  const L = [[["fox", "owl", "bunny"], 1], [["bear", "owl", "fox"], 1], [["log", "bear", "bsmall", "bunny"], 1], [["fox", "mbig", "msmall"], 1], [["bbig", "bsmall", "bunny", "log"], 1], [["fox", "owl", "bear"], 2], [["mbig", "msmall", "bbig", "bsmall"], 1], [["owl", "fox", "bunny", "bear", "log", "bsmall"], 1], [["owl", "log", "bunny", "bear"], 2], [["mbig", "msmall", "log", "bsmall"], 2], [["fox", "owl", "bunny", "bear", "mbig", "bbig"], 1], [["fox", "owl", "bear"], 3]];
  const rnd = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const mix = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  // new friends first, so the game can introduce them. After the last written level, levels are made up and never end.
  PD.level = function (n, random) {
    const R = random || Math.random; let who, len;
    if (n <= L.length) { who = L[n - 1][0]; len = L[n - 1][1]; } else { const r = rnd(n * 7919); len = 1 + (n % 3); const ground = mix(PD.WHO.filter((k) => SKY.indexOf(k) < 0), r), sky = mix(SKY, r), size = Math.min(6, 4 + (n % 3)) - (len - 1); const s = Math.min(size - 2, 1 + Math.floor(r() * 2)); who = sky.slice(0, s).concat(ground.slice(0, Math.min(4, size - s))); }
    const seen = {}; for (let i = 1; i < Math.min(n, L.length + 1); i++) L[i - 1][0].forEach((k) => { seen[k] = 1; });
    const asks = []; let bag = [], last = ""; for (let i = 0; i < ROUNDS; i++) { const seq = []; for (let j = 0; j < len; j++) { if (!bag.length) bag = mix(who, R); let k = bag.pop(); if (k === last) { if (!bag.length) bag = mix(who.filter((x) => x !== k), R); const o = bag.pop(); bag.push(k); k = o; } seq.push(k); last = k; } asks.push(seq); }
    return { n: n, who: who.slice(), len: len, meet: who.filter((k) => !seen[k]), asks: asks, bg: ["day", "gold", "night"][Math.floor((n - 1) / 3) % 3] };
  };
  // the round: tap() answers "yes", "part" (right, more to come) or "no". Nothing is ever taken away.
  PD.Round = function (seq) { this.seq = seq; this.at = 0; this.miss = 0; }; PD.Round.prototype = { want: function () { return this.seq[this.at]; }, tap: function (k) { if (this.at >= this.seq.length) return "over"; if (k === this.want()) { this.at++; this.miss = 0; return this.at === this.seq.length ? "yes" : "part"; } this.miss++; return "no"; } };
})();
window.PD_RATIO={"owl": 0.8487, "mush3": 0.9, "mush2": 0.9, "bell4": 0.8767, "fox": 0.7893, "log": 1.9333, "bell3": 0.7933, "bunny": 0.5442, "bell1": 0.8333, "bear": 0.732, "bell2": 0.8433, "mush1": 0.9}; // picture shapes, width / height
