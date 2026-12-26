/* SalaamStreet Shop: shop.js
   Draws the header, footer, product cards and product pages.
   The products themselves are in products.js. */
(function () {
  "use strict";
  var SHOP = window.SHOP;
  var $ = function (id) { return document.getElementById(id); };

  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function find(id) {
    return SHOP.products.filter(function (p) { return p.id === id; })[0];
  }
  function money(n) { return "$" + (n % 1 ? n.toFixed(2) : n); }
  function link(p) { return "/product/?p=" + encodeURIComponent(p.id); }

  // A product is only on sale when it has a real https link.
  function onSale(p) { return /^https:\/\/\S+$/.test(p.buyUrl || ""); }

  function saving(p) {
    if (!p.bundleOf) return 0;
    var total = p.bundleOf.reduce(function (sum, id) {
      var item = find(id);
      return sum + (item ? item.price : 0);
    }, 0);
    return Math.max(0, total - p.price);
  }

  /* Header and footer, the same on every page */
  function chrome() {
    $("site-head").innerHTML =
      '<a class="brand" href="/"><img src="/img/icon-192.png" alt="" width="34" height="34">' +
      "<span>Salaam<b>Street</b> Shop</span></a>" +
      '<nav aria-label="Main"><a href="/#products">Products</a><a href="/help/">Help</a>' +
      '<a class="to-app" href="https://salaamstreet.com/">Open the app</a>' +
      '<button type="button" id="theme" aria-label="Switch between light and dark">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/></svg></button></nav>';
    $("theme").addEventListener("click", window.toggleTheme);

    $("site-foot").innerHTML =
      "<p>The SalaamStreet app stays free. The shop is separate, and you never need to buy anything to use the app.</p>" +
      '<p><a href="/help/">Help</a><a href="/policies/">Refunds, terms and privacy</a>' +
      '<a href="https://www.instagram.com/salaamstreetapp">Instagram</a>' +
      '<a href="https://www.tiktok.com/@salaamstreetapp">TikTok</a></p>';
  }

  /* Home page */
  function card(p) {
    var save = saving(p);
    return '<a class="card" href="' + link(p) + '">' +
      '<img src="' + esc(p.image) + '" alt="' + esc(p.alt) + '" width="1200" height="900" loading="lazy">' +
      '<span class="card-body"><span class="card-top"><strong>' + esc(p.name) + "</strong><span>" + money(p.price) + "</span></span>" +
      "<span>" + esc(p.short) + "</span>" +
      '<span class="card-note">' + (onSale(p) ? "Download" : "Coming soon") + (save ? ", saves " + money(save) : "") + "</span></span></a>";
  }
  function home() {
    $("grid").innerHTML = SHOP.products.map(card).join("");
    $("ideas").innerHTML = SHOP.ideas.map(function (i) {
      return '<li><img src="' + esc(i.image) + '" alt="Sketch of: ' + esc(i.name) + '" width="720" height="540" loading="lazy">' + esc(i.name) + "</li>";
    }).join("");
    $("open-note").hidden = SHOP.products.some(onSale);
  }

  /* Product page */
  function product() {
    var p = find(new URLSearchParams(location.search).get("p"));
    if (!p) {
      document.title = "Product not found | SalaamStreet Shop";
      $("product").innerHTML = '<div class="prose"><h1>We can\'t find that product</h1><p>The link may be old or mistyped.</p><p><a class="btn" href="/#products">See all products</a></p></div>';
      return;
    }
    document.title = p.name + " | SalaamStreet Shop";
    var save = saving(p);
    var buy = onSale(p)
      ? '<a class="btn" href="' + esc(p.buyUrl) + '" rel="noopener">Buy for ' + money(p.price) + "</a>" +
        "<p class=\"small\">Payment happens on our checkout partner's site. This shop never sees your card details.</p>"
      : '<button class="btn" type="button" disabled>Coming soon</button>' +
        '<p class="small">Not on sale yet. Follow <a href="https://www.instagram.com/salaamstreetapp">@salaamstreetapp</a> to hear when it opens.</p>';

    $("product").innerHTML =
      '<p class="back"><a href="/#products">All products</a></p><div class="product">' +
      '<figure><img src="' + esc(p.image) + '" alt="' + esc(p.alt) + '" width="1200" height="900">' +
      (p.sketch ? "<figcaption>Concept sketch. The finished product may look different.</figcaption>" : "") + "</figure>" +
      "<div><h1>" + esc(p.name) + '</h1><p class="price">' + money(p.price) +
      (save ? " <span>Saves " + money(save) + "</span>" : "") + "</p>" +
      "<p>" + esc(p.about) + "</p>" + buy +
      "<h2>" + (onSale(p) ? "What you get" : "What we're planning to include") + "</h2><ul>" +
      p.includes.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
      '<p class="small">' + esc(p.format) + ". Nothing is shipped.</p>" +
      (p.safety ? '<p class="safety"><strong>Safety:</strong> ' + esc(p.safety) + "</p>" : "") +
      "</div></div>";
  }

  /* Contact link on the Help page */
  function contact() {
    $("contact").innerHTML = SHOP.contactEmail
      ? 'Email <a href="mailto:' + esc(SHOP.contactEmail) + '">' + esc(SHOP.contactEmail) + "</a>."
      : 'Use our <a href="' + esc(SHOP.issuesUrl) + '">public question page on GitHub</a>. Anyone can read it, so don\'t post your email, order number or anything private there.';
  }

  chrome();
  if ($("grid")) home();
  if ($("product")) product();
  if ($("contact")) contact();
})();
