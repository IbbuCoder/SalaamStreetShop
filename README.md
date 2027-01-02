# SalaamStreet Shop

The shop for [SalaamStreet](https://salaamstreet.com), at [shop.salaamstreet.com](https://shop.salaamstreet.com).

Plain HTML, CSS and JavaScript. There's nothing to install or build. Pushing to `main` updates the live site.

**Status:** beta. Nothing is on sale yet.

## Change the products

Use the Admin page: **[shop.salaamstreet.com/admin](https://shop.salaamstreet.com/admin/)**. Sign in with an admin Google account. You can add, edit, move, hide and delete products, upload photos and change the beta note. The Printify tab has costs, profit, shipping and links. Only admins can read those: the database refuses everyone else. Changes show here straight away.

"On sale" needs a checkout link. Until a product has one, nobody can buy it.

## Open or close the shop

Use the "Shop is open" switch at the top of the Admin page. While it's closed, visitors see a "The shop is closed" page and the database won't give them any products. That covers every page, including Help and Policies. Only the sign-in form stays up, so admins can get in. Admins can still see everything.

## How it works

- **Database:** the main app's Supabase project. The tables and their rules are in the main app's repo, `backend/supabase-schema.sql`, section 3.1.3.
- **Accounts:** the same ones as the app. The shop reads your name and theme, and the products you saved. Nothing else.
- **`js/fallback.js`:** a copy of the first products, shown only if the database can't be reached.

Google sign-in needs `https://shop.salaamstreet.com/account/` in Supabase under Authentication, URL Configuration, Redirect URLs.

After changing a file in `css/` or `js/`, raise the `?v=3` number in the HTML files so phones load the new version right away.

## Run it on your computer

```
python -m http.server 8000
```

Then open <http://localhost:8000>. Google sign-in only works on the real site.

## Before opening

- [ ] Order samples, take real photos and turn off "This is a sketch"
- [ ] Have someone knowledgeable check the Islamic content
- [ ] Set up checkout and add each checkout link
- [ ] Add `contactEmail` in `js/config.js`
- [ ] Read `policies/index.html` and make sure you agree with it
- [ ] Move the hosting. GitHub Pages isn't meant for online stores. Cloudflare Pages works: connect this repo, leave the build command empty and set the output directory to `/`
- [ ] Do a test purchase

The font is Figtree (SIL Open Font License, see `fonts/figtree-LICENSE.txt`).
