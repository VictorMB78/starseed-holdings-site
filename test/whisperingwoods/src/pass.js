/* Whispering Woods copy of the pass.js used in the other games.
   Every level is open for the first 15 days. After that, levels 1 to 3 and Make music stay free, and a grown-up can pay once to open every level. No monthly plan. The price is behind a grown-up question. Works with StarPass.java. In a normal browser it does nothing.
   Nothing shows until Google Play gives the app a real price. */
(function () {
  var host = window.StarPass;
  if (!host || typeof host.getState !== "function") return;
  var W = {
    en: { left: "🎁 3 free levels", trial: "🎁 Free: {d} days left", tlast: "🎁 Free: last day", keep: "Open every level: {p} one time", more: "Grown-ups",
      t2: "You played all the free levels!", b2: "Great listening! There are more levels in the woods. Please show this to a grown-up.", grown: "👋 I am a grown-up", gt: "For grown-ups", gq: "Type the answer: {sum}", gs: "{a} times {b}", gn: "Not quite. Here is a new one.", go: "Done", back: "Back", bp: "Open every level of Whispering Woods for {p}. You pay one time. There are no ads and no monthly charge. You say yes in Google Play before anything is charged.", safe: "The stars are safe. They are still on this phone.",
      paid: "I already paid", hear: "🔊 Hear it", close: "Close", thanks: "✓ Thank you! Every level is open.", none: "Google Play did not find a payment on this account. Check that you use the same Google account.",
      offline: "Google Play did not answer. Check the internet and try again.", wait: "Google Play is still working on your payment. The levels will open when it is done." },
    es: { left: "🎁 3 niveles gratis", trial: "🎁 Gratis: quedan {d} días", tlast: "🎁 Gratis: último día", keep: "Abrir todo: {p} una sola vez", more: "Adultos",
      t2: "¡Jugaste todos los niveles gratis!", b2: "¡Qué buen oído! Hay más niveles en el bosque. Enséñale esto a un adulto, por favor.", grown: "👋 Soy un adulto", gt: "Para adultos", gq: "Escribe la respuesta: {sum}", gs: "{a} por {b}", gn: "No es esa. Aquí hay otra.", go: "Listo", back: "Volver", bp: "Abra todos los niveles del Bosque de susurros por {p}. Paga una sola vez. No hay anuncios ni cobro mensual. Usted acepta en Google Play antes de que se cobre algo.", safe: "Las estrellas están a salvo. Siguen en este teléfono.",
      paid: "Ya pagué", hear: "🔊 Escuchar", close: "Cerrar", thanks: "✓ ¡Gracias! Todos los niveles están abiertos.", none: "Google Play no encontró un pago en esta cuenta. Revise que use la misma cuenta de Google.",
      offline: "Google Play no respondió. Revise el internet e inténtelo otra vez.", wait: "Google Play sigue procesando su pago. Los niveles se abrirán cuando termine." }
  };
  var state = {}, showing = "", bar, box, msg = "";
  function lang() { return /^es/i.test(document.documentElement.lang) ? "es" : "en"; }
  function t(k) { return W[lang()][k].replace("{p}", state.price).replace("{d}", state.days); }
  function read() { try { state = JSON.parse(host.getState()) || {}; } catch (e) { state = {}; } }
  function el(tag, css, text) { var e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; if (tag === "button") e.type = "button"; return e; }
  var B = "display:block;width:100%;min-height:52px;margin-top:10px;padding:10px 12px;border-radius:26px;font:inherit;font-weight:700;cursor:pointer;";
  var GOLD = B + "background:#2f8f33;border:4px solid #fff;color:#fff;box-shadow:0 0 0 2px #2f8f33;", PLAIN = B + "background:#fff;border:4px solid #a9774a;color:#5b3315;";
  function talk(words) {
    window.PD.i18n.read(words);
  }
  var asked = false, step = "", qa = 0, qb = 0, typed = "", wrong = false;
  function ask() { step = "gate"; typed = ""; msg = ""; qa = 6 + Math.floor(Math.random() * 4); qb = 3 + Math.floor(Math.random() * 7); if (!showing) showing = "parent"; draw(); }
  function leave() { step = ""; msg = ""; wrong = false; asked = false; showing = ""; draw(); }
  function drop(e) { if (e && e.parentNode) e.parentNode.removeChild(e); }
  function rest(hidden) { Array.prototype.forEach.call(document.body.children, function (c) { if (c !== box && c.tagName !== "SCRIPT") { if (hidden) c.setAttribute("aria-hidden", "true"); else c.removeAttribute("aria-hidden"); c.style.visibility = hidden ? "hidden" : ""; } }); }
  function line(words, tap, go) {
    bar = el("div", "margin-top:8px;background:#fffdf5;color:#33305a;border:4px solid #a9774a;padding:0 4px 0 14px;border-radius:26px;display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:700;line-height:1.3;");
    bar.appendChild(el("span", "margin-right:8px;", words));
    var m = el("button", "min-height:44px;padding:6px 14px;border-radius:22px;border:0;background:#f3e3c8;color:#5b3315;font:inherit;font-weight:700;", tap); m.style.flex = "none"; m.onclick = go; bar.appendChild(m); document.getElementById("trial-bar").appendChild(bar);
  }
  function draw() {
    drop(bar); drop(box); bar = box = null; rest(false); document.body.style.overflow = "";
    if (!state.on) return;
    if (state.owned && showing !== "thanks") return;
    var over = showing === "lock" || asked;
    if (!showing) step = "";
    if (!state.owned) line(trialOn() ? t(state.days === 1 ? "tlast" : "trial") : t("left"), t("more"), ask);
    if (!showing) return;
    box = el("div", "position:fixed;top:0;left:0;right:0;bottom:0;z-index:99999;overflow:auto;padding:20px 14px;background:" + "rgba(20,50,25,.82)" + ";font-size:19px;line-height:1.45;color:#33305a;");
    var card = el("div", "max-width:440px;margin:0 auto;background:#fffdf5;border:7px solid #a9774a;border-radius:32px;padding:20px;");
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.tabIndex = -1; card.style.outline = "none";
    var add = function (tag, css, text, go) { var e = el(tag, css, text); if (go) e.onclick = go; card.appendChild(e); return e; };
    if (showing === "thanks") { add("div", "font-size:24px;font-weight:750;", t("thanks")); add("button", GOLD, t("close"), function () { showing = ""; draw(); }); }
    else if (step === "gate") {
      var q = qa + " × " + qb;
      add("div", "font-size:27px;font-weight:750;line-height:1.2;margin-bottom:10px;", t("gt"));
      if (wrong) add("div", "color:#b3261e;font-weight:650;", t("gn")).setAttribute("role", "status");
      add("div", "font-size:22px;font-weight:700;", t("gq").replace("{sum}", q));
      var ans = add("div", "min-height:52px;margin:10px 0;border-radius:14px;background:#fff;border:3px solid #33305a;color:#111;font-size:30px;font-weight:800;text-align:center;line-height:52px;", typed || " ");
      ans.id = "gate-answer"; ans.setAttribute("aria-live", "polite");
      var pad = add("div", "display:grid;grid-template-columns:repeat(3,1fr);gap:8px;");
      ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "🔊"].forEach(function (k) {
        var b = el("button", PLAIN + "margin-top:0;font-size:22px;", k);
        if (k === "⌫") b.setAttribute("aria-label", lang() === "es" ? "Borrar" : "Erase");
        if (k === "🔊") b.setAttribute("aria-label", t("hear"));
        b.onclick = function () {
          if (k === "🔊") return talk(t("gq").replace("{sum}", t("gs").replace("{a}", qa).replace("{b}", qb)));
          typed = k === "⌫" ? typed.slice(0, -1) : (typed + k).slice(0, 3); ans.textContent = typed || " ";
        };
        pad.appendChild(b);
      });
      add("button", GOLD, t("go"), function () { if (!typed) return; if (Number(typed) === qa * qb) { step = "price"; wrong = false; draw(); } else { wrong = true; ask(); } });
      add("button", PLAIN, t("back"), leave);
    } else if (step === "price") {
      add("div", "font-size:27px;font-weight:750;line-height:1.2;margin-bottom:10px;", t("gt"));
      var words = t("bp") + " " + t("safe"); add("div", "", words);
      add("button", PLAIN, t("hear"), function () { talk(words); });
      add("button", GOLD, t("keep"), function () { msg = ""; host.buy(); });
      if (msg) { var s = add("div", "margin-top:12px;font-weight:650;color:#b3261e;", t(msg)); s.setAttribute("role", "status"); }
      add("button", PLAIN, t("paid"), function () { msg = ""; host.restore(); });
      add("button", PLAIN, t("back"), leave);
    } else {
      var title = t("t2"), body = t("b2");
      add("div", "font-size:27px;font-weight:750;line-height:1.2;margin-bottom:10px;", title); add("div", "", body);
      add("button", PLAIN, t("hear"), function () { talk(title + " " + body); });
      add("button", GOLD, t("grown"), ask);
      add("button", PLAIN, t("back"), leave);
    }
    box.appendChild(card); document.body.appendChild(box); document.body.style.overflow = "hidden"; rest(true); card.focus();
  }
  // game.js asks this before a level starts. Levels 1 to PD.FREE and Make music are always open.
  function trialOn() { return typeof state.days === "number" && state.days > 0; }
  // During the 15 free days every level is open. After that, levels 1 to PD.FREE and Make music stay open.
  window.PD.locked = function (n) { read(); return !!state.on && !state.owned && !trialOn() && n > window.PD.FREE; };
  window.PD.showLock = function () { showing = "lock"; asked = true; step = ""; draw(); };
  window.PD.drawPass = draw;
  // Called by StarPass.java after Google Play answers.
  window.starPass = function (what) {
    var before = JSON.stringify([state.on, state.owned, state.price, state.days]); read();
    if (what === "thanks" && state.owned) { step = ""; showing = "thanks"; draw(); }
    else if (what) { msg = what; if (step !== "price") return; draw(); }
    else if (before !== JSON.stringify([state.on, state.owned, state.price, state.days])) draw();
  };
  read(); draw();
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) window.starPass(""); });
  setInterval(function () { if (!document.hidden) window.starPass(""); }, 60000);
})();
