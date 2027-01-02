/* SalaamStreet Shop: admin.js (only on /admin/)
   The Admin page: the Shop tab (products, photos, the beta note) and the
   Printify tab (costs, profit, shipping, links).
   Hiding this page is NOT the protection. Every request carries the person's own
   session, and Postgres checks the admin list each time (public.shop_is_admin()
   and Row Level Security). Every change is in the app's Admin Panel, under Log. */
(function () {
  "use strict";
  var CFG = window.SHOP_CONFIG, SHOP = window.SHOP, BUCKET = "shop-images";
  var $ = function (id) { return document.getElementById(id); }, esc = SHOP.esc;
  var st = { tab: "shop" };
  var TABS = [["shop", "Shop"], ["printify", "Printify"]];
  var ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    download: '<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6"/>',
  };
  function icon(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + "</svg>"; }
  function money(n) { return "$" + n.toFixed(2); }
  function today() { var d = new Date(), two = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); }
  function badge(cls, text) { return '<span class="badge ' + cls + '">' + esc(text) + "</span>"; }
  function card(title, body, extra) { return '<section class="panel"><div class="panel-title"><h2>' + esc(title) + "</h2>" + (extra || "") + "</div>" + body + "</section>"; }
  function refreshBtn() { return '<button class="icon-btn" type="button" data-act="refresh" aria-label="Refresh">' + icon("refresh") + "</button>"; }
  function showErr(msg) { $("adm-err").textContent = msg || ""; }
  var toastTimer = 0;
  function toast(msg) {
    $("adm-toast").textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $("adm-toast").textContent = ""; }, 3500);
  }

  /* ── Shop ─────────────────────────────────────────────────────── */
  var STATUS = [["soon", "Coming soon"], ["sale", "On sale"], ["sold_out", "Sold out"]];
  var MAX_PHOTOS = 6;
  /** Run a query with the admin's session. Resolves to its data, or null after showing what went wrong. */
  function db(run, onFail) {
    return SHOP.client().then(run).then(function (r) {
      if (!r.error) return r.data === undefined || r.data === null ? true : r.data;
      var e = r.error, msg = e.message || "";
      msg = e.code === "23505" ? "A product already uses that web address. Pick another."
        : /shop_sale_needs_link/.test(msg) ? "“On sale” needs a checkout link."
        : e.code === "42501" || /row-level security/.test(msg) ? "Your account can\u2019t change the shop. Sign in with your admin Google account."
        : e.code === "PGRST205" || e.code === "42P01" ? "The shop isn\u2019t set up in the database yet (backend/supabase-schema.sql in the app\u2019s repo)."
        : e.code === "23514" ? "One of the boxes has something the shop can\u2019t use. Check the lengths and links."
        : msg || "Couldn\u2019t save.";
      (onFail || showErr)(msg);
      return null;
    }, function () { (onFail || showErr)("Couldn\u2019t reach the server. Check your connection and try again."); return null; });
  }
  function photoUrl(p) { return p.indexOf("/img/") === 0 ? p : CFG.url + "/storage/v1/object/public/" + BUCKET + "/" + p; }
  function slug(s) { return String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f'\u2019]/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, ""); }
  function shopPrice(p) { return p.price_cents == null ? "No price yet" : money(p.price_cents / 100); }

  function drawShop() {
    st.edit = null;
    Promise.all([
      db(function (c) { return c.from("shop_products").select("*").order("sort").order("name"); }),
      db(function (c) { return c.from("shop_settings").select("*").maybeSingle(); }),
    ]).then(function (r) {
      if (st.tab !== "shop") return;
      if (!r[0]) { $("adm-panel").innerHTML = card("Shop", '<p class="muted">Couldn\u2019t load the products.</p>', refreshBtn("shop")); return; }
      st.shop = Array.isArray(r[0]) ? r[0] : [];
      var s = r[1] && r[1].beta_text !== undefined ? r[1] : { beta_on: true, beta_text: "" };
      $("adm-panel").innerHTML =
        card("Open or closed", shopSwitch("adm-open", "Shop is open", "When it\u2019s off, only admins can see the shop.", s.closed === false) +
          '<p class="muted" id="adm-open-out" role="status"></p>') +
        card("Products", '<p class="muted">Changes show in <a href="/">the shop</a> straight away.</p>' +
          '<div class="adm-actions mt-1"><button class="btn btn-sm" type="button" data-act="shop-new">' + icon("plus") + "<span>Add a product</span></button></div>" +
          shopRows("product", "No products yet.") +
          '<h3 class="adm-h3">Ideas (shown at the bottom, can\u2019t be bought)</h3>' + shopRows("idea", "No ideas yet."), refreshBtn("shop")) +
        card("Beta note", '<form class="adm-banner" id="adm-shop-beta"><label class="field-l" for="adm-beta-text"><b>Text</b></label>' +
          '<textarea class="input" id="adm-beta-text" rows="2" maxlength="200">' + esc(s.beta_text) + "</textarea>" +
          '<div class="lab-kill row-between"><div><b>Show it</b><p class="muted">Shown at the top of every shop page.</p></div>' +
          '<label class="switch"><input type="checkbox" id="adm-beta-on"' + (s.beta_on ? " checked" : "") + ' aria-label="Show the beta note" /><span class="trk"></span><span class="th"></span></label></div>' +
          '<div class="lab-set-foot"><button class="btn btn-sm" type="submit">Save note</button><span class="muted" id="adm-beta-out" role="status"></span></div></form>');
    });
  }
  function shopRows(kind, empty) {
    var list = st.shop.filter(function (p) { return p.kind === kind; });
    if (!list.length) return '<p class="muted">' + empty + "</p>";
    return '<div class="adm-list mt-1">' + list.map(function (p, i) {
      var id = esc(p.id), name = esc(p.name);
      return '<div class="adm-post adm-shop-row">' + (p.images[0] ? '<img class="adm-shop-img" src="' + esc(photoUrl(p.images[0])) + '" alt="" width="64" height="48" loading="lazy" />' : '<span class="adm-shop-img"></span>') +
        '<div class="adm-post-main"><b>' + name + '</b><span class="lab-badges">' +
          (p.visible ? "" : badge("badge-muted", "Hidden")) + (kind === "product" ? badge(p.status === "sale" ? "badge-ok" : "badge-muted", STATUS.filter(function (x) { return x[0] === p.status; })[0][1]) + '<span class="muted">' + esc(shopPrice(p)) + "</span>" : "") + "</span></div>" +
        '<div class="adm-shop-acts"><button class="icon-btn" type="button" data-act="shop-up" data-id="' + id + '" aria-label="Move ' + name + ' up"' + (i ? "" : " disabled") + '>↑</button>' +
        '<button class="icon-btn" type="button" data-act="shop-down" data-id="' + id + '" aria-label="Move ' + name + ' down"' + (i < list.length - 1 ? "" : " disabled") + '>↓</button>' +
        '<button class="btn btn-outline btn-sm" type="button" data-act="shop-edit" data-id="' + id + '" aria-label="Edit ' + name + '">Edit</button></div></div>';
    }).join("") + "</div>";
  }
  function shopField(id, label, control, hint) {
    return '<div class="field"><label for="' + id + '">' + label + "</label>" + control + (hint ? '<span class="tiny">' + hint + "</span>" : "") + "</div>";
  }
  function shopSwitch(id, title, text, on) {
    return '<div class="lab-kill row-between"><div><b>' + title + '</b><p class="muted">' + text + '</p></div><label class="switch"><input type="checkbox" id="' + id + '"' + (on ? " checked" : "") +
      ' aria-label="' + title + '" /><span class="trk"></span><span class="th"></span></label></div>';
  }
  /** The add/edit form. st.edit holds the product as saved and its photos: { path } already online, or { blob, url } waiting to be uploaded. */
  function shopForm(p) {
    var isNew = !p;
    p = p || { id: "", kind: "product", name: "", price_cents: null, status: "soon", visible: true, summary: "", about: "", includes: [], sizes: [], images: [], alt: "", sketch: false, buy_url: "" };
    st.edit = { p: p, isNew: isNew, photos: p.images.map(function (x) { return { path: x }; }) };
    var input = function (id, v, extra) { return '<input class="input" id="' + id + '" value="' + esc(v == null ? "" : v) + '" ' + (extra || "") + " />"; };
    $("adm-panel").innerHTML = card(isNew ? "Add a product" : "Edit " + p.name,
      '<form class="adm-shop-form" id="adm-shop-form" novalidate>' +
        shopField("sh-name", "Name", input("sh-name", p.name, 'maxlength="80" required autocomplete="off"')) +
        (isNew ? shopField("sh-id", "Web address", input("sh-id", "", 'maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false"'), "Filled in from the name. It can\u2019t be changed later.") : "") +
        '<div class="lab-set-grid">' +
          shopField("sh-kind", "Type", '<select class="input" id="sh-kind"><option value="product"' + (p.kind === "product" ? " selected" : "") + '>Product</option><option value="idea"' + (p.kind === "idea" ? " selected" : "") + ">Idea (can\u2019t be bought)</option></select>") +
          shopField("sh-price", "Price in dollars", input("sh-price", p.price_cents == null ? "" : (p.price_cents / 100).toFixed(2), 'inputmode="decimal" placeholder="20.00" autocomplete="off"'), "Leave empty if you haven\u2019t decided.") +
          shopField("sh-status", "Status", '<select class="input" id="sh-status">' + STATUS.map(function (o) { return '<option value="' + o[0] + '"' + (p.status === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>") +
        "</div>" +
        shopField("sh-url", "Checkout link", input("sh-url", p.buy_url, 'type="url" maxlength="500" placeholder="https://" autocomplete="off"'), "Needed for \u201cOn sale\u201d. The Buy button opens it.") +
        shopField("sh-summary", "Short line", input("sh-summary", p.summary, 'maxlength="160"'), "Shown under the name on the home page.") +
        shopField("sh-about", "Description", '<textarea class="input" id="sh-about" rows="4" maxlength="2000">' + esc(p.about) + "</textarea>") +
        shopField("sh-includes", "What\u2019s included", '<textarea class="input" id="sh-includes" rows="4">' + esc(p.includes.join("\n")) + "</textarea>", "One thing per line, up to 12.") +
        shopField("sh-sizes", "Sizes", input("sh-sizes", p.sizes.join(", "), 'placeholder="S, M, L, XL"'), "Separate with commas. Leave empty if there\u2019s only one.") +
        '<fieldset class="adm-shop-photos"><legend>Photos</legend><div id="sh-photos"></div>' +
          '<input class="visually-hidden" id="sh-file" type="file" accept="image/*" multiple /><label class="btn btn-outline btn-sm" for="sh-file">' + icon("plus") + "<span>Add photos</span></label>" +
          '<p class="tiny">Up to ' + MAX_PHOTOS + ". The first one is the main photo. They\u2019re made smaller, and hidden details like location are removed.</p></fieldset>" +
        shopField("sh-alt", "Describe the main photo", input("sh-alt", p.alt, 'maxlength="200"'), "For people who can\u2019t see it.") +
        shopSwitch("sh-sketch", "This is a sketch", "Adds a note that the real product may look different.", p.sketch) +
        shopSwitch("sh-visible", "Show in the shop", "Turn this off to keep it as a draft.", p.visible) +
        '<p class="field-error" id="sh-err" role="alert"></p>' +
        '<div class="adm-actions"><button class="btn" type="submit" id="sh-save">' + (isNew ? "Add product" : "Save changes") + '</button><button class="btn btn-ghost" type="button" data-act="shop-back">Cancel</button>' +
          (isNew ? "" : '<button class="btn btn-ghost adm-shop-del" type="button" data-act="shop-delete">Delete</button>') + "</div></form>");
    drawPhotos();
    if (isNew) $("sh-name").oninput = function () { if (!st.edit.ownId) $("sh-id").value = slug(this.value); };
    if (isNew) $("sh-id").oninput = function () { st.edit.ownId = !!this.value; };
    $("sh-file").onchange = function () { addPhotos(this); };
    $("sh-name").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  function drawPhotos() {
    var ph = st.edit.photos;
    $("sh-photos").innerHTML = ph.map(function (x, i) {
      return '<div class="adm-photo"><img src="' + esc(x.url || photoUrl(x.path)) + '" alt="Photo ' + (i + 1) + '" />' +
        (i ? '<button class="btn btn-ghost btn-sm" type="button" data-act="photo-first" data-i="' + i + '">Make main</button>' : '<span class="badge badge-ok">Main</span>') +
        '<button class="btn btn-ghost btn-sm" type="button" data-act="photo-remove" data-i="' + i + '" aria-label="Remove photo ' + (i + 1) + '">Remove</button></div>';
    }).join("");
  }
  /** Draw a photo again at up to 1600px. This also drops its location and camera details. */
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("bad image")); };
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas"), x = c.getContext("2d");
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); // see-through pictures get a white background
        x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) {
          if (b && b.type === "image/webp") return resolve(b);
          c.toBlob(function (j) { if (j) resolve(j); else reject(new Error("no blob")); }, "image/jpeg", 0.86); // Safari can't write WebP
        }, "image/webp", 0.84);
      };
      img.src = url;
    });
  }
  function addPhotos(input) {
    var edit = st.edit, err = $("sh-err"), files = [].slice.call(input.files || []);
    input.value = "";
    err.textContent = "";
    if (edit.photos.length + files.length > MAX_PHOTOS) { err.textContent = "A product can have up to " + MAX_PHOTOS + " photos."; files = files.slice(0, Math.max(0, MAX_PHOTOS - edit.photos.length)); }
    files.reduce(function (before, f) {
      return before.then(function () { return shrink(f); }).then(function (b) {
        if (st.edit !== edit || edit.photos.length >= MAX_PHOTOS) return;
        edit.photos.push({ blob: b, url: URL.createObjectURL(b) });
        drawPhotos();
      }, function () { if (st.edit === edit && $("sh-err")) $("sh-err").textContent = "\u201c" + f.name + "\u201d couldn\u2019t be opened as a photo. Try a JPG or PNG."; });
    }, Promise.resolve());
  }
  function removePhotos(paths) {
    paths = paths.filter(function (x) { return x && x.indexOf("/img/") !== 0; }); // /img/ files belong to the shop's own site
    return paths.length ? db(function (c) { return c.storage.from(BUCKET).remove(paths); }, function () { /* a leftover file is harmless */ }) : Promise.resolve(true);
  }
  function lines(v, sep) { return v.split(sep).map(function (x) { return x.trim(); }).filter(Boolean); }
  function saveShop() {
    var edit = st.edit, err = $("sh-err"), save = $("sh-save"), v = function (id) { return $(id).value.trim(); };
    function stop(msg, id) { err.textContent = msg; save.disabled = false; save.textContent = edit.isNew ? "Add product" : "Save changes"; if (id) $(id).focus(); }
    err.textContent = "";
    var id = edit.isNew ? slug(v("sh-id") || v("sh-name")) : edit.p.id, price = v("sh-price").replace(/^\$/, "");
    if (!v("sh-name")) return stop("Give it a name.", "sh-name");
    if (!id) return stop("Write a web address with English letters, such as prayer-mat.", "sh-id");
    if (price && (!/^\d+(\.\d{1,2})?$/.test(price) || Number(price) > 10000)) return stop("Write the price like 20 or 20.50.", "sh-price");
    if (v("sh-url") && !/^https:\/\/[^\s"<>]+$/.test(v("sh-url"))) return stop("The checkout link has to start with https://", "sh-url");
    if (v("sh-status") === "sale" && v("sh-kind") === "product" && !v("sh-url")) return stop("\u201cOn sale\u201d needs a checkout link.", "sh-url");
    var row = {
      kind: v("sh-kind"), name: v("sh-name"), price_cents: price ? Math.round(Number(price) * 100) : null, status: v("sh-kind") === "idea" ? "soon" : v("sh-status"), buy_url: v("sh-url") || null,
      summary: v("sh-summary"), about: v("sh-about"), includes: lines($("sh-includes").value, "\n"), sizes: lines($("sh-sizes").value, ","), alt: v("sh-alt"), sketch: $("sh-sketch").checked, visible: $("sh-visible").checked,
    };
    if (row.includes.length > 12 || row.sizes.length > 12) return stop("Use up to 12 lines and 12 sizes.");
    save.disabled = true;
    save.textContent = "Saving…";
    var uploaded = [], message = "";
    function note(m) { message = m; }
    edit.photos.reduce(function (before, x) {
      return before.then(function (ok) {
        if (!ok || x.path) return ok;
        var path = id + "/" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10) + (x.blob.type === "image/webp" ? ".webp" : ".jpg");
        return db(function (c) { return c.storage.from(BUCKET).upload(path, x.blob, { contentType: x.blob.type, cacheControl: "31536000" }); }, note)
          .then(function (r) { if (r) { x.newPath = path; uploaded.push(path); } return !!r; });
      });
    }, Promise.resolve(true)).then(function (ok) {
      if (!ok) return null;
      row.images = edit.photos.map(function (x) { return x.path || x.newPath; });
      return db(function (c) {
        if (!edit.isNew) return c.from("shop_products").update(row).eq("id", id).select("id").single();
        row.id = id;
        row.sort = (st.shop || []).reduce(function (m, p) { return Math.max(m, p.sort); }, 0) + 10;
        return c.from("shop_products").insert(row).select("id").single();
      }, note);
    }).then(function (saved) {
      if (!saved) { removePhotos(uploaded); if (st.edit === edit && $("sh-err")) stop(message || "Couldn\u2019t save."); return; }
      removePhotos(edit.p.images.filter(function (x) { return row.images.indexOf(x) === -1; }));
      toast(edit.isNew ? "Product added." : "Saved.");
      if (st.tab === "shop") draw();
    });
  }
  /** Shop buttons; returns true when it handled the click. */
  function shopClick(act, b) {
    var find = function (id) { return (st.shop || []).filter(function (p) { return p.id === id; })[0]; };
    if (act === "shop-new") { shopForm(null); return true; }
    if (act === "shop-edit") { shopForm(find(b.getAttribute("data-id"))); return true; }
    if (act === "shop-back") { draw(); return true; }
    if (act === "photo-remove" || act === "photo-first") {
      var x = st.edit.photos.splice(Number(b.getAttribute("data-i")), 1)[0];
      if (act === "photo-first") st.edit.photos.unshift(x);
      drawPhotos();
      return true;
    }
    if (act === "shop-delete") {
      var p = st.edit.p;
      if (!confirm("Delete \u201c" + p.name + "\u201d and its photos? This can\u2019t be undone. To take it off the shop but keep it, turn off \u201cShow in the shop\u201d instead.")) return true;
      b.disabled = true;
      db(function (c) { return c.from("shop_products").delete().eq("id", p.id).select("id").single(); }).then(function (r) {
        b.disabled = false;
        if (!r) return;
        removePhotos(p.images);
        toast("Product deleted.");
        draw();
      });
      return true;
    }
    if (act === "shop-up" || act === "shop-down") {
      var me = find(b.getAttribute("data-id")), list = st.shop.filter(function (q) { return q.kind === me.kind; }), i = list.indexOf(me), j = i + (act === "shop-up" ? -1 : 1);
      if (!list[j]) return true;
      list.splice(j, 0, list.splice(i, 1)[0]);
      [].forEach.call(document.querySelectorAll('[data-act="shop-up"],[data-act="shop-down"]'), function (x) { x.disabled = true; });
      Promise.all(list.map(function (q, n) {
        return q.sort === (n + 1) * 10 ? true : db(function (c) { return c.from("shop_products").update({ sort: (n + 1) * 10 }).eq("id", q.id).select("id").single(); });
      })).then(function (r) { if (r.every(Boolean)) draw(); else drawShop(); });
      return true;
    }
    return false;
  }

  /* ── Printify: links, providers, costs and profit. Admins only (public.shop_printify). ── */
  var STAGES = [["idea", "Idea"], ["sample", "Sample ordered"], ["ready", "Ready"], ["in_shop", "In shop"]];
  var PF_SORTS = [["shop", "Shop order"], ["name", "Name"], ["keep", "Most profit"], ["pct", "Best margin"]];
  var PF_LINK = /^https:\/\/printify\.com\/[^\s"<>]+$/;
  /** Dollars typed by a person to cents: null when empty, undefined when it isn't a price. */
  function cents(v) {
    v = String(v).trim().replace(/^\$/, "");
    if (!v) return null;
    return /^\d+(\.\d{1,2})?$/.test(v) && Number(v) <= 10000 ? Math.round(Number(v) * 100) : undefined;
  }
  function dollars(c) { return c == null ? "" : (c / 100).toFixed(2); }
  function pfKeep(r) { return r.price == null || r.cost_cents == null ? null : r.price - r.cost_cents; }
  function pfPct(r) { var k = pfKeep(r); return k == null || !r.price ? null : Math.round(k / r.price * 100); }
  function pfCash(c) { return c == null ? "—" : (c < 0 ? "-" : "") + "$" + dollars(Math.abs(c)); }
  function pfKeepText(r) { return pfCash(pfKeep(r)) + (pfPct(r) == null ? "" : " (" + pfPct(r) + "%)"); }
  /** The short list at the top: only what's showing in the shop, best margin first. */
  function pfGlance() {
    var list = st.pf.filter(function (r) { return r.visible; }).sort(function (a, b) { return (pfPct(b) || 0) - (pfPct(a) || 0) || a.name.localeCompare(b.name); });
    $("pf-glance").innerHTML = list.length ? '<table class="adm-table adm-pf-glance"><thead><tr>' + ["Product", "Price", "Cost", "You keep", "Margin"].map(function (h) { return '<th scope="col">' + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      list.map(function (r) {
        return '<tr><th scope="row">' + esc(r.name) + "</th><td>" + pfCash(r.price) + "</td><td>" + pfCash(r.cost_cents) + '</td><td class="adm-pf-keep' + (pfKeep(r) < 0 ? " is-low" : "") + '">' + pfCash(pfKeep(r)) + "</td><td>" + (pfPct(r) == null ? "—" : pfPct(r) + "%") + "</td></tr>";
      }).join("") + "</tbody></table>" : '<p class="muted">Nothing is showing in the shop.</p>';
  }
  function drawPrintify() {
    db(function (c) { return c.from("shop_printify").select("*, shop_products(name, price_cents, shipping_cents, visible, sort)"); }).then(function (r) {
      if (st.tab !== "printify") return;
      if (!r) { $("adm-panel").innerHTML = card("Printify", '<p class="muted">Couldn’t load the list.</p>', refreshBtn("printify")); return; }
      st.pf = (Array.isArray(r) ? r : []).map(function (x) {
        var p = x.shop_products;
        x.name = p.name; x.price = p.price_cents; x.ship = p.shipping_cents; x.visible = p.visible; x.sort = p.sort;
        return x;
      });
      st.pfq = st.pfq || { search: "", sort: "shop" };
      $("adm-panel").innerHTML =
        card("Profit at a glance", '<p class="muted">Only admins can see this. “You keep” is your price minus what Printify charges, before card fees and tax. The buyer pays shipping on top.</p><div id="pf-glance"></div>', refreshBtn("printify")) +
        card("Edit costs and details", '<p class="muted">Changes save when you leave a box. Price and shipping also change in the shop.</p>' +
          '<div class="adm-pf-tools"><input class="input input-sm" id="pf-search" type="search" placeholder="Search" aria-label="Search products" value="' + esc(st.pfq.search) + '" />' +
          '<select class="input input-sm" id="pf-sort" aria-label="Sort by">' + PF_SORTS.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === st.pfq.sort ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>" +
          '<button class="btn btn-outline btn-sm" type="button" data-act="pf-csv">' + icon("download") + "<span>Excel file (CSV)</span></button>" +
          '<a class="btn btn-ghost btn-sm" href="https://printify.com/app/products" target="_blank" rel="noopener">Open Printify</a></div>' +
          '<p class="tiny" id="pf-out" role="status"></p><div id="pf-rows"></div>') +
        card("Add a product", '<form class="adm-shop-form" id="pf-add" novalidate><div class="lab-set-grid">' +
          shopField("pf-name", "Name", '<input class="input" id="pf-name" maxlength="80" autocomplete="off" />') +
          shopField("pf-url", "Printify link", '<input class="input" id="pf-url" type="url" maxlength="500" placeholder="https://printify.com/…" autocomplete="off" />') +
          shopField("pf-cost", "Printify cost", '<input class="input" id="pf-cost" inputmode="decimal" autocomplete="off" />') +
          shopField("pf-price", "Your price", '<input class="input" id="pf-price" inputmode="decimal" autocomplete="off" />') + "</div>" +
          '<p class="tiny">It starts hidden from the shop, as “Coming soon”.</p><p class="field-error" id="pf-err" role="alert"></p>' +
          '<div class="adm-actions"><button class="btn btn-sm" type="submit" id="pf-save">Add product</button></div></form>');
      $("pf-search").oninput = function () { st.pfq.search = this.value; pfRows(); };
      $("pf-sort").onchange = function () { st.pfq.sort = this.value; pfRows(); };
      pfRows();
    });
  }
  function pfList() {
    var q = st.pfq.search.trim().toLowerCase(), by = st.pfq.sort;
    var num = function (v) { return v == null ? -Infinity : v; };
    return st.pf.filter(function (r) { return !q || (r.name + " " + r.provider + " " + r.notes).toLowerCase().indexOf(q) !== -1; }).sort(function (a, b) {
      var d = by === "keep" ? num(pfKeep(b)) - num(pfKeep(a)) : by === "pct" ? num(pfPct(b)) - num(pfPct(a)) : by === "shop" ? a.sort - b.sort : 0;
      return d || a.name.localeCompare(b.name);
    });
  }
  function pfRows() {
    pfGlance();
    var list = pfList();
    if (!list.length) { $("pf-rows").innerHTML = '<p class="muted">' + (st.pf.length ? "Nothing matches." : "No products yet.") + "</p>"; return; }
    $("pf-rows").innerHTML = '<div class="adm-table-wrap"><table class="adm-table adm-pf"><thead><tr>' +
      ["Product", "Printify cost", "Your price", "You keep", "Buyer pays shipping", "Provider", "Stage", "Notes", "Printify link"].map(function (h) { return '<th scope="col">' + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      list.map(function (r) {
        var id = esc(r.product_id), name = esc(r.name);
        var box = function (f, v, label, extra) { return '<input class="input input-sm" data-pf="' + f + '" data-id="' + id + '" value="' + esc(v) + '" aria-label="' + label + " for " + name + '" autocomplete="off" ' + (extra || "") + " />"; };
        var cash = 'inputmode="decimal" size="7"';
        return '<tr><th scope="row"><b>' + name + "</b>" + badge(r.visible ? "badge-ok" : "badge-muted", r.visible ? "Showing" : "Hidden") +
          '<button class="btn btn-ghost btn-sm" type="button" data-act="pf-show" data-id="' + id + '" aria-label="' + (r.visible ? "Hide " : "Show ") + name + (r.visible ? " from" : " in") + ' the shop">' + (r.visible ? "Hide" : "Show in shop") + "</button></th>" +
          "<td>" + box("cost_cents", dollars(r.cost_cents), "Printify cost", cash) + "</td><td>" + box("price", dollars(r.price), "Your price", cash) + "</td>" +
          '<td class="adm-pf-keep' + (pfKeep(r) < 0 ? " is-low" : "") + '" data-keep="' + id + '">' + pfKeepText(r) + "</td>" +
          "<td>" + box("ship", dollars(r.ship), "Buyer pays shipping", cash) + "</td><td>" + box("provider", r.provider, "Provider", 'maxlength="80" size="16"') + (r.provider_note ? '<span class="tiny">' + esc(r.provider_note) + "</span>" : "") + "</td>" +
          '<td><select class="input input-sm" data-pf="stage" data-id="' + id + '" aria-label="Stage for ' + name + '">' + STAGES.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === r.stage ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></td>" +
          "<td>" + box("notes", r.notes, "Notes", 'maxlength="1000" size="22"') + "</td>" +
          "<td>" + box("printify_url", r.printify_url, "Printify link", 'type="url" maxlength="500" size="22"') + '<a href="' + esc(r.printify_url) + '" target="_blank" rel="noopener" data-link="' + id + '" aria-label="Open ' + name + ' on Printify">Open</a></td></tr>';
      }).join("") + "</tbody></table></div>";
  }
  function pfFind(id) { return st.pf.filter(function (r) { return r.product_id === id; })[0]; }
  /** One box changed: check it, save it, and work out the profit again. */
  function pfChange(t) {
    var f = t.getAttribute("data-pf"), r = pfFind(t.getAttribute("data-id")), out = $("pf-out"), v = t.value.trim(), old = r[f];
    var inShop = { price: "price_cents", ship: "shipping_cents" }[f], isMoney = !!inShop || f === "cost_cents"; // price and shipping are public, so they live with the shop product
    function undo(msg) { out.textContent = msg; t.value = isMoney ? dollars(old) : old; }
    if (isMoney) { v = cents(v); if (v === undefined) return undo("Write the amount like 20 or 20.50."); }
    if (f === "printify_url" && !PF_LINK.test(v)) return undo("The link has to start with https://printify.com/");
    if (v === old) return;
    out.textContent = "Saving…";
    var row = {};
    row[inShop || f] = v;
    db(function (c) {
      return inShop ? c.from("shop_products").update(row).eq("id", r.product_id).select("id").single() : c.from("shop_printify").update(row).eq("product_id", r.product_id).select("product_id").single();
    }, undo).then(function (ok) {
      if (!ok) return;
      r[f] = v;
      out.textContent = "Saved " + r.name + ".";
      if (isMoney) { t.value = dollars(v); pfGlance(); }
      [].forEach.call(document.querySelectorAll("[data-keep]"), function (x) {
        if (x.getAttribute("data-keep") === r.product_id) { x.textContent = pfKeepText(r); x.classList.toggle("is-low", pfKeep(r) < 0); }
      });
      if (f === "printify_url") [].forEach.call(document.querySelectorAll("[data-link]"), function (x) { if (x.getAttribute("data-link") === r.product_id) x.href = v; });
    });
  }
  function pfAdd() {
    var err = $("pf-err"), b = $("pf-save"), name = $("pf-name").value.trim(), url = $("pf-url").value.trim(), cost = cents($("pf-cost").value), price = cents($("pf-price").value), id = slug(name);
    function stop(msg) { err.textContent = msg; b.disabled = false; }
    if (!id) return stop("Give it a name with English letters.");
    if (!PF_LINK.test(url)) return stop("Paste the product’s link. It has to start with https://printify.com/");
    if (cost === undefined || price === undefined) return stop("Write prices like 20 or 20.50.");
    err.textContent = "";
    b.disabled = true;
    var sort = st.pf.reduce(function (m, r) { return Math.max(m, r.sort); }, 0) + 10;
    db(function (c) { return c.from("shop_products").insert({ id: id, name: name, price_cents: price, visible: false, sort: sort }).select("id").single(); }, stop).then(function (ok) {
      if (!ok) return;
      db(function (c) { return c.from("shop_printify").insert({ product_id: id, printify_url: url, cost_cents: cost }).select("product_id").single(); }, stop).then(function (done) {
        if (done) { toast("Product added."); if (st.tab === "printify") draw(); return; }
        db(function (c) { return c.from("shop_products").delete().eq("id", id).select("id").single(); }, stop); // don't leave half a product behind
      });
    });
  }
  /** Printify buttons; returns true when it handled the click. */
  function pfClick(act, b) {
    if (act === "pf-csv") {
      downloadCsv("salaamstreet-printify", ["Product", "Printify cost", "Your price", "You keep", "Margin %", "Buyer pays shipping", "Provider", "Provider note", "Stage", "Shown in shop", "Notes", "Printify link", "Costs checked"], pfList().map(function (r) {
        return [r.name, dollars(r.cost_cents), dollars(r.price), pfKeep(r) == null ? "" : (pfKeep(r) / 100).toFixed(2), pfPct(r), dollars(r.ship), r.provider, r.provider_note, STAGES.filter(function (o) { return o[0] === r.stage; })[0][1], r.visible ? "yes" : "no", r.notes, r.printify_url, r.checked_on];
      }));
      return true;
    }
    if (act === "pf-show") {
      var r = pfFind(b.getAttribute("data-id")), on = !r.visible;
      if (on && !confirm("Show “" + r.name + "” in the shop? Everyone will see it.")) return true;
      b.disabled = true;
      db(function (c) { return c.from("shop_products").update({ visible: on }).eq("id", r.product_id).select("id").single(); }, function (m) { $("pf-out").textContent = m; }).then(function (ok) {
        if (ok) { r.visible = on; $("pf-out").textContent = r.name + (on ? " is showing in the shop." : " is hidden from the shop."); }
        pfRows();
      });
      return true;
    }
    return false;
  }

  /** A CSV file made on this device (cells that look like formulas are made safe for spreadsheets). */
  function downloadCsv(name, header, rows) {
    var cell = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) || /^[=+\-@]/.test(v) ? '"' + v.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"' : v; };
    var lines = [header.map(cell).join(",")].concat(rows.map(function (r) { return r.map(cell).join(","); }));
    var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name + "-" + today() + ".csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ── Tabs, clicks and forms ───────────────────────────────────── */
  function draw() {
    showErr("");
    [].forEach.call(document.querySelectorAll(".adm-tabs a"), function (a) {
      if (a.hash === "#" + st.tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    $("adm-panel").innerHTML = '<section class="panel"><p class="muted">Loading…</p></section>';
    if (st.tab === "printify") drawPrintify(); else drawShop();
  }
  function route() {
    var t = location.hash.slice(1);
    st.tab = t === "printify" ? t : "shop";
    draw();
  }
  function saveBeta() {
    var out = $("adm-beta-out");
    out.textContent = "Saving…";
    db(function (c) { return c.from("shop_settings").update({ beta_text: $("adm-beta-text").value.trim(), beta_on: $("adm-beta-on").checked }).eq("id", true).select("id").single(); }, function (m) { out.textContent = m; })
      .then(function (ok) { if (ok) out.textContent = "Saved."; });
  }
  /** Saves as soon as it's switched. Goes back if it didn't save. */
  function saveOpen(box) {
    var out = $("adm-open-out"), on = box.checked;
    box.disabled = true;
    out.textContent = "Saving…";
    db(function (c) { return c.from("shop_settings").update({ closed: !on }).eq("id", true).select("id").single(); }, function (m) { out.textContent = m; })
      .then(function (ok) {
        box.disabled = false;
        if (ok) out.textContent = on ? "The shop is open to everyone." : "The shop is closed. Only admins can see it.";
        else box.checked = !on;
      });
  }
  function open(email) {
    $("admin").innerHTML = '<h1>Admin</h1><p class="small">' + esc(email) + '</p>' +
      '<nav class="adm-tabs" aria-label="Admin sections">' + TABS.map(function (t) { return '<a href="#' + t[0] + '">' + t[1] + "</a>"; }).join("") + "</nav>" +
      '<p class="error" id="adm-err" role="alert"></p><div id="adm-panel"></div>' +
      '<p class="small">Every change is recorded in the app\u2019s <a href="' + CFG.app + '/#/admin/log">Admin Panel, under Log</a>.</p>' +
      '<p id="adm-toast" role="status"></p>';
    var panel = $("adm-panel");
    panel.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]");
      if (!b || b.disabled) return;
      var act = b.getAttribute("data-act");
      if (act === "refresh") draw(); else if (!shopClick(act, b)) pfClick(act, b);
    });
    panel.addEventListener("submit", function (e) {
      e.preventDefault();
      if (e.target.id === "adm-shop-form") saveShop();
      if (e.target.id === "pf-add") pfAdd();
      if (e.target.id === "adm-shop-beta") saveBeta();
    });
    panel.addEventListener("change", function (e) { if (e.target.id === "adm-open") saveOpen(e.target); else if (e.target.hasAttribute("data-pf")) pfChange(e.target); });
    window.addEventListener("hashchange", route);
    route();
  }

  /* ── Who can come in ──────────────────────────────────────────── */
  function gate(text, button) {
    $("admin").innerHTML = "<h1>Admin</h1><p>" + esc(text) + "</p>" + (button ? '<p><button class="btn" type="button" id="adm-gate">' + esc(button[0]) + "</button></p>" : "");
    if (button) $("adm-gate").addEventListener("click", button[1]);
  }
  function signIn() { location.href = "/account/?next=/admin/"; }
  function start() {
    // Never run inside someone else's page, where a hidden frame could trick an admin into clicking Delete.
    if (window.top !== window.self) return gate("For safety, this page only opens in its own tab.");
    if (!SHOP.hasSession()) return gate("Sign in with your admin Google account.", ["Sign in", signIn]);
    SHOP.currentUser().then(function (u) {
      if (!u) return gate("Your sign-in has ended. Sign in again with your admin Google account.", ["Sign in", signIn]);
      return SHOP.isAdmin().then(function (yes) {
        if (yes) open(u.email || "");
        else gate((u.email || "This account") + " can\u2019t use this page.", ["Use another account", function () { SHOP.signOut().then(signIn); }]);
      });
    }).catch(function () { gate("Couldn\u2019t reach the server. Check your connection and try again.", ["Try again", start]); });
  }
  start();
})();
