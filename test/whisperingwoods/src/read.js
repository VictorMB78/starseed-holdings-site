/* Talking and noises, one after another. Uses the recorded voices; if one is missing, the phone's own voice says it. */
(function () {
  "use strict";
  const PD = window.PD, NOISE = {}; let lang = "en", el = null, turn = 0, timer = 0, on = { voice: true, sfx: true };
  const player = () => el || (el = new Audio()), clip = (k) => { const v = (window.PD_VOICE || {})[lang]; return v && v[k] ? "data:audio/webm;base64," + v[k] : ""; };
  const said = (k) => { const p = k.split(":"); return PD.t(p[1] || p[0]); }; // "nico:go" is Nico saying go
  PD.t = (k) => PD.W[lang][k] || PD.W.en[k] || k;
  PD.i18n = { D: PD.W, miss: [], said: [], get lang() { return lang; },
    guess: () => (/^es/i.test(navigator.language || "") ? "es" : "en"),
    set: (l) => { lang = PD.W[l] ? l : "en"; document.documentElement.lang = lang; document.title = PD.t("title"); document.querySelectorAll("[data-t]").forEach((e) => { e.textContent = PD.t(e.dataset.t); }); document.querySelectorAll("[data-aria]").forEach((e) => e.setAttribute("aria-label", PD.t(e.dataset.aria))); },
    opts: (o) => { on = o; }, unlock: function () { if (this.un) return; this.un = true; const p = player(); p.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA="; const q = p.play(); if (q && q.catch) q.catch(() => {}); },
    // list: ["#rumble", "noise2"]. # is a noise, the rest are words. each(k) runs as each one starts; then() runs at the end.
    say: function (list, then, each) {
      const my = ++turn; clearTimeout(timer); list = [].concat(list).filter(Boolean); const p = player(); p.onended = p.onerror = null; p.pause(); if (window.speechSynthesis) speechSynthesis.cancel(); PD.audio.duck(true);
      const step = (i) => { if (my !== turn) return; clearTimeout(timer); if (i >= list.length) { PD.audio.duck(false); if (then) then(); return; }
        const k = list[i], noise = k[0] === "#"; let gone = false; const go = () => { if (!gone && my === turn) { gone = true; step(i + 1); } }; this.said.push(k); if (each) each(k);
        if (noise ? !on.sfx : !on.voice) { timer = setTimeout(go, noise ? 300 : 700 + said(k).length * 55); return; } // quiet: still leave time to look
        const u = clip(k); timer = setTimeout(go, 14000);
        const plan = () => { if (gone || my !== turn) return; const s = window.speechSynthesis; if (noise || !s || !window.SpeechSynthesisUtterance) { timer = setTimeout(go, 900); return; } const w = new SpeechSynthesisUtterance(said(k)); w.lang = lang === "es" ? "es-US" : "en-US"; w.onend = w.onerror = go; s.speak(w); };
        if (!u) { this.miss.push(lang + k); return plan(); } p.onended = go; p.onerror = plan; p.src = u; const q = p.play(); if (q && q.catch) q.catch((e) => { if (e && e.name === "NotAllowedError") { clearTimeout(timer); timer = setTimeout(go, 1200); } }); };
      step(0); },
    read: function (words) { this.hush(); const s = window.speechSynthesis; if (!s || !window.SpeechSynthesisUtterance) return; const w = new SpeechSynthesisUtterance(words); w.lang = lang === "es" ? "es-US" : "en-US"; w.onend = w.onerror = () => PD.audio.duck(false); PD.audio.duck(true); s.speak(w); }, // grown-up screens
    hush: function () { turn++; clearTimeout(timer); if (el) { el.onended = el.onerror = null; el.pause(); } if (window.speechSynthesis) speechSynthesis.cancel(); PD.audio.duck(false); } };
})();
