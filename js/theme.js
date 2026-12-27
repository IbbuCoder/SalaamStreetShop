/* Runs before the page draws, so there is no flash of the wrong theme.
   Order: what you picked here, then your SalaamStreet app theme, then your device. */
(function () {
  "use strict";
  var MINE = "ss-shop:theme", APP = "ss-shop:app-theme", device = window.matchMedia("(prefers-color-scheme: dark)");
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* storage is blocked */ } }
  function paint() {
    var t = get(MINE) || get(APP);
    document.documentElement.dataset.theme = t === "dark" || t === "light" ? t : device.matches ? "dark" : "light";
  }
  paint();
  if (device.addEventListener) device.addEventListener("change", paint);
  window.SHOP_THEME = {
    toggle: function () { set(MINE, document.documentElement.dataset.theme === "dark" ? "light" : "dark"); paint(); },
    fromApp: function (t) { set(APP, t === "dark" || t === "light" ? t : ""); paint(); },
  };
})();
