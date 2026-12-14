/* ============================================================
   HGPA Classes — site settings. Edit these values only.
   ============================================================ */
window.HGPA_CONFIG = {
  // Address of the HGPA server that stores enquiries, orders and analytics for the admin dashboard.
  // Leave empty when the website and server run on the same domain (normal setup).
  API_BASE: "",

  // Enquiry forms (popup + contact page) send leads to email through Web3Forms.
  // 1. Go to https://web3forms.com, enter the client's email, copy the Access Key.
  // 2. Paste it below. Until a key is set, enquiries open WhatsApp with the details filled in.
  WEB3FORMS_KEY: "",

  // WhatsApp number that receives enquiries (country code, no + or spaces)
  WHATSAPP: "919665195753",

  // Popup timing
  POPUP_DELAY_MS: 6000,          // show after 6 seconds…
  POPUP_SCROLL_PERCENT: 35,      // …or after scrolling 35% of the page, whichever comes first
  POPUP_HIDE_DAYS_AFTER_SUBMIT: 30,

  // Live Google reviews widget (optional).
  // HGPA already uses Trustindex on the old WordPress site. In Trustindex, create a
  // "Google" widget → "Get code" → copy the ID from the loader URL
  // (https://cdn.trustindex.io/loader.js?THIS_PART) and paste it here.
  // When set, the live widget shows; otherwise the built-in review cards show.
  TRUSTINDEX_WIDGET_ID: ""
};
