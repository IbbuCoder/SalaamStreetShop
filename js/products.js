/* SalaamStreet Shop: products.js
   This is the only file you need to edit to change what the shop sells.

   To put a product on sale:
     1. Upload the finished file to your store (for example Gumroad).
     2. Paste that product's link into buyUrl below.
   The "Coming soon" button turns into a real Buy button by itself.
   While buyUrl is empty, nobody can buy the product.

   sketch: true  shows a "concept sketch" note under the picture.
                 Change it to false once the picture shows the real product. */
window.SHOP = {
  // Used on the Help page. While it's empty, the page links to your
  // public GitHub issues page instead. Fill it in before you open.
  contactEmail: "",
  issuesUrl: "https://github.com/IbbuCoder/SalaamStreetShop/issues",

  products: [
    {
      id: "ramadan-planner",
      name: "Ramadan planner",
      price: 7,
      buyUrl: "",
      sketch: true,
      image: "/img/ramadan-planner.webp",
      alt: "Sketch of a dark green planner with the SalaamStreet star, next to a daily page with a prayer checklist",
      short: "One page a day for your prayers, Qur'an, fast and dua.",
      about: "Thirty daily pages that keep your Ramadan in one place. Tick off each prayer, note what you read, and write down the dua you want to make that day.",
      includes: [
        "30 daily pages",
        "Checklist for the five prayers and Taraweeh",
        "Space for Qur'an notes and your fast",
        "Room to write a dua every day",
      ],
      format: "Printable PDF, US Letter size",
    },
    {
      id: "kids-ramadan-pack",
      name: "Kids' Ramadan pack",
      price: 5,
      buyUrl: "",
      sketch: true,
      image: "/img/kids-ramadan-pack.webp",
      alt: "Sketch of a good deed chart, a masjid coloring page, a countdown strip and two crayons",
      short: "A good deed chart, coloring pages and a 30-day countdown.",
      about: "Something for kids to do every day of Ramadan. Fill in the good deed chart, color the masjid, and cross off the days until Eid.",
      includes: [
        "Good deed chart to fill in",
        "Coloring pages",
        "30-day countdown strip",
      ],
      format: "Printable PDF, US Letter size",
    },
    {
      id: "paper-lantern-kit",
      name: "Paper lantern kit",
      price: 5,
      buyUrl: "",
      sketch: true,
      image: "/img/paper-lantern-kit.webp",
      alt: "Sketch of a green and gold paper lantern next to its flat cut-out sheet",
      short: "Print it, cut it out and fold it into a Ramadan lantern.",
      about: "A paper lantern you can make at the kitchen table. Print the sheet, cut along the edges, fold on the lines and glue the tabs.",
      includes: [
        "Lantern template on one sheet",
        "Three short steps with pictures",
      ],
      format: "Printable PDF, US Letter size",
      safety: "Use a small battery light only. Never put a candle or flame in a paper lantern. Young children need an adult's help with cutting.",
    },
    {
      id: "ramadan-bundle",
      name: "Ramadan bundle",
      price: 14,
      buyUrl: "",
      sketch: true,
      image: "/img/ramadan-bundle.webp",
      alt: "Sketch of the planner, the masjid coloring page and the paper lantern together",
      short: "The planner, the kids' pack and the lantern kit together.",
      about: "All three Ramadan printables in one download, for less than buying them one by one.",
      // The page adds up these products' prices to show what the bundle saves.
      bundleOf: ["ramadan-planner", "kids-ramadan-pack", "paper-lantern-kit"],
      includes: ["Ramadan planner", "Kids' Ramadan pack", "Paper lantern kit"],
      format: "Three printable PDFs, US Letter size",
    },
  ],

  // Shown at the bottom of the home page. These can't be bought.
  ideas: [
    { name: "Prayer mat", image: "/img/idea-prayer-mat.webp" },
    { name: "Eid money envelopes", image: "/img/idea-eid-envelopes.webp" },
    { name: "Arabic flash cards", image: "/img/idea-flash-cards.webp" },
    { name: "Eid gift box", image: "/img/idea-gift-box.webp" },
    { name: "Tote bag", image: "/img/idea-tote-bag.webp" },
    { name: "Hoodie and tee", image: "/img/idea-hoodie-tee.webp" },
  ],
};
