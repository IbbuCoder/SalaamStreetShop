/* SalaamStreet Shop: shop.js
   The header, footer, product pages and account page. Products come from the
   database, where they're managed in the Admin Panel (salaamstreet.com/#/admin/shop). */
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
  function statusText(p) { return onSale(p) ? "Available now" : p.status === "sold_out" ? "Sold out" : "Coming soon"; }
  function priceText(p) { return p.price_cents == null ? "" : (p.status === "soon" ? "About " : "") + money(p.price_cents); }

  /* ── Reading the shop ─────────────────────────────────────────── */
  function read(path) {
    var stop = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (stop) stop.abort(); }, 8000);
    return fetch(CFG.url + "/rest/v1/" + path, { headers: { apikey: CFG.key }, signal: stop ? stop.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).finally(function () { clearTimeout(timer); });
  }
  var FIELDS = "id,kind,name,price_cents,status,summary,about,includes,sizes,images,alt,sketch,buy_url";
  function products() {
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
  /** Where to go after signing in: only ever a page of this shop. */
  function safeNext(v) { return /^\/(product\/\?p=[a-z0-9-]+)?$/.test(v || "") ? v : ""; }

  /* ── Header, beta note and footer ─────────────────────────────── */
  function chrome() {
    $("site-head").innerHTML =
      '<a class="brand" href="/"><img src="/img/icon-192.png" alt="" width="34" height="34">' +
      '<span>Salaam<b>Street</b> Shop</span><span class="beta">Beta</span></a>' +
      '<nav aria-label="Main"><a href="/#products">Products</a><a href="/help/">Help</a><a href="/account/">Account</a>' +
      '<a class="to-app" href="' + CFG.app + '/">Open the app</a>' +
      '<button type="button" id="theme" aria-label="Switch between light and dark">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/></svg></button></nav>';
    $("theme").addEventListener("click", window.SHOP_THEME.toggle);
    $("site-foot").innerHTML =
      "<p>The SalaamStreet app stays free. The shop is separate, and you never need to buy anything to use the app.</p>" +
      '<p><a href="' + CFG.app + '/">SalaamStreet app</a><a href="/help/">Help</a><a href="/policies/">Shipping, returns and privacy</a>' +
      '<a href="' + INSTAGRAM + '">Instagram</a><a href="https://www.tiktok.com/@salaamstreetapp">TikTok</a></p>';
    read("shop_settings?select=beta_on,beta_text").then(function (r) {
      if (!r[0]) return;
      $("beta-note").hidden = !r[0].beta_on || !r[0].beta_text;
      $("beta-note").firstElementChild.textContent = r[0].beta_text;
    }, function () { /* keep the note that's already in the page */ });
  }

  /* ── Home ─────────────────────────────────────────────────────── */
  function card(p) {
    var price = priceText(p);
    return '<a class="card" href="' + link(p) + '">' + img(p, 0, ' loading="lazy"') +
      '<span class="card-body"><strong>' + esc(p.name) + "</strong>" + (p.summary ? "<span>" + esc(p.summary) + "</span>" : "") +
      '<span class="card-foot">' + (price ? "<b>" + price + "</b>" : "") + "<span>" + statusText(p) + "</span></span></span></a>";
  }
  function home() {
    products().then(function (all) {
      var list = all.filter(function (p) { return p.kind === "product"; }), ideas = all.filter(function (p) { return p.kind === "idea"; });
      $("grid").innerHTML = list.length ? list.map(card).join("") : "<p>Nothing here yet. Check back soon.</p>";
      $("grid").removeAttribute("aria-busy");
      $("ideas-section").hidden = !ideas.length;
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
        $("product").innerHTML = '<div class="prose"><h1>We can\'t find that product</h1><p>It may have been taken down, or the link is mistyped.</p><p><a class="btn" href="/#products">See all products</a></p></div>';
        return;
      }
      document.title = p.name + " | SalaamStreet Shop";
      var price = priceText(p);
      var buy = onSale(p)
        ? '<a class="btn" href="' + esc(p.buy_url) + '" rel="noopener">Buy' + (price ? " for " + price : "") + "</a>" +
          '<p class="small">You pay on our checkout partner\'s site. This shop never sees your card details.</p>'
        : '<button class="btn" type="button" disabled>' + statusText(p) + "</button>" +
          '<p class="small">You can\'t buy this right now. Follow <a href="' + INSTAGRAM + '">@salaamstreetapp</a> for news.</p>';
      $("product").innerHTML =
        '<p class="back"><a href="/#products">All products</a></p><div class="product">' +
        "<figure><div id=\"main-photo\">" + img(p, 0) + "</div>" +
        (p.images.length > 1 ? '<div class="thumbs">' + p.images.map(function (x, i) {
          return '<button type="button" data-i="' + i + '" aria-label="Show photo ' + (i + 1) + '" aria-pressed="' + !i + '"><img src="' + esc(photo(x)) + '" alt="" width="88" height="66"></button>';
        }).join("") + "</div>" : "") +
        (p.sketch ? "<figcaption>Concept sketch. The finished product may look different.</figcaption>" : "") + "</figure>" +
        "<div><h1>" + esc(p.name) + "</h1>" + (price ? '<p class="price">' + price + (p.status === "soon" ? " <span>Planned price, before shipping</span>" : "") + "</p>" : "") +
        '<p class="about">' + esc(p.about || p.summary) + "</p>" + buy +
        '<button class="btn quiet" type="button" id="save" aria-pressed="false">Save for later</button><p class="small" id="save-note" role="status"></p>' +
        (p.sizes.length ? "<h2>Sizes</h2><p>" + p.sizes.map(esc).join(", ") + "</p>" : "") +
        (p.includes.length ? "<h2>" + (p.status === "soon" ? "What we're planning to include" : "What you get") + "</h2><ul>" + p.includes.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "") +
        "</div></div>";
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
    function show(on) { b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "Saved" : "Save for later"; }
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
        $("save-note").innerHTML = on ? 'See it in <a href="/account/">your account</a>.' : "";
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
    $("account").innerHTML = '<h1 id="hello">Your account</h1><p class="small">' + esc(user.email || "") + "</p>" +
      '<h2>Saved products</h2><div id="saved" aria-busy="true"><p>Loading…</p></div>' +
      "<h2>Orders</h2><p>The shop isn't taking orders yet.</p>" +
      '<h2>Settings</h2><p>Change your name, email or password <a href="' + CFG.app + '/#/account">in the SalaamStreet app</a>.</p>' +
      '<p><button class="btn quiet" type="button" id="signout">Sign out of the shop</button></p>';
    $("signout").addEventListener("click", function () {
      // "local": only this shop on this device. The app stays signed in.
      client().then(function (c) { return c.auth.signOut({ scope: "local" }); }).catch(function () { /* already ended */ }).then(function () {
        try { localStorage.removeItem(AUTH_KEY); } catch (e) { /* noop */ }
        window.SHOP_THEME.fromApp("");
        location.href = "/account/";
      });
    });
    client().then(function (c) {
      c.from("profiles").select("display_name").eq("id", user.id).maybeSingle().then(function (r) {
        if (r.data && r.data.display_name) $("hello").textContent = "Salaam, " + r.data.display_name;
      });
      // The only app setting the shop asks for.
      c.from("sync_records").select("value").eq("col", "pref").eq("key", "theme").eq("deleted", false).maybeSingle().then(function (r) {
        if (r.data) window.SHOP_THEME.fromApp(r.data.value);
      });
      return Promise.all([c.from("shop_saved").select("product_id").order("created_at", { ascending: false }), products()]);
    }).then(function (r) {
      if (r[0].error) throw r[0].error;
      var list = r[0].data.map(function (s) { return r[1].filter(function (p) { return p.id === s.product_id && p.kind === "product"; })[0]; }).filter(Boolean);
      $("saved").className = "grid";
      $("saved").innerHTML = list.length ? list.map(card).join("") : '<p>Nothing saved yet. <a href="/#products">See the products</a></p>';
    }).catch(function () { $("saved").innerHTML = "<p>We couldn't load your saved products. Try again in a bit.</p>"; })
      .then(function () { $("saved").removeAttribute("aria-busy"); });
  }

  function contact() {
    $("contact").innerHTML = CFG.contactEmail
      ? 'Email <a href="mailto:' + esc(CFG.contactEmail) + '">' + esc(CFG.contactEmail) + "</a>."
      : 'Use our <a href="' + esc(CFG.issuesUrl) + '">public question page on GitHub</a>. Anyone can read it, so don\'t post your address, email or anything private there.';
  }

  chrome();
  if ($("grid")) home();
  if ($("product")) product();
  if ($("account")) account();
  if ($("contact")) contact();
})();
