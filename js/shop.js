/* SalaamStreet Shop: shop.js
   The header, footer, product pages and account page. Products come from the
   database, where they're managed at /admin/ (js/admin.js). */
(function () {
  "use strict";
  var CFG = window.SHOP_CONFIG, AUTH_KEY = "ss-shop:auth", NEXT_KEY = "ss-shop:next";
  var INSTAGRAM = "https://www.instagram.com/salaamstreetapp";
  var $ = function (id) { return document.getElementById(id); };

  function esc(text) {
    return String(text == null ? "" : text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(cents) { return "$" + (cents % 100 ? (cents / 100).toFixed(2) : cents / 100); }
  function link(p) { return "/product/?p=" + encodeURIComponent(p.id); }
  function photo(path) { return /^\/img\//.test(path) ? path : CFG.url + "/storage/v1/object/public/shop-images/" + path; }
  function img(p, i, size) {
    var path = p.images && p.images[i || 0];
    return path ? '<img src="' + esc(photo(path)) + '" alt="' + esc(i ? p.name + ", photo " + (i + 1) : p.alt || p.name) + '" width="1200" height="900"' + (size || "") + ">"
      : '<span class="no-photo">Photo coming soon</span>';
  }
  // Only buyable when it's marked on sale and has a real https link.
  function onSale(p) { return p.kind === "product" && p.status === "sale" && /^https:\/\/[^\s"<>]+$/.test(p.buy_url || ""); }
  function statusText(p) { return onSale(p) ? "" : p.status === "sold_out" ? "Sold out" : "Coming soon"; }
  function pill(p) { var t = statusText(p); return t ? '<span class="pill' + (p.status === "sold_out" ? " out" : "") + '">' + t + "</span>" : ""; }
  function priceText(p) { return p.price_cents == null ? "" : money(p.price_cents); }
  var ICONS = {
    shop: '<path d="M4 10v10h16V10"/><path d="M3 10l2-6h14l2 6c0 3-4.5 3-4.5 0 0 3-4.5 3-4.5 0 0 3-4.5 3-4.5 0 0 3-4.5 3-4.5 0Z"/>',
    saved: '<path d="M12 20.5S3.5 15.5 3.5 9.3A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.5 2.4C20.5 15.5 12 20.5 12 20.5Z"/>',
    account: '<circle cx="12" cy="8" r="4"/><path d="M4 20.5c.8-4 4-6 8-6s7.2 2 8 6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.2.9-1.2 1.9"/><path d="M12 17v.1"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  };
  function icon(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + "</svg>"; }

  /* ── Reading the shop ─────────────────────────────────────────── */
  function read(path) {
    var stop = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (stop) stop.abort(); }, 8000);
    return fetch(CFG.url + "/rest/v1/" + path, { headers: { apikey: CFG.key }, signal: stop ? stop.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).finally(function () { clearTimeout(timer); });
  }
  var FIELDS = "id,kind,name,price_cents,shipping_cents,status,summary,about,includes,sizes,images,alt,sketch,buy_url";
  var inside = false; // true when an admin is looking around while the shop is closed
  function products() {
    // While it's closed, the database only gives products to a signed-in admin.
    if (inside) return client().then(function (c) { return c.from("shop_products").select(FIELDS).eq("visible", true).order("sort").order("name"); }).then(function (r) { if (r.error) throw r.error; return r.data; });
    return read("shop_products?select=" + FIELDS + "&visible=is.true&order=sort,name").catch(function () { return window.SHOP_FALLBACK; });
  }

  /* ── Accounts: the same ones as the SalaamStreet app ──────────── */
  var loading = null;
  function hasSession() { try { return !!localStorage.getItem(AUTH_KEY); } catch (e) { return false; } }
  /** The account library is big, so it's only downloaded when an account is used. */
  function client() {
    if (!loading) {
      loading = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = "/js/vendor/supabase.js";
        s.onload = resolve;
        s.onerror = function () { loading = null; reject(new Error("offline")); };
        document.head.appendChild(s);
      }).then(function () {
        return window.supabase.createClient(CFG.url, CFG.key, {
          auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: AUTH_KEY },
        });
      });
    }
    return loading;
  }
  function currentUser() {
    return client().then(function (c) { return c.auth.getSession(); }).then(function (r) { return (r.data && r.data.session && r.data.session.user) || null; });
  }
  /** Only decides what to show. The database checks again on every request. */
  function isAdmin() {
    return client().then(function (c) { return c.rpc("shop_is_admin"); }).then(function (r) { if (r.error) throw r.error; return r.data === true; });
  }
  /** "local": only this shop on this device. The app stays signed in. */
  function signOut() {
    return client().then(function (c) { return c.auth.signOut({ scope: "local" }); }).catch(function () { /* already ended */ }).then(function () {
      try { localStorage.removeItem(AUTH_KEY); } catch (e) { /* noop */ }
      window.SHOP_THEME.fromApp("");
    });
  }
  /** Where to go after signing in: only ever a page of this shop. */
  function safeNext(v) { return /^\/(saved\/|admin\/|product\/\?p=[a-z0-9-]+)?$/.test(v || "") ? v : ""; }

  /* ── Header, tabs, beta note and footer ───────────────────────── */
  function chrome() {
    var here = location.pathname.replace(/index\.html$/, "");
    // The same four places everywhere: in the header on computers, along the bottom on phones.
    var places = [["/", "shop", "Shop"], ["/saved/", "saved", "Saved"], ["/account/", "account", "Account"], ["/help/", "help", "Help"]].map(function (x) {
      return '<a href="' + x[0] + '"' + (here === x[0] ? ' aria-current="page"' : "") + ">" + icon(x[1]) + "<span>" + x[2] + "</span></a>";
    }).join("");
    $("site-head").innerHTML =
      '<div class="bar"><a class="brand" href="/"><img src="/img/icon-192.png" alt="" width="34" height="34">' +
      '<span>SalaamStreet <b>Shop</b></span><span class="beta">Beta</span></a>' +
      '<form class="search" role="search" action="/" method="get"><label class="hide" for="q">Search the shop</label>' +
      '<input id="q" name="q" type="search" placeholder="Search the shop" autocomplete="off" enterkeyhint="search" maxlength="60">' +
      '<button type="submit" aria-label="Search">' + icon("search") + "</button></form>" +
      '<nav class="places" aria-label="Main">' + places + "</nav></div>";
    var tabs = document.createElement("nav");
    tabs.className = "tabs";
    tabs.setAttribute("aria-label", "Main");
    tabs.innerHTML = places;
    document.body.appendChild(tabs);
    $("site-foot").innerHTML =
      '<ul><li><a href="' + CFG.app + '/">SalaamStreet app</a></li><li><a href="/help/">Help</a></li><li><a href="/policies/">Shipping, returns and privacy</a></li>' +
      '<li><a href="' + INSTAGRAM + '">Instagram</a></li><li><a href="https://www.tiktok.com/@salaamstreetapp">TikTok</a></li>' +
      '<li><button type="button" id="theme">Switch light or dark</button></li></ul>' +
      "<p>The SalaamStreet app stays free. You never need to buy anything to use it.</p>";
    $("theme").addEventListener("click", window.SHOP_THEME.toggle);
    read("shop_settings?select=beta_on,beta_text").then(function (r) {
      if (!r[0]) return;
      $("beta-note").hidden = !r[0].beta_on || !r[0].beta_text;
      $("beta-note").firstElementChild.textContent = r[0].beta_text;
    }, function () { /* keep the note that's already in the page */ });
  }

  /* ── Open or closed (the switch is at /admin/) ────────────────── */
  var shut = false; // closed, and we don't know yet that this is an admin
  function stop(title, text, button) {
    document.title = title + " | SalaamStreet Shop";
    $("main").innerHTML = '<div class="page"><div class="prose"><h1>' + title + "</h1><p>" + text + "</p>" + button + "</div></div>";
    $("main").hidden = false;
  }
  function closed() {
    stop("The shop is closed", "We\u2019re not open right now. Please check back soon.",
      '<p><a class="btn" href="' + CFG.app + '/">Go to the SalaamStreet app</a></p>' +
      '<p class="small">' + (hasSession() ? '<button class="text-btn" type="button" id="switch">Use another account</button>' : '<a href="/account/?next=/">Admin sign in</a>') + "</p>");
    if ($("switch")) $("switch").addEventListener("click", function () { signOut().then(function () { location.href = "/account/?next=/"; }); });
  }
  /** Shows the menus and the page. */
  function show(page) {
    document.body.classList.remove("closed");
    $("main").hidden = false;
    page();
  }
  function showInside(page) {
    shut = false;
    inside = true;
    if (!$("admin")) $("beta-note").insertAdjacentHTML("afterend", '<aside class="closed-note" aria-label="Shop closed"><p>The shop is closed. Only admins can see this page. <a href="/admin/">Open it in Admin</a></p></aside>');
    show(page);
  }
  /** Runs any page of the shop. While it's closed, only admins get past this; everyone else can only reach the sign-in form. */
  function enter(page) {
    read("shop_settings?select=closed").then(function (r) {
      if (r[0] && r[0].closed === false) return show(page);
      shut = true;
      if (!hasSession()) {
        if (!$("account") && !$("admin")) return closed();
        $("main").hidden = false; // the sign-in form, without the menus
        return page();
      }
      return isAdmin().then(function (yes) { if (yes) showInside(page); else if ($("admin")) $("main").hidden = false; else closed(); });
    }).catch(function () {
      if ($("admin")) { $("main").hidden = false; return; } // js/admin.js says what went wrong
      stop("We can\u2019t load the shop", "Check your connection and try again.", '<p><a class="btn" href="">Try again</a></p>');
    });
  }

  /* ── Home and search ──────────────────────────────────────────── */
  function card(p) {
    var price = priceText(p);
    return '<a class="card" href="' + link(p) + '">' + img(p, 0, ' loading="lazy"') +
      '<span class="card-body">' + (price ? "<b>" + price + "</b>" : "") + "<strong>" + esc(p.name) + "</strong>" + pill(p) + "</span></a>";
  }
  function plain(t) { return String(t || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9\u0600-\u06ff ]+/g, ""); }
  /** Every word has to appear somewhere; a final "s" is ignored, so "stickers" finds "sticker". */
  function matches(p, words) {
    var text = plain([p.name, p.summary, p.about].concat(p.includes).join(" "));
    return words.every(function (w) { return text.indexOf(w.length > 3 ? w.replace(/s$/, "") : w) !== -1; });
  }
  function home() {
    var box = $("q"), first = new URLSearchParams(location.search).get("q") || "";
    box.value = first.slice(0, 60);
    products().then(function (all) {
      var list = all.filter(function (p) { return p.kind === "product"; }), ideas = all.filter(function (p) { return p.kind === "idea"; });
      function show() {
        var q = box.value.trim(), words = plain(q).split(" ").filter(Boolean);
        var found = q ? list.filter(function (p) { return words.length && matches(p, words); }) : list;
        $("banner").hidden = !!q;
        $("ideas-section").hidden = !!q || !ideas.length;
        $("grid-title").textContent = !q ? "Products" : found.length === 1 ? "1 result" : found.length + " results";
        $("clear").hidden = !q;
        $("grid").innerHTML = found.length ? found.map(card).join("") : q ? "<p>Nothing matches \u201c" + esc(q) + "\u201d. Try a shorter word, like \u201cbag\u201d.</p>" : "<p>Nothing here yet. Check back soon.</p>";
        $("grid").removeAttribute("aria-busy");
      }
      function remember() { history.replaceState(null, "", box.value.trim() ? "/?q=" + encodeURIComponent(box.value.trim()) : "/"); }
      show();
      box.addEventListener("input", function () { show(); remember(); });
      box.form.addEventListener("submit", function (e) { e.preventDefault(); show(); remember(); box.blur(); window.scrollTo(0, 0); });
      $("clear").addEventListener("click", function () { box.value = ""; show(); remember(); box.focus(); });
      $("ideas").innerHTML = ideas.map(function (p) { return "<li>" + img(p, 0, ' loading="lazy"') + "<span>" + esc(p.name) + "</span></li>"; }).join("");
      if (location.hash === "#products") $("products").scrollIntoView();
    });
  }

  /* ── Product page ─────────────────────────────────────────────── */
  function product() {
    var id = new URLSearchParams(location.search).get("p");
    products().then(function (all) {
      var p = all.filter(function (x) { return x.id === id && x.kind === "product"; })[0];
      if (!p) {
        document.title = "Product not found | SalaamStreet Shop";
        $("product").innerHTML = '<div class="prose"><h1>We can\'t find that product</h1><p>It may be saved for later, or the link is mistyped. Our <a href="/help/#ramadan">Ramadan items</a> are off the shop for now.</p><p><a class="btn" href="/">See all products</a></p></div>';
        return;
      }
      document.title = p.name + " | SalaamStreet Shop";
      var price = priceText(p), sale = onSale(p);
      var more = all.filter(function (x) { return x.kind === "product" && x.id !== p.id; }).slice(0, 4);
      function fold(title, body, open) { return "<details" + (open ? " open" : "") + "><summary>" + title + "</summary><div>" + body + "</div></details>"; }
      $("product").innerHTML =
        '<nav class="crumbs" aria-label="You are here"><a href="/">Shop</a><span aria-hidden="true">/</span><span>' + esc(p.name) + '</span></nav><div class="product">' +
        "<figure><div id=\"main-photo\">" + img(p, 0) + "</div>" +
        (p.images.length > 1 ? '<div class="thumbs">' + p.images.map(function (x, i) {
          return '<button type="button" data-i="' + i + '" aria-label="Show photo ' + (i + 1) + '" aria-pressed="' + !i + '"><img src="' + esc(photo(x)) + '" alt="" width="64" height="64"></button>';
        }).join("") + "</div>" : "") +
        (p.sketch ? "<figcaption>This is a sketch. The real product may look different.</figcaption>" : "") + "</figure>" +
        '<div class="info"><h1>' + esc(p.name) + "</h1>" +
        '<p class="price">' + (price ? "<b>" + price + "</b>" : "") + pill(p) + "</p>" +
        (p.status === "soon" ? '<p class="small">' + (price ? "Planned price. " : "") + "This isn\u2019t for sale yet.</p>" : p.status === "sold_out" ? '<p class="small">You can\u2019t buy this right now.</p>' : "") +
        (p.shipping_cents == null ? "" : '<p class="ship"><b>Shipping:</b> ' + money(p.shipping_cents) + " in the US</p>") +
        (p.sizes.length ? '<p class="sizes"><b>Sizes:</b> ' + p.sizes.map(esc).join(", ") + "</p>" : "") +
        (sale ? '<a class="btn" href="' + esc(p.buy_url) + '" rel="noopener">Buy now</a>' : "") +
        '<button class="btn' + (sale ? " quiet" : "") + '" type="button" id="save" aria-pressed="false">Save for later</button><p class="small" id="save-note" role="status"></p>' +
        (sale ? '<p class="small">' + (p.sizes.length ? "Pick your size at checkout. " : "") + "You pay on our checkout partner\u2019s site. This shop never sees your card details.</p>" : "") +
        '<div class="folds">' + fold("About", '<p class="about">' + esc(p.about || p.summary) + "</p>", true) +
        (p.includes.length ? fold(p.status === "soon" ? "What we\u2019re planning to include" : "What you get", "<ul>" + p.includes.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>") : "") +
        fold("Shipping and returns", '<p>' + (p.shipping_cents == null ? "" : "Standard shipping for one is " + money(p.shipping_cents) + ". ") + 'It\u2019s made after you order. We plan to start with US addresses. If something arrives damaged or wrong, tell us within 14 days. <a href="/policies/">Read the details</a></p>') +
        "</div></div></div>" +
        (more.length ? '<section class="more"><h2>More from the shop</h2><div class="grid">' + more.map(card).join("") + "</div></section>" : "");
      [].forEach.call(document.querySelectorAll(".thumbs button"), function (b) {
        b.addEventListener("click", function () {
          $("main-photo").innerHTML = img(p, Number(b.dataset.i));
          [].forEach.call(document.querySelectorAll(".thumbs button"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        });
      });
      saveButton(p);
    });
  }
  function saveButton(p) {
    var b = $("save"), user = null;
    function show(on) { b.setAttribute("aria-pressed", String(on)); b.innerHTML = icon("saved") + (on ? "Saved" : "Save for later"); }
    show(false);
    if (hasSession()) {
      b.disabled = true;
      currentUser().then(function (u) {
        user = u;
        if (!u) return null;
        return client().then(function (c) { return c.from("shop_saved").select("product_id").eq("product_id", p.id); }).then(function (r) { show(!!(r.data && r.data.length)); });
      }).catch(function () { /* the button still explains itself when pressed */ }).then(function () { b.disabled = false; });
    }
    b.addEventListener("click", function () {
      if (!user) { location.href = "/account/?next=" + encodeURIComponent(link(p)); return; }
      var on = b.getAttribute("aria-pressed") !== "true";
      b.disabled = true;
      $("save-note").textContent = "";
      client().then(function (c) {
        return on ? c.from("shop_saved").insert({ user_id: user.id, product_id: p.id }) : c.from("shop_saved").delete().eq("product_id", p.id);
      }).then(function (r) {
        if (r.error && r.error.code !== "23505") throw r.error; // 23505: it was saved already
        show(on);
        $("save-note").innerHTML = on ? 'Find it in <a href="/saved/">Saved</a>.' : "";
      }).catch(function () { $("save-note").textContent = "That didn't work. Check your connection and try again."; }).then(function () { b.disabled = false; });
    });
  }

  /* ── Account page ─────────────────────────────────────────────── */
  function account() {
    var q = new URLSearchParams(location.search), next = safeNext(q.get("next")), problem = "";
    if (next) try { sessionStorage.setItem(NEXT_KEY, next); } catch (e) { /* they just stay here */ }
    if (q.get("error") || q.get("error_description")) problem = "Google sign-in didn't finish. Please try again.";
    if (!hasSession() && !q.get("code")) return signIn(problem);
    currentUser().then(function (u) {
      if (q.get("code") || q.get("error")) history.replaceState(null, "", "/account/");
      if (u) signedIn(u); else signIn(problem || (q.get("code") ? "Google sign-in didn't finish. Please try again." : ""));
    }, function () { signIn("We couldn't reach the account server. Check your connection and try again."); });
  }
  function signIn(problem) {
    $("account").innerHTML = "<h1>Sign in</h1><p>Use your SalaamStreet account. It's the same one as in the app.</p>" +
      '<p class="error" id="error" role="alert"></p>' +
      '<button class="btn" type="button" id="google">Continue with Google</button>' +
      '<p class="or">or use your email</p>' +
      '<form id="signin" novalidate><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" required>' +
      '<label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required>' +
      '<button class="btn quiet" type="submit">Sign in</button></form>' +
      '<p class="small">No account or forgot your password? <a href="' + CFG.app + '/#/account">Do that in the app</a>, then come back.</p>' +
      '<p class="small">By signing in, you agree to the <a href="' + CFG.app + '/terms/">SalaamStreet terms</a>.</p>';
    var error = $("error");
    error.textContent = problem || "";
    function busy(on) { [].forEach.call(document.querySelectorAll("#account button"), function (b) { b.disabled = on; }); }
    $("google").addEventListener("click", function () {
      busy(true);
      client().then(function (c) {
        return c.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/account/", queryParams: { prompt: "select_account" } } });
      }).then(function (r) { if (r.error) throw r.error; }).catch(function () { busy(false); error.textContent = "Google sign-in couldn't open. Check your connection and try again."; });
    });
    $("signin").addEventListener("submit", function (e) {
      e.preventDefault();
      var email = $("email").value.trim(), password = $("password").value;
      error.textContent = "";
      if (!email || !password) { error.textContent = "Enter your email and password."; $(email ? "password" : "email").focus(); return; }
      busy(true);
      client().then(function (c) { return c.auth.signInWithPassword({ email: email, password: password }); }).then(function (r) {
        if (r.error) throw r.error;
        signedIn(r.data.user);
      }).catch(function (x) {
        busy(false);
        error.textContent = x && x.code === "invalid_credentials" ? "That email and password don't match. If you usually sign in with Google, use the Google button."
          : x && x.code === "email_not_confirmed" ? "Open the email we sent you and confirm your address first."
          : x && x.status === 429 ? "Too many tries. Wait a minute, then try again." : "We couldn't sign you in. Check your connection and try again.";
      });
    });
  }
  function signedIn(user) {
    var next = "";
    try { next = safeNext(sessionStorage.getItem(NEXT_KEY)); sessionStorage.removeItem(NEXT_KEY); } catch (e) { /* stay here */ }
    if (next) { location.replace(next); return; }
    if (shut) {
      isAdmin().then(function (yes) { if (yes) showInside(function () { signedIn(user); }); else closed(); }, closed);
      return;
    }
    $("account").innerHTML = '<h1 id="hello">Your account</h1><p class="small">' + esc(user.email || "") + "</p>" +
      '<ul class="rows"><li><a href="/saved/">Saved products</a></li><li><a href="' + CFG.app + '/#/account">Change name, email or password<span>Opens the SalaamStreet app</span></a></li>' +
      '<li><a href="/help/">Help</a></li><li><a href="/policies/">Shipping, returns and privacy</a></li></ul>' +
      "<h2>Orders</h2><p>Your orders aren\u2019t shown here yet. Check the email from the checkout.</p>" +
      '<p><button class="btn quiet" type="button" id="signout">Sign out of the shop</button></p>';
    $("signout").addEventListener("click", function () {
      signOut().then(function () { location.href = "/account/"; });
    });
    isAdmin().then(function (yes) {
      if (yes) document.querySelector("#account .rows").insertAdjacentHTML("afterbegin", '<li><a href="/admin/">Admin<span>Products, prices and profit</span></a></li>');
    }).catch(function () { /* everything else still works */ });
    client().then(function (c) {
      c.from("profiles").select("display_name").eq("id", user.id).maybeSingle().then(function (r) {
        if (r.data && r.data.display_name) $("hello").textContent = "Salaam, " + r.data.display_name;
      });
      // The only app setting the shop asks for.
      c.from("sync_records").select("value").eq("col", "pref").eq("key", "theme").eq("deleted", false).maybeSingle().then(function (r) {
        if (r.data) window.SHOP_THEME.fromApp(r.data.value);
      });
    }).catch(function () { /* the page works without the name and theme */ });
  }

  /* ── Saved page ───────────────────────────────────────────────── */
  function saved() {
    function guest() {
      $("saved").innerHTML = "<p>Sign in to keep a list of products you like. It works on all your devices.</p>" +
        '<p><a class="btn" href="/account/?next=/saved/">Sign in</a></p><p><a href="/">Keep browsing</a></p>';
    }
    if (!hasSession()) return guest();
    currentUser().then(function (u) {
      if (!u) return guest();
      return client().then(function (c) { return Promise.all([c.from("shop_saved").select("product_id").order("created_at", { ascending: false }), products()]); }).then(function (r) {
        if (r[0].error) throw r[0].error;
        var list = r[0].data.map(function (s) { return r[1].filter(function (p) { return p.id === s.product_id && p.kind === "product"; })[0]; }).filter(Boolean);
        $("saved").innerHTML = list.length ? '<div class="grid">' + list.map(card).join("") + "</div>"
          : '<p>Nothing saved yet. Open a product and press \u201cSave for later\u201d.</p><p><a class="btn" href="/">See the products</a></p>';
      });
    }).catch(function () { $("saved").innerHTML = "<p>We couldn\u2019t load your saved products. Check your connection and try again.</p>"; });
  }

  function contact() {
    $("contact").innerHTML = CFG.contactEmail
      ? 'Email <a href="mailto:' + esc(CFG.contactEmail) + '">' + esc(CFG.contactEmail) + "</a>."
      : 'Use our <a href="' + esc(CFG.issuesUrl) + '">public question page on GitHub</a>. Anyone can read it, so don\'t post your address, email or anything private there.';
  }

  window.SHOP = { esc: esc, client: client, currentUser: currentUser, hasSession: hasSession, isAdmin: isAdmin, signOut: signOut }; // for js/admin.js
  document.body.classList.add("closed"); // no menus until we know it's open
  chrome();
  enter(function () {
    if ($("grid")) home();
    if ($("product")) product();
    if ($("account")) account();
    if ($("saved")) saved();
    if ($("contact")) contact();
    if (location.hash && !$("grid") && !$("admin") && $(location.hash.slice(1))) $(location.hash.slice(1)).scrollIntoView();
  });
})();
