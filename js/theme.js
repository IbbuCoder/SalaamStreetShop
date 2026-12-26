/* Runs before the page draws, so there is no flash of the wrong theme. */
(function () {
  "use strict";
  var KEY = "ss-shop:theme";
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* storage is blocked */ }
  var dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";

  window.toggleTheme = function () {
    var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(KEY, next); } catch (e) { /* lasts until the page closes */ }
  };
})();
