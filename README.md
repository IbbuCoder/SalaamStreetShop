# SalaamStreet Shop

The shop for [SalaamStreet](https://salaamstreet.com), planned for `shop.salaamstreet.com`.

It's a plain HTML, CSS and JavaScript site. There's nothing to install or build.

**Status:** not open yet. Every product says "Coming soon" because the real files haven't been made.

## Run it on your computer

```
python -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` by double-clicking won't work, because the links start from the site's root.

## Change the products

Edit `js/products.js`. It holds every name, price, description and picture.

To put a product on sale, paste its checkout link into `buyUrl`. "Coming soon" turns into a Buy button.

## Before opening

- [ ] Make the real PDFs
- [ ] Have someone knowledgeable check the Islamic content
- [ ] Set up the checkout account and add each `buyUrl`
- [ ] Add `contactEmail` in `js/products.js`
- [ ] Read `policies/index.html` and make sure you agree with the refund rules
- [ ] Swap the sketches for real pictures and set `sketch` to `false`
- [ ] Do a test purchase

## Put it online (Cloudflare Pages)

1. In Cloudflare, create a Pages project and connect this repo.
2. Leave the build command empty. Set the output directory to `/`.
3. Add `shop.salaamstreet.com` as a custom domain and follow the DNS step it shows.

## Later: SalaamStreet accounts

Version 1 has no accounts and doesn't touch the app's database. Signing in and seeing past purchases can come in version 2.

The font is Figtree (SIL Open Font License, see `fonts/figtree-LICENSE.txt`).
