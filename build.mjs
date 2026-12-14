// HGPA Classes — static site generator.
// Edit content below, then run:  node build.mjs
// Output: ./public  (upload the contents of this folder to the web host)
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "public");

/* ============================ SITE DATA ============================ */
const SITE = {
  url: "https://www.hgpaclasses.com",
  name: "HGPA Classes",
  legalName: "HGPA",
  email: "hgpacacscma@gmail.com",
  phones: ["+919665195753", "+919665195752", "+919921511185"],
  whatsapp: "919665195753",
  instagram: "https://www.instagram.com/hgpaclasses/",
  youtube: "https://www.youtube.com/@hgpa6772",
  youtubeSubscribe: "https://www.youtube.com/@hgpa6772?sub_confirmation=1",
  googlePlaceId: "ChIJCzDThA3TJaQRVZwkB0Q1Dp8",
  reviewCount: 187,
  // Images are kept in public/assets/img (copied from the old site), so they keep working after it is switched off.
  logo: "/assets/img/logo.png",
  teamPhoto: "/assets/img/hgpa-team.webp",
  ogImage: "https://www.hgpaclasses.com/assets/img/hgpa-team.webp",
  googleSiteVerification: "zh1nLlg0G8QIf_hc0nYrI6dECKuRwZq-GuARyqa1Ryg",
  // Google Analytics 4 measurement ID, e.g. "G-XXXXXXXXXX". Leave empty to skip.
  ga4: "",
  featuredVideo: { id: "bHCJS7cDxtU", title: "CMA Inter Group 2 Dec 2026 | OMSM Complete Paper Breakdown | CS Harshwardhan Gaikwad" },
};
SITE.googleReviewsUrl = `https://search.google.com/local/reviews?placeid=${SITE.googlePlaceId}`;
SITE.writeReviewUrl = `https://search.google.com/local/writereview?placeid=${SITE.googlePlaceId}`;
SITE.mapsUrl = `https://www.google.com/maps/search/?api=1&query=HGPA+Classes&query_place_id=${SITE.googlePlaceId}`;

const BRANCHES = [
  {
    id: "ravet", name: "Ravet Branch (PCMC)",
    street: "3rd Floor, NEO 95 Building, Opposite Gudluck Cafe, Near Bhondave Baug, S. B. Patil Road, Ravet",
    locality: "Ravet, Pimpri-Chinchwad", city: "Pune", pin: "412101",
    map: "https://maps.app.goo.gl/jGuQD8cYkcs35LVn7",
    embed: "https://www.google.com/maps?q=NEO+95+Building+Ravet+Pune+412101&output=embed",
  },
  {
    id: "nigdi", name: "Nigdi Pradhikaran Branch (PCMC)",
    street: "Nigdi Pradhikaran", locality: "Nigdi, Pimpri-Chinchwad", city: "Pune", pin: "411044",
    map: "https://maps.app.goo.gl/wEtJnov9yArAGpmv8",
    embed: "https://www.google.com/maps?q=HGPA+Classes+Nigdi+Pradhikaran+Pune&output=embed",
  },
  {
    id: "sadashiv-peth", name: "Pune City Branch (Sadashiv Peth)",
    street: "226, HGPA, Near Lokmanya Wachnalay, Next to Mahajan Publications, Navi Peth / Sadashiv Peth",
    locality: "Sadashiv Peth", city: "Pune", pin: "411030",
    map: "https://www.google.com/maps/search/?api=1&query=HGPA+Classes+Sadashiv+Peth+Pune+411030",
    embed: "https://www.google.com/maps?q=Mahajan+Publications+Navi+Peth+Pune+411030&output=embed",
  },
];

const FACULTY = [
  { name: "CS Harshwardhan Gaikwad", photo: "harshwardhan-gaikwad", role: "Founder", subjects: "Law · Financial Management · SFM · Indirect Taxes",
    bio: "A Company Secretary who qualified at a very young age, with hands-on experience in audits and with investment banks. Known for marathon revision sessions and paper-solving lectures." },
  { name: "CMA Kapil Talreja", photo: "kapil-talreja", role: "All India Rank Holder, CMA Final", subjects: "Accounts · Maths · Costing",
    bio: "Cost & Management Accountant by profession and teacher by passion. 7+ years of teaching and 1,500+ students taught across Pune, Aurangabad and Raipur." },
  { name: "CA CS Shweta Jain", photo: "shweta-jain", role: "Faculty", subjects: "Economics · Audit · EBCL",
    bio: "Dual-qualified CA and CS teaching CA Foundation Economics, CA Inter Audit and CS Executive EBCL." },
  { name: "CA Sanket Kulkarni", photo: "sanket-kulkarni", role: "Faculty", subjects: "", bio: "" },
  { name: "CMA Sanket Khaladkar", photo: "sanket-khaladkar", role: "Faculty", subjects: "", bio: "" },
  { name: "Prof. Devyani Mohite", photo: "devyani-mohite", role: "Faculty", subjects: "", bio: "" },
  { name: "CA Nitin Sir", photo: "nitin", role: "Faculty", subjects: "", bio: "" },
  { name: "CA Himanshu Jaguste", photo: "himanshu-jaguste", role: "Faculty", subjects: "", bio: "" },
  { name: "CA Raveena Kumar", role: "Faculty", subjects: "Business Correspondence & Reporting",
    bio: "Teaches BCR for CA Foundation, with a focus on writing skills that score." },
  { name: "CA CS Tejal Katariya", role: "Faculty", subjects: "Capital Market",
    bio: "Teaches Capital Market for CS Executive with practical, market-linked examples." },
  { name: "CA Preet Shah", role: "Faculty", subjects: "Securities Laws",
    bio: "Teaches Securities Laws for CS Executive." },
];

// Results posters from the old site (May 2025 ICAI exams). Names and marks are printed on each poster.
const RESULTS = {
  air: { img: "ca-foundation-air-11", alt: "CA Foundation May 2025: Spandan Thanab, All India Rank 11, 346/400" },
  foundation: [["1", "Sarang Bhagia, 243"], ["2", "Jiwan Thakuri, 240"], ["3", "Yadnya Kute, 257"], ["4", "Amruta Nehete, 295"], ["5", "Avni Khandelwal, 260"], ["6", "Sourabh Dundannavar, 277"], ["7", "Ayush Kulkarni, 213"], ["8", "Aditya Gavandhare, 238"]],
  inter: [["1", "Saloni Kamble, 163/300"], ["2", "Abhilasha Patil, 339/600"], ["3", "Rutuja Jadhav, 300/600"], ["4", "Nandita Sharma, 152/300"], ["5", "Muskan Shaikh, 187/300"]],
};
const GALLERY = [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28];

// Only real Google reviews. Add more here as they come in (copy text exactly from Google).
const REVIEWS = [
  { name: "Aryan Sawant", text: "HGPA has been an incredible place for learning and personal growth. The teaching methods are clear, practical, and engaging. Harshwardhan Sir and the entire team are extremely supportive and knowledgeable. The environment is positive and motivating, which really helps in staying focused and confident. I'm truly grateful to be a part of HGPA. Highly recommended to anyone looking to boost their career and skills!" },
  { name: "Dheeraj Harchandani", text: "Thank you sir and HGPA whole team for your efforts… Continuous 7 days marathon and 4 hour daily speaking is absolutely incredible." },
];

const COURSE_OPTIONS = ["CA Foundation", "CA Intermediate", "CS Executive", "CMA Foundation", "CMA Intermediate", "CMA Final", "11th Commerce (CBSE / State Board)", "12th Commerce (CBSE / State Board)", "Other / Not sure"];

const FAQS = [
  ["Which courses does HGPA Classes offer?", "HGPA Classes offers coaching for CA (Foundation and Intermediate), CS (Executive), CMA (Foundation, Intermediate and Final) and 11th & 12th Commerce for both CBSE and Maharashtra State Board students."],
  ["Where are HGPA Classes branches located?", "HGPA has branches at Ravet and Nigdi Pradhikaran in Pimpri-Chinchwad (PCMC), and in Pune city at Navi Peth / Sadashiv Peth."],
  ["Are online or recorded lectures available?", "Yes. Along with classroom batches, HGPA offers recorded lectures and fast-track batches (for example, the CMA Final SFM Fast Track) that run on Android, iPhone, iPad and Windows laptops."],
  ["Can I attend a demo lecture before joining?", "Yes. Fill in the enquiry form or message us on WhatsApp at +91 96651 95753 and our team will arrange a free demo lecture for your course."],
  ["Who teaches at HGPA Classes?", "Classes are led by founder CS Harshwardhan Gaikwad along with CMA Kapil Talreja (All India Rank holder), CA CS Shweta Jain and a team of qualified CA, CS and CMA faculty."],
  ["Do you coach 11th and 12th Commerce students?", "Yes. We teach Accounts, Economics, Organisation of Commerce / Business Studies and Maths for 11th and 12th Commerce students of CBSE and the Maharashtra State Board."],
];

/* ============================ ICONS ============================ */
const ICON = {
  ig: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1.1.4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1.1.4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1.1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1.1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 1.8c-3.1 0-3.5 0-4.7.1-1.1.1-1.7.2-2.1.4-.5.2-.9.4-1.3.8-.4.4-.6.8-.8 1.3-.2.4-.3 1-.4 2.1-.1 1.2-.1 1.6-.1 4.7s0 3.5.1 4.7c.1 1.1.2 1.7.4 2.1.2.5.4.9.8 1.3.4.4.8.6 1.3.8.4.2 1 .3 2.1.4 1.2.1 1.6.1 4.7.1s3.5 0 4.7-.1c1.1-.1 1.7-.2 2.1-.4.5-.2.9-.4 1.3-.8.4-.4.6-.8.8-1.3.2-.4.3-1 .4-2.1.1-1.2.1-1.6.1-4.7s0-3.5-.1-4.7c-.1-1.1-.2-1.7-.4-2.1-.2-.5-.4-.9-.8-1.3-.4-.4-.8-.6-1.3-.8-.4-.2-1-.3-2.1-.4-1.2-.1-1.6-.1-4.7-.1zm0 3.1a4.9 4.9 0 110 9.8 4.9 4.9 0 010-9.8zm0 8.1a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zm6.2-8.3a1.1 1.1 0 11-2.3 0 1.1 1.1 0 012.3 0z"/></svg>`,
  yt: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.5 6.2a3 3 0 00-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 00.5 6.2 31.4 31.4 0 000 12a31.4 31.4 0 00.5 5.8 3 3 0 002.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 002.1-2.1A31.4 31.4 0 0024 12a31.4 31.4 0 00-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>`,
  wa: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 1112 21.8zm8.4-18.2A11.8 11.8 0 001.7 17.8L0 24l6.3-1.7a11.8 11.8 0 005.7 1.5 11.8 11.8 0 008.4-20.2z"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 013 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4H4a2 2 0 00-2 2v12c0 1.1.9 2 2 2h16a2 2 0 002-2V6a2 2 0 00-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/></svg>`,
  google: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0124 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 01-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>`,
  book: `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14zM4 19.5A2.5 2.5 0 006.5 22H20v-5"/></svg>`,
  users: `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8"/></svg>`,
  target: `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>`,
  video: `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 7l-7 5 7 5V7zM1 5h15v14H1z"/></svg>`,
  chat: `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>`,
  file: `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M16 13H8M16 17H8"/></svg>`,
};

/* ============================ HELPERS ============================ */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmtPhone = (p) => p.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");
const initials = (n) => n.replace(/^(CA CS|CS|CA|CMA)\s+/, "").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const jsonld = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

const NAV = [
  ["/", "Home"], ["/about-us/", "About"], ["/ca/", "CA"], ["/cs/", "CS"], ["/cma/", "CMA"], ["/12th/", "11th & 12th"], ["/books/", "Books & Notes"], ["/contact-us/", "Contact"],
];

const ORG_ID = `${SITE.url}/#organization`;
const orgSchema = {
  "@context": "https://schema.org",
  "@type": ["EducationalOrganization", "LocalBusiness"],
  "@id": ORG_ID,
  name: SITE.name,
  alternateName: ["HGPA", "Harshwardhan Gaikwad's Professional Academy", "HGPA CA CS CMA Classes"],
  url: SITE.url + "/",
  logo: SITE.url + SITE.logo,
  image: SITE.ogImage,
  description: "CA, CS and CMA coaching classes in Pune and PCMC (Ravet, Nigdi Pradhikaran, Sadashiv Peth) plus 11th & 12th Commerce coaching for CBSE and Maharashtra State Board.",
  email: SITE.email,
  telephone: SITE.phones[0],
  priceRange: "₹₹",
  founder: { "@type": "Person", name: "CS Harshwardhan Gaikwad", jobTitle: "Founder & Faculty" },
  address: { "@type": "PostalAddress", streetAddress: BRANCHES[0].street, addressLocality: BRANCHES[0].locality, addressRegion: "Maharashtra", postalCode: BRANCHES[0].pin, addressCountry: "IN" },
  areaServed: ["Pune", "Pimpri-Chinchwad", "Ravet", "Nigdi", "Akurdi", "Wakad", "Sadashiv Peth"].map((n) => ({ "@type": "City", name: n })),
  hasMap: SITE.mapsUrl,
  sameAs: [SITE.instagram, SITE.youtube, SITE.mapsUrl],
  department: BRANCHES.map((b) => ({
    "@type": ["EducationalOrganization", "LocalBusiness"], name: `${SITE.name} – ${b.name}`, telephone: SITE.phones[0], hasMap: b.map,
    address: { "@type": "PostalAddress", streetAddress: b.street, addressLocality: b.locality, addressRegion: "Maharashtra", postalCode: b.pin, addressCountry: "IN" },
  })),
};

const breadcrumbSchema = (items) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map(([url, name], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE.url + url })),
});
const faqSchema = (faqs) => ({
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});
const courseSchema = (name, description) => ({
  "@context": "https://schema.org", "@type": "Course", name, description,
  provider: { "@id": ORG_ID, "@type": "EducationalOrganization", name: SITE.name, sameAs: SITE.url + "/" },
  inLanguage: ["en", "hi", "mr"],
  hasCourseInstance: [
    { "@type": "CourseInstance", courseMode: "Onsite", location: { "@type": "Place", name: "HGPA Classes, Ravet / Nigdi / Sadashiv Peth, Pune" } },
    { "@type": "CourseInstance", courseMode: "Online" },
  ],
});

/* ============================ PARTIALS ============================ */
const courseSelect = (id, selected = "") => `
  <div><label for="${id}">Course interested in</label>
  <select id="${id}" name="course" required>
    <option value="">Select a course</option>
    ${COURSE_OPTIONS.map((c) => `<option${c === selected ? " selected" : ""}>${esc(c)}</option>`).join("")}
  </select></div>`;
const branchSelect = (id) => `
  <div><label for="${id}">Preferred branch</label>
  <select id="${id}" name="branch">
    <option value="">Any / Online</option>
    ${BRANCHES.map((b) => `<option>${esc(b.name)}</option>`).join("")}
    <option>Online / Recorded</option>
  </select></div>`;

const enquiryForm = (key, { course = "", message = false, button = "Get a Free Demo Lecture" } = {}) => `
<form class="form" data-enquiry="${key}" novalidate>
  <input class="hp" type="text" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">
  <div><label for="${key}-name">Full name</label><input id="${key}-name" name="name" type="text" autocomplete="name" required placeholder="Your name"></div>
  <div class="row">
    <div><label for="${key}-phone">Mobile number</label><input id="${key}-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="10-digit mobile"></div>
    <div><label for="${key}-email">Email <small>(optional)</small></label><input id="${key}-email" name="email" type="email" autocomplete="email" placeholder="you@email.com"></div>
  </div>
  <div class="row">${courseSelect(`${key}-course`, course)}${branchSelect(`${key}-branch`)}</div>
  ${message ? `<div><label for="${key}-msg">Message</label><textarea id="${key}-msg" name="message" rows="4" placeholder="Your question"></textarea></div>` : ""}
  <button class="btn btn--primary" type="submit">${esc(button)} ${ICON.arrow}</button>
  <p class="form-status" role="status" aria-live="polite"></p>
  <p class="consent">By submitting, you agree to be contacted by HGPA Classes on call/WhatsApp. See our <a href="/privacy-policy/">privacy policy</a>.</p>
</form>`;

const header = (path) => `
<a class="skip" href="#main">Skip to content</a>
<div class="topbar"><div class="container">
  <div class="topbar__links">
    ${SITE.phones.map((p, i) => `<a${i ? ' class="hide-sm"' : ""} href="tel:${p}">${ICON.phone} ${fmtPhone(p)}</a>`).join("")}
  </div>
  <div class="topbar__social">
    <a href="${SITE.instagram}" target="_blank" rel="noopener" aria-label="HGPA Classes on Instagram">${ICON.ig}</a>
    <a href="${SITE.youtube}" target="_blank" rel="noopener" aria-label="HGPA Classes on YouTube">${ICON.yt}</a>
    <a href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener" aria-label="WhatsApp HGPA Classes">${ICON.wa}</a>
  </div>
</div></div>
<header class="header"><div class="container">
  <a class="logo" href="/" aria-label="HGPA Classes home"><img src="${SITE.logo}" alt="HGPA Classes logo" width="140" height="52"></a>
  <button class="nav-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="site-nav">${ICON.menu}</button>
  <nav class="nav" id="site-nav" aria-label="Main">
    ${NAV.map(([u, l]) => `<a href="${u}"${u === path ? ' aria-current="page"' : ""}>${l}</a>`).join("")}
    <a class="btn btn--primary btn--sm" href="#enquire" data-open-popup>Enquire Now</a>
  </nav>
</div></header>`;

const footer = () => `
<footer class="footer"><div class="container">
  <div class="grid">
    <div>
      <img src="${SITE.logo}" alt="HGPA Classes" width="140" height="52" style="background:#fff;border-radius:10px;padding:6px;margin-bottom:14px" loading="lazy">
      <p>Quality coaching for Chartered Accountancy (CA), Company Secretary (CS) and Cost & Management Accountancy (CMA), plus 11th & 12th Commerce, in Pune and PCMC.</p>
      <div class="social">
        <a href="${SITE.instagram}" target="_blank" rel="noopener" aria-label="Instagram">${ICON.ig}</a>
        <a href="${SITE.youtube}" target="_blank" rel="noopener" aria-label="YouTube">${ICON.yt}</a>
        <a href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener" aria-label="WhatsApp">${ICON.wa}</a>
      </div>
    </div>
    <div><h4>Courses</h4><ul>
      <li><a href="/ca/">CA Foundation & Inter</a></li><li><a href="/cs/">CS Executive</a></li>
      <li><a href="/cma/">CMA Foundation, Inter & Final</a></li><li><a href="/12th/">11th & 12th Commerce</a></li>
    </ul></div>
    <div><h4>Quick links</h4><ul>
      <li><a href="/about-us/">About HGPA</a></li><li><a href="/books/">Books & notes</a></li><li><a href="/contact-us/">Contact us</a></li>
      <li><a href="${SITE.googleReviewsUrl}" target="_blank" rel="noopener">Google reviews</a></li>
      <li><a href="${SITE.youtube}" target="_blank" rel="noopener">Free lectures on YouTube</a></li>
      <li><a href="/privacy-policy/">Privacy policy</a></li>
    </ul></div>
    <div><h4>Branches</h4><ul>
      ${BRANCHES.map((b) => `<li><a href="${b.map}" target="_blank" rel="noopener">${esc(b.name)}</a></li>`).join("")}
      ${SITE.phones.map((p) => `<li><a href="tel:${p}">${fmtPhone(p)}</a></li>`).join("")}
      <li><a href="mailto:${SITE.email}">${SITE.email}</a></li>
    </ul></div>
  </div>
  <div class="bottom"><span>© <span id="year">2026</span> HGPA Classes. All rights reserved.</span><span>CA · CS · CMA Coaching in Pune & PCMC</span></div>
</div></footer>

<div class="float">
  <a class="call" href="tel:${SITE.phones[0]}" aria-label="Call HGPA Classes">${ICON.phone}<span class="float__label">Call us</span></a>
  <a class="wa" href="https://wa.me/${SITE.whatsapp}?text=Hello%20HGPA%20Classes%2C%20I%20want%20to%20know%20about%20your%20courses." target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${ICON.wa}<span class="float__label">Chat on WhatsApp</span></a>
  <a class="yt" href="${SITE.youtube}" target="_blank" rel="noopener" aria-label="HGPA Classes on YouTube">${ICON.yt}<span class="float__label">Free lectures</span></a>
</div>
<div class="toast-proof" hidden data-results='${esc(JSON.stringify([
  ["Spandan Thanab", "secured", "(346/400) in CA Foundation", "All India Rank 11"],
  ...RESULTS.foundation.map(([, t]) => { const [n, s] = t.split(", "); return [n, "scored", "in CA Foundation", s.includes("/") ? s : s + "/400"]; }),
  ...RESULTS.inter.map(([, t]) => { const [n, s] = t.split(", "); return [n, "scored", "in CA Intermediate", s]; }),
]))}'></div>

<div class="popup" id="enquiry-popup" role="dialog" aria-modal="true" aria-labelledby="popup-title" aria-hidden="true">
  <div class="popup__box popup__box--enquiry">
    <button class="popup__close popup__close--light" aria-label="Close enquiry form">✕</button>
    <div class="popup__head">
      <h3 id="popup-title">Enquire Now</h3>
      <p>Fill in your details &amp; our team will reach out</p>
    </div>
    <div class="popup__main">
      <form class="form form--modal" data-enquiry="popup" novalidate>
        <input class="hp" type="text" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div><label for="popup-name">Full Name *</label><input id="popup-name" name="name" type="text" autocomplete="name" required placeholder="Your full name"></div>
        <div><label for="popup-phone">Phone *</label><input id="popup-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="10-digit mobile number"></div>
        <div><label for="popup-city">City</label><input id="popup-city" name="city" type="text" autocomplete="address-level2" placeholder="Pune"></div>
        <div><label for="popup-course">Course Interest</label>
          <select id="popup-course" name="course">${COURSE_OPTIONS.map((c) => `<option>${esc(c)}</option>`).join("")}<option>Books / Notes</option></select></div>
        <button class="btn btn--primary btn--lg" type="submit">Submit Enquiry</button>
        <p class="form-status" role="status" aria-live="polite"></p>
        <p class="consent">By submitting, you agree to be contacted by HGPA Classes on call/WhatsApp. <a href="/privacy-policy/">Privacy policy</a>.</p>
      </form>
    </div>
  </div>
</div>`;

const layout = ({ path, title, description, keywords = "", body, schemas = [], ogType = "website", scripts = [] }) => `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<script>document.documentElement.classList.add("js")</script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${keywords ? `<meta name="keywords" content="${esc(keywords)}">` : ""}
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<link rel="canonical" href="${SITE.url}${path}">
<meta name="google-site-verification" content="${SITE.googleSiteVerification}">
<meta name="geo.region" content="IN-MH"><meta name="geo.placename" content="Pune">
<meta property="og:type" content="${ogType}">
<meta property="og:locale" content="en_IN">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE.url}${path}">
<meta property="og:image" content="${SITE.ogImage}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE.ogImage}">
<meta name="theme-color" content="#0b3954">
<link rel="icon" href="${SITE.logo}">
<link rel="apple-touch-icon" href="${SITE.logo}">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap">
<link rel="stylesheet" href="/assets/css/style.css">
${jsonld(orgSchema)}
${schemas.map(jsonld).join("\n")}
${SITE.ga4 ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${SITE.ga4}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${SITE.ga4}');</script>` : ""}
</head>
<body>
${header(path)}
<main id="main">
${body}
</main>
${footer()}
<script src="/assets/js/config.js"></script>
<script src="/assets/js/track.js"></script>
<script src="/assets/js/main.js" defer></script>
${scripts.map((x) => `<script src="${x}" defer></script>`).join("\n")}
</body>
</html>
`;

const pageHero = (crumbs, h1, lead) => `
<section class="page-hero"><div class="container">
  <nav class="breadcrumb" aria-label="Breadcrumb">${crumbs.map(([u, n], i) => i < crumbs.length - 1 ? `<a href="${u}">${esc(n)}</a> / ` : `<span>${esc(n)}</span>`).join("")}</nav>
  <h1>${h1}</h1>
  <p>${lead}</p>
</div></section>`;

const reviewsSection = (heading = "What our students say on Google") => `
<section class="section section--white" id="reviews"><div class="container">
  <div class="section-head center reveal"><span class="eyebrow">Google reviews</span><h2>${heading}</h2></div>
  <div class="reviews-summary reveal">
    <div class="g">${ICON.google}</div>
    <div><div class="big">Excellent</div><div><span class="stars" aria-label="5 star rating">★★★★★</span> Based on ${SITE.reviewCount}+ Google reviews</div></div>
    <div class="actions">
      <a class="btn btn--dark btn--sm" href="${SITE.googleReviewsUrl}" target="_blank" rel="noopener">Read all reviews</a>
      <a class="btn btn--ghost btn--sm" href="${SITE.writeReviewUrl}" target="_blank" rel="noopener">Write a review</a>
    </div>
  </div>
  <div id="google-reviews-widget"></div>
  <div id="reviews-fallback" class="grid grid-2">
    ${REVIEWS.map((r) => `
    <article class="card review reveal">
      <header><span class="ini" aria-hidden="true">${initials(r.name)}</span><div class="who"><b>${esc(r.name)}</b><small>Google review</small></div><span class="stars" style="margin-left:auto" aria-label="5 stars">★★★★★</span></header>
      <blockquote>“${esc(r.text)}”</blockquote>
      <span class="src">${ICON.google} Posted on Google</span>
    </article>`).join("")}
  </div>
</div></section>`;

const socialSection = () => `
<section class="section section--tight"><div class="container">
  <div class="social-band">
    <a class="social-tile social-tile--ig reveal" href="${SITE.instagram}" target="_blank" rel="noopener">${ICON.ig}<div><h3>Follow @hgpaclasses</h3><p>Results, batch updates, exam tips and campus moments on Instagram.</p></div></a>
    <a class="social-tile social-tile--yt reveal" href="${SITE.youtubeSubscribe}" target="_blank" rel="noopener">${ICON.yt}<div><h3>Subscribe on YouTube</h3><p>Free paper-solving, revision marathons and amendment lectures.</p></div></a>
  </div>
</div></section>`;

const ctaBand = (text = "Not sure which batch fits you?") => `
<section class="section section--tight"><div class="container">
  <div class="cta-band reveal">
    <div><h2>${text}</h2><p>Talk to our counsellor and attend a free demo lecture before you join.</p>
      <p class="cta-band__phones">Call: ${SITE.phones.map((p) => `<a href="tel:${p}">${fmtPhone(p)}</a>`).join(" · ")}</p></div>
    <div style="display:flex;gap:12px;flex-wrap:wrap">
      <a class="btn btn--light" href="/#courses">Explore courses</a>
      <button class="btn btn--dark" data-open-popup>Enquire now ${ICON.arrow}</button>
    </div>
  </div>
</div></section>`;

const facultyCards = (list = FACULTY) => list.map((f) => `
  <article class="card faculty reveal">
    ${f.photo ? `<div class="faculty__photo"><img src="/assets/img/faculty/${f.photo}.webp" alt="${esc(f.name)}" width="300" height="385" loading="lazy"></div>` : `<div class="avatar" aria-hidden="true">${initials(f.name)}</div>`}
    <h3>${esc(f.name)}</h3>
    <div class="role">${esc(f.role)}</div>
    ${f.subjects ? `<p><strong>${esc(f.subjects)}</strong></p>` : ""}
    ${f.bio ? `<p style="margin-top:8px">${esc(f.bio)}</p>` : ""}
  </article>`).join("");

const resultCard = (file, alt) => `<figure class="result reveal"><img src="/assets/img/results/${file}.webp" alt="${esc(alt)}" width="720" height="720" loading="lazy"></figure>`;
const resultsSection = () => `
<section class="section" id="results"><div class="container">
  <div class="section-head center reveal"><span class="eyebrow">Results</span><h2>Our brilliant students</h2><p>ICAI May 2025 examination results of HGPA students.</p></div>
  <div class="results-top">
    ${resultCard(RESULTS.air.img, RESULTS.air.alt)}
    <div class="results-top__text reveal">
      <span class="air-badge">AIR 11</span>
      <h3>Spandan Thanab</h3>
      <p>All India Rank 11 in CA Foundation, May 2025, with 346 out of 400.</p>
      <p>Along with Spandan, HGPA students scored up to 295 in CA Foundation and 339 out of 600 in CA Intermediate.</p>
    </div>
  </div>
  <h3 class="results-title">CA Foundation · May 2025</h3>
  <div class="results-grid">${RESULTS.foundation.map(([n, a]) => resultCard("ca-foundation-" + n, "CA Foundation May 2025: " + a)).join("")}</div>
  <h3 class="results-title">CA Intermediate · May 2025</h3>
  <div class="results-grid">${RESULTS.inter.map(([n, a]) => resultCard("ca-inter-" + n, "CA Intermediate May 2025: " + a)).join("")}</div>
</div></section>`;

const gallerySection = () => `
<section class="section" id="gallery"><div class="container">
  <div class="section-head center reveal"><span class="eyebrow">Gallery</span><h2>Life at HGPA</h2><p>Classrooms, celebrations, sports days and trips with our students.</p></div>
  <figure class="award reveal"><img src="/assets/img/lokmat-award.webp" alt="HGPA receiving the Best Classes award from Lokmat" width="801" height="534" loading="lazy"><figcaption><b>Best Classes Award</b> presented to HGPA by Lokmat</figcaption></figure>
  <div class="gallery">${GALLERY.map((n) => `<a class="gallery__item reveal" href="/assets/img/gallery/photo-${n}.webp" target="_blank" rel="noopener"><img src="/assets/img/gallery/photo-${n}.webp" alt="HGPA students and faculty, photo ${n}" loading="lazy"></a>`).join("")}</div>
</div></section>`;

const faqBlock = (faqs) => `<div class="faq">${faqs.map(([q, a]) => `<details class="reveal"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>`;

/* ============================ PAGES ============================ */
const pages = [];

/* ---------- Home ---------- */
pages.push({
  path: "/",
  title: "HGPA Classes | Best CA, CS & CMA Coaching Classes in Pune & PCMC",
  description: "CA Foundation, CA Inter, CS Executive & CMA coaching plus 11th & 12th Commerce classes in Ravet, Nigdi (PCMC) and Pune. Book a free demo lecture at HGPA.",
  keywords: "CA classes in Pune, CMA classes in Pune, CS classes in Pune, CA foundation classes in Pune, CA inter classes Pune, 11th 12th commerce classes PCMC, accounts classes in Nigdi, coaching classes in Ravet",
  schemas: [faqSchema(FAQS), { "@context": "https://schema.org", "@type": "WebSite", name: SITE.name, url: SITE.url + "/", publisher: { "@id": ORG_ID } },
    { "@context": "https://schema.org", "@type": "VideoObject", name: SITE.featuredVideo.title, description: SITE.featuredVideo.title, thumbnailUrl: `https://i.ytimg.com/vi/${SITE.featuredVideo.id}/hqdefault.jpg`, uploadDate: "2026-12-01", embedUrl: `https://www.youtube.com/embed/${SITE.featuredVideo.id}`, contentUrl: `https://www.youtube.com/watch?v=${SITE.featuredVideo.id}` }],
  body: `
<section class="team-banner" aria-label="The HGPA team">
  <img src="${SITE.teamPhoto}" alt="The HGPA team: Shreyas Sir, Mhasawade Sir, CS Harshwardhan Gaikwad, CMA Kapil Talreja, CA Sanket Kulkarni and Devyani Ma'am" width="2000" height="667" fetchpriority="high">
</section>
<section class="hero hero--center" id="enquire"><div class="container">
  <h1>Pune's <span class="grad">Most Trusted</span> CA, CS &amp; CMA Coaching</h1>
  <p class="hero__lead">Learn from CS Harshwardhan Gaikwad &amp; expert CA, CS and CMA faculty. Classroom batches, recorded lectures, free notes &amp; marathon revisions till your exam.</p>
  <p class="hero__hint">(Click a button below for more information)</p>
  <div class="hero__courses">
    <a class="glass-btn" href="/ca/">${ICON.target} CA Courses</a>
    <a class="glass-btn" href="/cs/">${ICON.file} CS Courses</a>
    <a class="glass-btn" href="/cma/">${ICON.users} CMA Courses</a>
    <a class="glass-btn" href="/12th/">${ICON.video} 11th &amp; 12th</a>
    <a class="glass-btn" href="/books/">${ICON.book} Our Books</a>
  </div>
  <div class="hero__trust">${ICON.google.replace("<svg", '<svg width="30" height="30"')}<div><span class="stars">★★★★★</span> <strong>Excellent</strong> · ${SITE.reviewCount}+ Google reviews</div></div>
</div>
<svg class="hero__wave" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70 C 240 20 420 110 720 70 S 1200 20 1440 60 V120 H0Z" fill="rgba(255,255,255,.18)"/><path d="M0 90 C 300 50 520 120 820 88 S 1260 60 1440 84 V120 H0Z" fill="#f4f8fb"/></svg>
</section>

<div class="container">
  <div class="stats">
    <div class="stat"><b>3</b><span>Professional courses: CA, CS, CMA</span></div>
    <div class="stat"><b>3</b><span>Branches in Pune & PCMC</span></div>
    <div class="stat"><b>${SITE.reviewCount}+</b><span>5-star Google reviews</span></div>
    <div class="stat"><b>AIR</b><span>All India Rank holder faculty</span></div>
  </div>
</div>

<section class="section" id="courses"><div class="container">
  <div class="section-head reveal"><span class="eyebrow">Courses</span><h2>Coaching for every stage of your commerce career</h2><p>From 11th Commerce to CMA Final, structured batches built around the latest ICAI, ICSI and ICMAI syllabus.</p></div>
  <div class="grid grid-4">
    <a class="card course-card reveal" href="/ca/"><span class="tag">CA</span><h3>Chartered Accountancy</h3><ul><li>CA Foundation (Regular & Revision)</li><li>CA Intermediate</li></ul><span class="more">View CA classes ${ICON.arrow.replace("<svg", '<svg width="18" height="18"')}</span></a>
    <a class="card course-card reveal" href="/cs/"><span class="tag">CS</span><h3>Company Secretary</h3><ul><li>CS Executive (all subjects)</li><li>Law, FM, Accounts, Capital Market</li></ul><span class="more">View CS classes ${ICON.arrow.replace("<svg", '<svg width="18" height="18"')}</span></a>
    <a class="card course-card reveal" href="/cma/"><span class="tag">CMA</span><h3>Cost & Management Accountancy</h3><ul><li>CMA Foundation & Inter</li><li>CMA Final, SFM Fast Track</li></ul><span class="more">View CMA classes ${ICON.arrow.replace("<svg", '<svg width="18" height="18"')}</span></a>
    <a class="card course-card reveal" href="/12th/"><span class="tag">11th & 12th</span><h3>Commerce Coaching</h3><ul><li>CBSE board</li><li>Maharashtra State Board</li></ul><span class="more">View 11th & 12th ${ICON.arrow.replace("<svg", '<svg width="18" height="18"')}</span></a>
  </div>
</div></section>

<section class="section"><div class="container">
  <div class="section-head center reveal"><span class="eyebrow">Mode of teaching</span><h2>Learn the way that suits you</h2></div>
  <div class="grid grid-3 modes">
    ${[
      ["users", "Classroom batches", "Face-to-face lectures at our Ravet, Nigdi Pradhikaran and Pune city branches, with in-class doubt solving."],
      ["video", "Recorded lectures", "Full recorded and fast-track batches you can watch on phone, tablet or laptop, at your own pace."],
      ["chat", "Doubt support & tests", "Regular doubt sessions, WhatsApp support, chapter tests and revision marathons right up to the exam."],
    ].map(([i, h, p]) => `<div class="card mode reveal"><div class="mode__icon">${ICON[i]}</div><h3>${h}</h3><p>${p}</p></div>`).join("")}
  </div>
</div></section>

<section class="section section--dark"><div class="container">
  <div class="section-head reveal"><span class="eyebrow">Why HGPA</span><h2>Why students choose HGPA Classes</h2></div>
  <div class="grid grid-3">
    ${[
      ["target", "Conceptual clarity", "Every topic is taught from first principles, so you understand the why and can handle any twist in the exam."],
      ["file", "Exam-focused practice", "Chapter-wise practice, MCQ preparation and past-paper solving as per the applicable ICAI, ICSI and ICMAI syllabus."],
      ["video", "Marathons & recorded lectures", "Revision marathons, amendment lectures and fast-track recorded batches you can watch on phone, tablet or laptop."],
      ["users", "Expert faculty", "Qualified CA, CS and CMA faculty, including an All India Rank holder, who teach their own specialisation."],
      ["chat", "Doubt-solving support", "Regular doubt sessions and direct WhatsApp support, so no question stays unanswered before the exam."],
      ["book", "Free notes & resources", "Free notes, marathon PDFs and paper analyses shared with students and on our YouTube channel."],
    ].map(([i, h, p]) => `<div class="card reveal"><div class="icon-box">${ICON[i].replace('stroke-width', 'stroke="#0072a8" stroke-width')}</div><h3>${h}</h3><p>${p}</p></div>`).join("")}
  </div>
</div></section>

${resultsSection()}

<section class="section"><div class="container">
  <div class="section-head reveal"><span class="eyebrow">Educators of HGPA</span><h2>Learn from qualified CA, CS & CMA faculty</h2></div>
  <div class="grid grid-4">${facultyCards(FACULTY.filter((f) => f.photo).slice(0, 4))}</div>
  <p style="margin-top:24px"><a class="btn btn--ghost btn--sm" href="/about-us/#faculty">Meet the full team ${ICON.arrow}</a></p>
</div></section>

${reviewsSection()}

<section class="section"><div class="container">
  <div class="two-col">
    <div class="reveal">
      <span class="eyebrow">Free lectures</span>
      <h2>Watch HGPA on YouTube</h2>
      <p style="margin:14px 0 24px">Complete paper solving, paper analyses and revision marathons for CA, CS and CMA, free on our YouTube channel.</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap">
        <a class="btn btn--primary" href="${SITE.youtubeSubscribe}" target="_blank" rel="noopener">${ICON.yt} Subscribe</a>
        <a class="btn btn--ghost" href="${SITE.youtube}/videos" target="_blank" rel="noopener">All videos</a>
      </div>
    </div>
    <div class="video-wrap reveal">
      <button data-yt="https://www.youtube-nocookie.com/embed/${SITE.featuredVideo.id}" aria-label="Play: ${esc(SITE.featuredVideo.title)}" style="background-image:linear-gradient(rgba(14,26,58,.35),rgba(14,26,58,.55)),url(https://i.ytimg.com/vi/${SITE.featuredVideo.id}/hqdefault.jpg);background-size:cover;background-position:center">
        <span><span class="play">${ICON.play}</span><span style="display:block;max-width:420px;margin:0 auto;padding:0 18px;font-weight:600">${esc(SITE.featuredVideo.title)}</span></span>
      </button>
    </div>
  </div>
</div></section>

${socialSection()}

<section class="section section--white"><div class="container">
  <div class="section-head center reveal"><span class="eyebrow">Branches</span><h2>Visit an HGPA branch near you</h2></div>
  <div class="grid grid-3">
    ${BRANCHES.map((b) => `<div class="card branch reveal"><h3>${esc(b.name)}</h3><address>${esc(b.street)}, ${esc(b.city)} – ${b.pin}</address><a class="btn btn--dark btn--sm" href="${b.map}" target="_blank" rel="noopener">Get directions ${ICON.arrow}</a></div>`).join("")}
  </div>
</div></section>

<section class="section"><div class="container">
  <div class="section-head center reveal"><span class="eyebrow">FAQ</span><h2>Frequently asked questions</h2></div>
  ${faqBlock(FAQS)}
</div></section>

${ctaBand()}
`,
});

/* ---------- About ---------- */
pages.push({
  path: "/about-us/",
  title: "About HGPA Classes | CA, CS & CMA Coaching Institute in Pune",
  description: "HGPA Classes, founded by CS Harshwardhan Gaikwad, provides quality CA, CS and CMA coaching with conceptual clarity in Pune and PCMC. Meet our faculty.",
  schemas: [breadcrumbSchema([["/", "Home"], ["/about-us/", "About Us"]]),
    { "@context": "https://schema.org", "@type": "Person", name: "CS Harshwardhan Gaikwad", jobTitle: "Founder, HGPA Classes", worksFor: { "@id": ORG_ID }, sameAs: [SITE.youtube] }],
  body: `
${pageHero([["/", "Home"], ["/about-us/", "About Us"]], "About HGPA Classes", "Quality coaching for Chartered Accountancy, Company Secretary and Cost & Management Accountancy, built on conceptual clarity.")}
<section class="section"><div class="container two-col">
  <div class="prose reveal">
    <h2>Welcome to HGPA Classes</h2>
    <p>HGPA provides quality coaching for Chartered Accountancy (CA), Company Secretary (CS) and Cost & Management Accountancy (CMA), as well as 11th and 12th Commerce. We teach for conceptual clarity, not rote learning, so students can apply what they learn in the exam and in their careers.</p>
    <p>Along with classroom batches at Ravet, Nigdi Pradhikaran and Sadashiv Peth, HGPA runs virtual and recorded lectures. Our YouTube channel shares revision lectures, amendments, paper analyses and complete paper solving to help CA, CS and CMA students across India.</p>
    <h2>About the founder: CS Harshwardhan Gaikwad</h2>
    <p>CS Harshwardhan Gaikwad, the founder of HGPA, is a Company Secretary who qualified at a very young age. He brings confidence and a drive to win, shown by his record in academics and teaching. He started teaching early and has experience conducting audits and working with investment banks, which he brings into the classroom with practical examples.</p>
    <h2>Our approach</h2>
    <ul>
      <li>Complete syllabus coverage as per the latest ICAI, ICSI and ICMAI study material</li>
      <li>Chapter-wise teaching followed by practice and MCQs</li>
      <li>Revision marathons and important-question practice before exams</li>
      <li>Regular doubt-solving and exam guidance</li>
    </ul>
  </div>
  <aside class="card sticky reveal"><h3>Book a free demo lecture</h3><p style="margin-bottom:16px">Talk to our counsellor about the right batch for you.</p>${enquiryForm("about")}</aside>
</div></section>
<section class="section section--white" id="faculty"><div class="container">
  <div class="section-head reveal"><span class="eyebrow">Team</span><h2>Educators of HGPA</h2></div>
  <div class="grid grid-4">${facultyCards()}</div>
</div></section>
${resultsSection()}
${gallerySection()}
${reviewsSection()}
${socialSection()}
${ctaBand()}
`,
});

/* ---------- Course pages ---------- */
function coursePage({ path, crumb, title, description, keywords, h1, lead, courseName, intro, levels, highlights, faqs, defaultCourse, facultyFilter }) {
  const fac = FACULTY.filter((f) => facultyFilter.includes(f.name));
  return {
    path, title, description, keywords,
    schemas: [breadcrumbSchema([["/", "Home"], [path, crumb]]), courseSchema(courseName, description), faqSchema(faqs)],
    body: `
${pageHero([["/", "Home"], [path, crumb]], h1, lead)}
<section class="section"><div class="container two-col">
  <div class="prose">
    <div class="reveal">${intro}</div>
    ${levels.map((l) => `
    <div class="reveal" id="${l.id}">
      <h2>${l.title}</h2>
      <p>${l.text}</p>
      <table class="subject-table"><thead><tr><th>Subject</th><th>Faculty</th></tr></thead><tbody>
        ${l.subjects.map(([s, f]) => `<tr><td>${esc(s)}</td><td>${esc(f || "HGPA faculty")}</td></tr>`).join("")}
      </tbody></table>
    </div>`).join("")}
    <div class="reveal">
      <h2>Course highlights</h2>
      <ul>${highlights.map((h) => `<li>${h}</li>`).join("")}</ul>
    </div>
  </div>
  <aside class="card sticky reveal"><h3>Enquire about ${esc(crumb)} batches</h3><p style="margin-bottom:16px">Get batch timings, fees and a free demo lecture.</p>${enquiryForm("course", { course: defaultCourse })}</aside>
</div></section>
${fac.length ? `<section class="section section--white"><div class="container"><div class="section-head reveal"><span class="eyebrow">Faculty</span><h2>Your ${esc(crumb)} faculty</h2></div><div class="grid grid-3">${facultyCards(fac)}</div></div></section>` : ""}
${reviewsSection(`Why students recommend HGPA for ${esc(crumb)}`)}
<section class="section"><div class="container"><div class="section-head center reveal"><span class="eyebrow">FAQ</span><h2>${esc(crumb)} coaching: FAQs</h2></div>${faqBlock(faqs)}</div></section>
${socialSection()}
${ctaBand()}
`,
  };
}

pages.push(coursePage({
  path: "/ca/", crumb: "CA Classes",
  title: "CA Foundation & CA Inter Classes in Pune | HGPA Classes",
  description: "Join the best CA Foundation and CA Intermediate coaching classes in Pune and PCMC at HGPA. Regular and revision batches, expert faculty and a free demo lecture.",
  keywords: "CA foundation classes in Pune, CA inter classes in Pune, best CA classes in Pune, CA coaching in PCMC, CA classes Ravet, CA classes Nigdi",
  h1: "CA Foundation &amp; CA Inter Classes in Pune",
  lead: "Build your foundation and begin your success story. Structured CA coaching with complete syllabus coverage, practice and revision.",
  courseName: "CA Foundation & CA Intermediate Coaching",
  defaultCourse: "CA Foundation",
  intro: `<h2>CA coaching at HGPA Classes</h2><p>Your journey to becoming a Chartered Accountant starts here. HGPA's CA batches are designed for students who want structured preparation, strong conceptual understanding and full coverage of the ICAI syllabus. We build strong fundamentals in every subject so you can walk into the exam with confidence.</p>`,
  levels: [
    { id: "foundation", title: "CA Foundation (Regular & Revision batches)", text: "The CA Foundation Regular batch covers the complete syllabus from scratch, while the Revision batch helps you consolidate and practise important questions before the exam.",
      subjects: [["Accounting", "CMA Kapil Talreja"], ["Business Laws", "CS Harshwardhan Gaikwad"], ["Quantitative Aptitude (Maths, Stats & LR)", "CMA Kapil Talreja"], ["Business Economics", "CA CS Shweta Jain"], ["Business Correspondence & Reporting", "CA Raveena Kumar"]] },
    { id: "inter", title: "CA Intermediate", text: "Subject-wise and combo batches for CA Intermediate, taught by faculty who specialise in each paper.",
      subjects: [["Advanced Accounting", "CMA Kapil Talreja"], ["Auditing & Ethics", "CA CS Shweta Jain"], ["Financial Management", "CS Harshwardhan Gaikwad"], ["Indirect Taxes (GST)", "CS Harshwardhan Gaikwad"]] },
  ],
  highlights: ["Complete syllabus coverage as per the applicable ICAI syllabus", "Conceptual and detailed teaching, chapter by chapter", "Regular practice sessions and MCQ-based preparation", "Practice of important examination questions", "Doubt-solving sessions", "Revision and examination guidance", "Subject-wise or combo enrolment"],
  faqs: [
    ["Which CA levels does HGPA coach?", "HGPA coaches CA Foundation (Regular and Revision batches) and CA Intermediate, with subject-wise and combo options."],
    ["Where are the CA classes held?", "CA classes run at our Ravet and Nigdi Pradhikaran branches in PCMC and at Sadashiv Peth in Pune city, with recorded options for selected subjects."],
    ["Can I join only one subject?", "Yes. You can enrol in individual subjects or take the full combo for CA Foundation or CA Inter."],
    ["Is there a demo lecture for CA Foundation?", "Yes. Fill in the enquiry form or WhatsApp +91 96651 95753 to book a free demo lecture."],
  ],
  facultyFilter: ["CS Harshwardhan Gaikwad", "CMA Kapil Talreja", "CA CS Shweta Jain", "CA Raveena Kumar"],
}));

pages.push(coursePage({
  path: "/cs/", crumb: "CS Classes",
  title: "CS Executive Coaching Classes in Pune | HGPA Classes",
  description: "CS Executive coaching in Pune & PCMC at HGPA, founded by CS Harshwardhan Gaikwad. Law, FM, Accounts, Capital Market & Securities Laws. Free demo lecture.",
  keywords: "CS executive classes in Pune, CS coaching in Pune, company secretary classes PCMC, CS classes Nigdi, CS classes Ravet",
  h1: "CS Executive Classes in Pune",
  lead: "Company Secretary coaching from a CS-founded institute, with subject experts for every CS Executive paper.",
  courseName: "CS Executive Coaching",
  defaultCourse: "CS Executive",
  intro: `<h2>Company Secretary coaching at HGPA</h2><p>HGPA was founded by CS Harshwardhan Gaikwad, so Company Secretary coaching is at the core of what we do. Our CS Executive batches combine clear concept teaching with case-based practice, latest amendments and revision lectures, all aligned to the ICSI syllabus.</p>`,
  levels: [
    { id: "executive", title: "CS Executive", text: "Subject-wise and combo batches for CS Executive.",
      subjects: [["Corporate & Management Accounting", "CMA Kapil Talreja"], ["Financial Management", "CS Harshwardhan Gaikwad"], ["Economic, Commercial & Business Laws (EBCL)", "CA CS Shweta Jain"], ["Capital Market", "CA CS Tejal Katariya"], ["Securities Laws", "CA Preet Shah"]] },
  ],
  highlights: ["Taught as per the latest ICSI syllabus", "Concept-first teaching with practical examples", "Amendment and revision lectures", "Practice of important and past exam questions", "Regular doubt-solving", "Subject-wise or combo enrolment"],
  faqs: [
    ["Which CS level does HGPA coach?", "HGPA currently runs CS Executive batches, with subject-wise and combo options."],
    ["Who teaches CS at HGPA?", "CS Executive subjects are taught by CS Harshwardhan Gaikwad, CMA Kapil Talreja, CA CS Shweta Jain, CA CS Tejal Katariya and CA Preet Shah."],
    ["Are amendment lectures included?", "Yes. Amendment and revision lectures are part of the course, and many are also shared on our YouTube channel."],
  ],
  facultyFilter: ["CS Harshwardhan Gaikwad", "CMA Kapil Talreja", "CA CS Shweta Jain", "CA CS Tejal Katariya", "CA Preet Shah"],
}));

pages.push(coursePage({
  path: "/cma/", crumb: "CMA Classes",
  title: "CMA Foundation, Inter & Final Classes in Pune | HGPA Classes",
  description: "CMA Foundation, CMA Inter and CMA Final coaching in Pune and PCMC at HGPA, with an All India Rank holder faculty. SFM Fast Track recorded batch available.",
  keywords: "CMA classes in Pune, CMA foundation classes in Pune, CMA inter classes Pune, CMA final classes Pune, CMA SFM classes, CMA coaching PCMC",
  h1: "CMA Foundation, Inter &amp; Final Classes in Pune",
  lead: "Cost & Management Accountancy coaching with an All India Rank holder faculty, classroom batches and recorded fast-track options.",
  courseName: "CMA Foundation, Intermediate & Final Coaching",
  defaultCourse: "CMA Intermediate",
  intro: `<h2>CMA coaching at HGPA Classes</h2><p>HGPA's CMA faculty includes founder CS Harshwardhan Gaikwad and CMA Kapil Talreja, an All India Rank holder in CMA Final. We cover every level of the ICMAI course, from CMA Foundation to CMA Final, with complete paper solving and paper analysis before each exam.</p>`,
  levels: [
    { id: "foundation", title: "CMA Foundation", text: "Strong basics in accounting, law, maths and economics for students starting CMA.",
      subjects: [["Fundamentals of Accounting", ""], ["Fundamentals of Business Laws", ""], ["Business Mathematics & Statistics", ""], ["Business Economics & Management", ""]] },
    { id: "inter", title: "CMA Intermediate", text: "Group-wise coaching for CMA Inter, including Business Laws & Ethics and Operations & Strategic Management (OMSM).",
      subjects: [["Business Laws & Ethics", "CS Harshwardhan Gaikwad"], ["Financial Accounting", ""], ["Cost Accounting", ""], ["Operations & Strategic Management (OMSM)", "CS Harshwardhan Gaikwad"]] },
    { id: "final", title: "CMA Final", text: "Advanced batches including the CMA Final SFM Fast Track: about 70 hours across roughly 60 recorded lectures, with soft-copy study material, watchable on Android, iPhone, iPad and Windows laptops.",
      subjects: [["Strategic Financial Management (SFM), Fast Track", "CS Harshwardhan Gaikwad"], ["Corporate & Economic Laws", "CS Harshwardhan Gaikwad"], ["Cost & Management Audit (CMAD)", "CS Harshwardhan Gaikwad"], ["Strategic Cost Management", ""], ["Strategic Performance Management & Business Valuation (SPMBV)", ""]] },
  ],
  highlights: ["All India Rank holder faculty", "Classroom and recorded fast-track batches", "Complete paper solving and paper analysis every attempt", "Free CMA Final SFM marathon notes", "Soft-copy study material included with recorded batches", "Direct WhatsApp tech and doubt support"],
  faqs: [
    ["Does HGPA offer recorded CMA lectures?", "Yes. Recorded and fast-track batches such as CMA Final SFM Fast Track are available and run on Android, iPhone, iPad and Windows laptops."],
    ["Who teaches CMA at HGPA?", "CMA is taught by CMA Kapil Talreja (All India Rank holder in CMA Final) and CS Harshwardhan Gaikwad, along with the HGPA faculty team."],
    ["Are CMA paper solutions available for free?", "Yes. Complete paper solving and paper analysis for CMA Inter and Final are published free on the HGPA YouTube channel."],
  ],
  facultyFilter: ["CS Harshwardhan Gaikwad", "CMA Kapil Talreja"],
}));

pages.push(coursePage({
  path: "/12th/", crumb: "11th & 12th Commerce",
  title: "11th & 12th Commerce Classes in PCMC & Pune | CBSE & State Board",
  description: "11th and 12th Commerce coaching for CBSE and Maharashtra State Board in Ravet, Nigdi and Pune. Accounts, Economics, OCM and Maths classes at HGPA. Free demo.",
  keywords: "11th commerce classes in PCMC, 12th commerce classes in Pune, accounts classes in Nigdi, CBSE 11th 12th classes Pune, state board 12th commerce classes Ravet",
  h1: "11th &amp; 12th Commerce Classes in PCMC &amp; Pune",
  lead: "Board-exam coaching for CBSE and Maharashtra State Board commerce students, with a head start for CA, CS and CMA.",
  courseName: "11th & 12th Commerce Coaching (CBSE & Maharashtra State Board)",
  defaultCourse: "12th Commerce (CBSE / State Board)",
  intro: `<h2>Commerce coaching for 11th & 12th</h2><p>HGPA's 11th and 12th Commerce batches prepare students for their board exams with clear concept teaching and regular practice, while building a base for CA Foundation, CS and CMA.</p>`,
  levels: [
    { id: "cbse", title: "11th & 12th CBSE", text: "Complete CBSE commerce coaching with NCERT-aligned teaching, worksheets and board-pattern tests.",
      subjects: [["Accountancy", ""], ["Economics", ""], ["Business Studies", ""], ["Applied Mathematics / Mathematics", ""]] },
    { id: "state", title: "11th & 12th Maharashtra State Board", text: "Coaching for HSC commerce students as per the Maharashtra State Board syllabus.",
      subjects: [["Book-Keeping & Accountancy", ""], ["Economics", ""], ["Organisation of Commerce & Management (OCM)", ""], ["Secretarial Practice (SP)", ""], ["Mathematics & Statistics", ""]] },
  ],
  highlights: ["CBSE and Maharashtra State Board batches", "Concept-first teaching with regular practice", "Board-pattern tests and revision", "Guidance for CA, CS and CMA after 12th", "Branches in Ravet, Nigdi Pradhikaran and Pune city"],
  faqs: [
    ["Do you teach both CBSE and State Board?", "Yes. HGPA has separate 11th and 12th Commerce batches for CBSE and the Maharashtra State Board."],
    ["Which subjects are covered?", "Accounts, Economics, Business Studies or OCM, Secretarial Practice and Maths/Statistics, depending on your board."],
    ["Do you guide students for CA after 12th?", "Yes. Our faculty guide students on choosing between CA, CS and CMA and preparing for the Foundation level."],
  ],
  facultyFilter: [],
}));

/* ---------- Books & Notes ---------- */
pages.push({
  path: "/books/",
  title: "CA, CS & CMA Books and Notes | Order Online | HGPA Classes",
  description: "Order HGPA's CA, CS and CMA books, printed notes and soft-copy notes by HGPA faculty. Delivery across India. Pay on confirmation.",
  keywords: "CA notes Pune, CMA notes, CS executive notes, CA foundation books, HGPA notes, CMA SFM notes",
  schemas: [breadcrumbSchema([["/", "Home"], ["/books/", "Books & Notes"]])],
  scripts: ["/assets/js/store.js"],
  body: `
${pageHero([["/", "Home"], ["/books/", "Books & Notes"]], "Books &amp; Notes", "Books, printed notes and soft-copy notes prepared by HGPA faculty for CA, CS and CMA.")}
<section class="section"><div class="container">
  <div class="store-filters" role="group" aria-label="Filter by course">
    <button class="chip is-on" data-filter="all">All</button><button class="chip" data-filter="CA">CA</button><button class="chip" data-filter="CS">CS</button><button class="chip" data-filter="CMA">CMA</button><button class="chip" data-filter="11th & 12th">11th &amp; 12th</button>
  </div>
  <div class="grid grid-3" id="store-grid" aria-live="polite"><p>Loading books and notes…</p></div>
  <noscript><p>Please enable JavaScript to see books and notes, or WhatsApp us at ${fmtPhone("+" + SITE.whatsapp)}.</p></noscript>
  <p class="store-note">Orders are confirmed by our team on call or WhatsApp, with payment details. Need help? <a href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener">WhatsApp us</a>.</p>
</div></section>

<div class="popup" id="order-popup" role="dialog" aria-modal="true" aria-labelledby="order-title" aria-hidden="true">
  <div class="popup__box">
    <button class="popup__close" aria-label="Close">×</button>
    <div class="popup__side order-side">
      <img class="order-img" alt="" hidden>
      <span class="eyebrow" id="order-type"></span>
      <h2 id="order-title"></h2>
      <p id="order-desc"></p>
      <p class="order-price" id="order-price"></p>
    </div>
    <div class="popup__main">
      <h3>Place your order</h3>
      <p>We'll call or WhatsApp you to confirm and share payment details.</p>
      <form class="form" data-order novalidate>
        <input class="hp" type="text" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">
        <input type="hidden" name="product_id">
        <div><label for="o-name">Full name</label><input id="o-name" name="name" autocomplete="name" required></div>
        <div class="row">
          <div><label for="o-phone">Mobile number</label><input id="o-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="10-digit mobile"></div>
          <div><label for="o-email">Email <small>(optional)</small></label><input id="o-email" name="email" type="email" autocomplete="email"></div>
        </div>
        <div class="ship">
          <div><label for="o-address">Delivery address</label><textarea id="o-address" name="address" rows="2" autocomplete="street-address"></textarea></div>
          <div class="row">
            <div><label for="o-city">City</label><input id="o-city" name="city" autocomplete="address-level2"></div>
            <div><label for="o-pin">PIN code</label><input id="o-pin" name="pin" inputmode="numeric" maxlength="6" autocomplete="postal-code"></div>
          </div>
        </div>
        <div><label for="o-qty">Quantity</label><input id="o-qty" name="qty" type="number" min="1" max="20" value="1"></div>
        <button class="btn btn--primary" type="submit">Place order ${ICON.arrow}</button>
        <p class="form-status" role="status" aria-live="polite"></p>
        <p class="consent">By ordering, you agree to be contacted by HGPA Classes about this order. See our <a href="/privacy-policy/">privacy policy</a>.</p>
      </form>
    </div>
  </div>
</div>
`,
});

/* ---------- Contact ---------- */
pages.push({
  path: "/contact-us/",
  title: "Contact HGPA Classes | Ravet, Nigdi & Sadashiv Peth, Pune",
  description: "Contact HGPA Classes for CA, CS, CMA and 11th & 12th Commerce admissions. Call +91 96651 95753, WhatsApp, or visit our Ravet, Nigdi or Sadashiv Peth branch.",
  schemas: [breadcrumbSchema([["/", "Home"], ["/contact-us/", "Contact Us"]]), { "@context": "https://schema.org", "@type": "ContactPage", name: "Contact HGPA Classes", url: SITE.url + "/contact-us/", about: { "@id": ORG_ID } }],
  body: `
${pageHero([["/", "Home"], ["/contact-us/", "Contact Us"]], "Contact HGPA Classes", "Call, WhatsApp or visit us. We'll help you choose the right batch.")}
<section class="section"><div class="container two-col">
  <div class="reveal">
    <div class="grid grid-2" style="margin-bottom:22px">
      <div class="card"><div class="icon-box">${ICON.phone.replace("<svg", '<svg style="fill:#0072a8;stroke:none"')}</div><h3>Call us</h3>${SITE.phones.map((p) => `<p><a href="tel:${p}">${fmtPhone(p)}</a></p>`).join("")}</div>
      <div class="card"><div class="icon-box">${ICON.mail.replace("<svg", '<svg style="fill:#0072a8;stroke:none"')}</div><h3>Email & WhatsApp</h3><p><a href="mailto:${SITE.email}">${SITE.email}</a></p><p><a href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener">WhatsApp: ${fmtPhone("+" + SITE.whatsapp)}</a></p></div>
    </div>
    ${BRANCHES.map((b) => `<div class="card branch" style="margin-bottom:18px"><h2 style="font-size:1.3rem;margin-bottom:6px">${esc(b.name)}</h2><address>${esc(b.street)}, ${esc(b.city)} – ${b.pin}, Maharashtra</address><iframe class="map" src="${b.embed}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Map: HGPA ${esc(b.name)}"></iframe><p style="margin-top:12px"><a class="btn btn--dark btn--sm" href="${b.map}" target="_blank" rel="noopener">Open in Google Maps ${ICON.arrow}</a></p></div>`).join("")}
  </div>
  <aside class="card sticky reveal"><h2 style="font-size:1.5rem">Send us a message</h2><p style="margin:6px 0 16px">We usually reply within a few hours.</p>${enquiryForm("contact", { message: true, button: "Send enquiry" })}</aside>
</div></section>
${socialSection()}
`,
});

/* ---------- Privacy ---------- */
pages.push({
  path: "/privacy-policy/",
  title: "Privacy Policy | HGPA Classes",
  description: "How HGPA Classes collects and uses the information you share through enquiry forms on hgpaclasses.com.",
  schemas: [breadcrumbSchema([["/", "Home"], ["/privacy-policy/", "Privacy Policy"]])],
  body: `
${pageHero([["/", "Home"], ["/privacy-policy/", "Privacy Policy"]], "Privacy Policy", "How we handle the details you share with us.")}
<section class="section"><div class="container prose">
  <h2>Information we collect</h2>
  <p>When you fill in an enquiry form we collect your name, mobile number and, optionally, your email, course of interest, preferred branch and message.</p>
  <h2>How we use it</h2>
  <p>We use these details only to respond to your enquiry, share course and batch information, and arrange demo lectures by phone, WhatsApp or email. We do not sell or rent your information to anyone.</p>
  <h2>Website analytics</h2>
  <p>Our website uses its own analytics, stored on our own server, to understand which pages and courses are useful. It records the pages you open, the time spent on them, how far you scroll, and clicks on our call, WhatsApp and social links, together with a random visitor ID kept in your browser. We do not use advertising trackers. If you submit an enquiry or an order, the details you enter are linked to that visitor ID so our counsellors can understand your interest in a course. You can turn analytics off with the "Decline" button in the notice at the bottom of the page, or by clearing your browser storage.</p>
  <h2>Book and notes orders</h2>
  <p>When you order books or notes we collect your name, mobile number, email and delivery address only to process and deliver your order and to contact you about it.</p>
  <h2>Third-party services</h2>
  <p>This website uses third-party services to deliver form messages, show Google reviews, embed YouTube videos and maps, and (if enabled) measure website traffic. These services may set their own cookies under their own privacy policies.</p>
  <h2>Your choices</h2>
  <p>You can ask us to stop contacting you or to delete your details at any time by emailing <a href="mailto:${SITE.email}">${SITE.email}</a> or calling ${fmtPhone(SITE.phones[0])}.</p>
</div></section>`,
});

/* ============================ WRITE ============================ */
const write = (rel, content) => {
  const file = join(OUT, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};

for (const p of pages) write(p.path === "/" ? "index.html" : `${p.path.slice(1)}index.html`, layout(p));

// 404
write("404.html", layout({
  path: "/404.html", title: "Page not found | HGPA Classes", description: "The page you're looking for isn't here.",
  body: `${pageHero([["/", "Home"], ["/404.html", "404"]], "Page not found", "The page may have moved. Try one of our courses below.")}
  <section class="section"><div class="container"><div class="grid grid-4">
  ${[["/ca/", "CA Classes"], ["/cs/", "CS Classes"], ["/cma/", "CMA Classes"], ["/12th/", "11th & 12th"]].map(([u, n]) => `<a class="card course-card" href="${u}"><h3>${n}</h3><span class="more">Open ${ICON.arrow.replace("<svg", '<svg width="18" height="18"')}</span></a>`).join("")}
  </div></div></section>`,
}).replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex">'));

// sitemap.xml
const today = new Date().toISOString().slice(0, 10);
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${SITE.url}${p.path}</loc><lastmod>${today}</lastmod><changefreq>${p.path === "/" ? "weekly" : "monthly"}</changefreq><priority>${p.path === "/" ? "1.0" : p.path.includes("privacy") ? "0.3" : "0.8"}</priority></url>`).join("\n")}
</urlset>
`);

write("robots.txt", `User-agent: *
Allow: /
Disallow: /404.html
Disallow: /admin/
Disallow: /api/

Sitemap: ${SITE.url}/sitemap.xml
`);

write("site.webmanifest", JSON.stringify({
  name: SITE.name, short_name: "HGPA", start_url: "/", display: "standalone", background_color: "#f4f8fb", theme_color: "#0b3954",
  icons: [{ src: SITE.logo, sizes: "512x512", type: "image/png" }],
}, null, 2));

// Apache (.htaccess): force https + www, 301 redirect old WordPress URLs, caching, compression.
write(".htaccess", `# HGPA Classes — Apache config
ErrorDocument 404 /404.html
Options -Indexes

<IfModule mod_rewrite.c>
RewriteEngine On
# Force HTTPS and www
RewriteCond %{HTTPS} off [OR]
RewriteCond %{HTTP_HOST} !^www\\. [NC]
RewriteRule ^(.*)$ https://www.hgpaclasses.com/$1 [L,R=301]

# 301 redirects from old WordPress pages (keeps Google rankings)
RewriteRule ^ca-inter/?$ /ca/#inter [R=301,L,NE]
RewriteRule ^ca-foundation-rrgular/?$ /ca/#foundation [R=301,L,NE]
RewriteRule ^ca-foundation-revision/?$ /ca/#foundation [R=301,L,NE]
RewriteRule ^cs-executive/?$ /cs/ [R=301,L]
RewriteRule ^cma-inter/?$ /cma/#inter [R=301,L,NE]
RewriteRule ^cma-final/?$ /cma/#final [R=301,L,NE]
RewriteRule ^cma-final-sfm-fast-strack/?$ /cma/#final [R=301,L,NE]
RewriteRule ^cs-harshwardhan-gaikwad/?$ /about-us/ [R=301,L]
RewriteRule ^cma-kapil-talreja/?$ /about-us/#faculty [R=301,L,NE]
RewriteRule ^courses/?$ /#courses [R=301,L,NE]
RewriteRule ^gallery/?$ /about-us/#gallery [R=301,NE,L]
RewriteRule ^more-services/?$ /contact-us/ [R=301,L]
</IfModule>

<IfModule mod_deflate.c>
AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json image/svg+xml text/xml application/xml
</IfModule>

<IfModule mod_expires.c>
ExpiresActive On
ExpiresByType text/css "access plus 1 month"
ExpiresByType application/javascript "access plus 1 month"
ExpiresByType image/png "access plus 6 months"
ExpiresByType image/webp "access plus 6 months"
ExpiresByType image/jpeg "access plus 6 months"
ExpiresByType text/html "access plus 0 seconds"
</IfModule>
`);

// Netlify / Cloudflare Pages equivalent
write("_redirects", `/ca-inter/                    /ca/#inter         301
/ca-foundation-rrgular/       /ca/#foundation    301
/ca-foundation-revision/      /ca/#foundation    301
/cs-executive/                /cs/               301
/cma-inter/                   /cma/#inter        301
/cma-final/                   /cma/#final        301
/cma-final-sfm-fast-strack/   /cma/#final        301
/cs-harshwardhan-gaikwad/     /about-us/         301
/cma-kapil-talreja/           /about-us/#faculty 301
/courses/                     /#courses          301
/gallery/                     /about-us/#gallery 301
/more-services/               /contact-us/       301
`);

console.log(`Built ${pages.length} pages + 404, sitemap.xml, robots.txt, .htaccess → ${OUT}`);
