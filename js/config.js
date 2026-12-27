/* The SalaamStreet database, shared with the main app. Both values are meant
   to be public: Postgres checks every request (Row Level Security). Never put
   a secret or service_role key here. */
window.SHOP_CONFIG = {
  url: "https://aqyanyrmxjjofhyxodzm.supabase.co",
  key: "sb_publishable_tgu8mvHZ9RwiXz7tcKjnyg_5fRzsvvh",
  app: "https://salaamstreet.com",
  // Shown on the Help page. While it's empty, the page links to GitHub instead.
  contactEmail: "",
  issuesUrl: "https://github.com/IbbuCoder/SalaamStreetShop/issues",
};
