/* Inside the Android app the page has no voice of its own. This gives it the phone's voice through PhoneVoice.java. In a normal browser it does nothing. */
(function () {
  "use strict";
  var P = window.PhoneVoice; if (!P || window.speechSynthesis) return; var n = 0, open = {};
  window.SpeechSynthesisUtterance = function (t) { this.text = String(t || ""); this.lang = ""; this.rate = 1; this.pitch = 1; };
  var voice = { speaking: false, pending: false, paused: false, getVoices: function () { return []; }, pause: function () {}, resume: function () {}, addEventListener: function () {},
    speak: function (u) { var id = "v" + (n = (n + 1) % 1e8); open[id] = u; voice.speaking = true; P.speak(id, u.text.slice(0, 3400), u.lang || document.documentElement.lang || "en-US", u.rate || 1, u.pitch || 1); },
    cancel: function () { open = {}; voice.speaking = false; P.stop(); } };
  Object.defineProperty(window, "speechSynthesis", { value: voice, configurable: true });
  window.__phoneVoice = function (what, id) { var u = open[id]; if (!u) return; if (what !== "start") { delete open[id]; voice.speaking = Object.keys(open).length > 0; } var f = u["on" + what]; if (f) f.call(u, { type: what }); };
})();
