/* compat.js: small helpers for phones with an old browser engine (Chrome 69 to 95).
   Without these the app can open to a blank screen. Newer phones skip all of it. */
(function () {
  var w = typeof window !== "undefined" ? window : self;
  if (typeof globalThis === "undefined") w.globalThis = w;
  function add(o, k, v) { if (o && !o[k]) Object.defineProperty(o, k, { value: v, writable: true, configurable: true }); }
  add(Object, "fromEntries", function (it) { var o = {}; Array.from(it).forEach(function (e) { o[e[0]] = e[1]; }); return o; });
  add(Object, "hasOwn", function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  add(Array.prototype, "flat", function (d) { d = d === undefined ? 1 : d; return this.reduce(function (a, x) { return a.concat(Array.isArray(x) && d > 0 ? x.flat(d - 1) : [x]); }, []); });
  add(Array.prototype, "flatMap", function (f, t) { return [].concat.apply([], this.map(f, t)); });
  function at(i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; }
  add(Array.prototype, "at", at); add(String.prototype, "at", at);
  add(Array.prototype, "findLast", function (f) { for (var i = this.length - 1; i >= 0; i--) if (f(this[i], i, this)) return this[i]; });
  add(Array.prototype, "findLastIndex", function (f) { for (var i = this.length - 1; i >= 0; i--) if (f(this[i], i, this)) return i; return -1; });
  add(Array.prototype, "toSorted", function (f) { return this.slice().sort(f); });
  add(Array.prototype, "toReversed", function () { return this.slice().reverse(); });
  add(String.prototype, "matchAll", function (re) { var r = new RegExp(re.source, re.flags.indexOf("g") < 0 ? re.flags + "g" : re.flags), o = [], m; while ((m = r.exec(this))) { o.push(m); if (!m[0]) r.lastIndex++; } return o[Symbol.iterator](); });
  add(String.prototype, "replaceAll", function (a, b) { if (a instanceof RegExp) return this.replace(a, b); return typeof b === "function" ? this.replace(new RegExp(String(a).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), b) : this.split(a).join(b); });
  add(Promise, "allSettled", function (l) { return Promise.all(Array.from(l).map(function (p) { return Promise.resolve(p).then(function (v) { return { status: "fulfilled", value: v }; }, function (e) { return { status: "rejected", reason: e }; }); })); });
  add(w, "queueMicrotask", function (f) { Promise.resolve().then(f); });
  add(w, "structuredClone", function (v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); });
  if (w.crypto && !w.crypto.randomUUID && w.crypto.getRandomValues) { try { w.crypto.randomUUID = function () { return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, function (c) { return (c ^ (w.crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16); }); }; } catch (e) {} }
  function rc() { while (this.firstChild) this.removeChild(this.firstChild); this.append.apply(this, arguments); }
  if (w.Element) { add(Element.prototype, "replaceChildren", rc); add(DocumentFragment.prototype, "replaceChildren", rc); }
  if (!w.ResizeObserver) w.ResizeObserver = function () { this.observe = this.unobserve = this.disconnect = function () {}; };
})();
/* Old engines (before 84) ignore "gap" in flex rows. Mark the page so styles.css can use margins instead. */
(function () {
  var d = document.createElement("div"); d.style.cssText = "display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden";
  d.appendChild(document.createElement("i")); d.appendChild(document.createElement("i"));
  document.documentElement.appendChild(d);
  if (d.scrollHeight !== 1) document.documentElement.classList.add("no-flex-gap");
  document.documentElement.removeChild(d);
})();
