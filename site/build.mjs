// Builds milegazette.com. Vercel runs this on every push, so adding an article file to cards/, guides/ or destinations/
// is all it takes to publish: it gets the design, a photo, a place on the front page and its section, and a sitemap entry.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), OUT = path.join(ROOT, "dist"), SITE = "https://milegazette.com", NAME = "Mile Gazette";
const SECTIONS = { destinations: "Destinations", guides: "Guides", cards: "Cards and points" };
const INTRO = { destinations: "Where to go, what it costs and how long you need.", guides: "How to plan, book and pay less.", cards: "General information, not financial advice. Check terms with the card issuer before you apply." };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const esc = (s = "") => String(s).replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const strip = (s = "") => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const first = (t, re) => (t.match(re) || [])[1];
const today = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" }).format(new Date());

// Titles that lost their year ("Cheap Flights in: 7 Tactics") and claims of first-hand testing nobody can back up.
const fix = (s = "") => s.replace(/ \([^()]*\bI(?:['’]ve|['’]d| )[^()]*\)/g, "").replace(/ (?:in|for|of)(?=:)/g, "").replace(/ in \((?=[A-Z$])/g, " (").replace(/We tested 20\+ (?:travel )?cards(?:\.| to find)/gi, (m) => (m.endsWith(".") ? "" : "A look at")).replace(/We tested cards/g, "We compared cards").replace(/We tested/g, "We looked at").replace(/we tested/gi, "we looked at").replace(/: How I Did It(?: \(And You Can Too\))?/, ": How to Do It").replace(/ \(I(?:'|’|&#39;)ve Done It 6 Times\)/, "").replace(/\bin (?=\?|$)/, "").trim().replace(/^[a-z]/, (c) => c.toUpperCase());

// Card fees and offers go out of date fast. Card stories appear only after their facts are checked and the slug is added
// to site/cards-checked.json. Anywhere else, a sentence quoting a card's fee, offer or earning rate is left out.
const CHECKED = new Set(JSON.parse(await fs.readFile(path.join(ROOT, "site/cards-checked.json"), "utf8")));
const RETIRED = new Set(JSON.parse(await fs.readFile(path.join(ROOT, "vercel.json"), "utf8")).redirects.map((r) => r.source));
// One strong page per place or topic. Pages in site/kept/ are the checked version and always win over a file of the same name.
// A new story is held back if the Gazette already covers its place, or if it is one more guide to cheap flights. To publish it
// anyway, add its address to site/covered.json. Better: improve the page that is already there.
const COVERED = new Set(JSON.parse(await fs.readFile(path.join(ROOT, "site/covered.json"), "utf8")));
const KEPT = path.join(ROOT, "site/kept");
const words = (s) => new Set(s.toLowerCase().replace(/(?:19|20)\d\d/g, "").split(/[^a-z]+/).filter((w) => w.length > 2 && !/^(the|and|for|how|what|when|where|with|your|from|best|guide|guides|travel|trip|tips|tricks|budget|cheap|cheapest|day|days|hours|hour|weekend|itinerary|visit|time|stay|eat|month|book|booking|under|save|perfect|local|city|really|actually|work|works|costs?|prices?)$/.test(w)));
const FARES = /cheap(?:est)?[- ].*(?:flight|airfare|fares?)|(?:flight|airfare).*(?:cheap|tuesday|save|deal)|tuesday.*(?:book|fl(?:y|ight))/i;
const coveredBy = (url, title) => {
  if (COVERED.has(url)) return "";
  const text = `${url.split("/").pop().replace(/-/g, " ")} ${title}`.toLowerCase(), mine = words(text);
  if (FARES.test(text)) return "/guides/how-to-book-cheap-flights";
  const place = PLACES.find(([re]) => re.test(text));
  for (const u of COVERED) {
    const other = u.split("/").pop().replace(/-/g, " ");
    if (place && place[0].test(other)) return u;
    const theirs = words(other); if (mine.size && [...mine].filter((w) => theirs.has(w)).length / Math.min(mine.size, theirs.size || 1) >= 0.67) return u;
  }
  return "";
};
const CARD = /Sapphire|Amex|American Express|Capital One|Venture X|Platinum Card|\bChase\b|\bCiti\b|Barclay|SkyMiles (?:Gold|Reserve|Platinum)|United Explorer|Bilt/, FIGURE = /\$\s?\d|\d[\d,]*[- ](?:bonus )?(?:point|mile|Ultimate|Membership)|\b\d(?:\.\d)?x\b|\b\d+%/;
const noCardFigures = (h) => h.replace(/<(p|li)>([\s\S]*?)<\/\1>/g, (m, t, x) => { const keep = x.split(/(?<=[.!?])\s+/).filter((q) => !(CARD.test(q) && FIGURE.test(q))).join(" "); return keep.trim() ? `<${t}>${keep}</${t}>` : ""; });

// Nobody at the Gazette took these trips, so sentences that claim a personal one are left out.
const MINE = /\bI['’](?:ve|d|m|ll)\b|\bI (?=[a-z])|\b[Mm]y\b/;
const noTravelTales = (h) => h.replace(/<(p|li)>([\s\S]*?)<\/\1>/g, (m, t, x) => { const keep = x.split(/(?<=[.!?])\s+/).filter((q) => !MINE.test(q)).join(" "); return keep.trim() ? `<${t}>${keep}</${t}>` : ""; });

const PHOTOS = JSON.parse(await fs.readFile(path.join(ROOT, "site/photos.json"), "utf8"));
const PLACES = [[/amalfi|positano/, ["amalfi1"]], [/algarve/, ["algarve"]], [/lisbon/, ["lisbon", "lisbon2", "lisbon3", "lisbon4", "lisbon5", "lisbon6", "lisbon7"]], [/\bporto\b/, ["porto", "porto2", "porto3", "porto4"]], [/portugal/, ["algarve", "lisbon6", "porto2"]], [/boston/, ["boston1", "boston2"]], [/chicago/, ["chicago1", "chicago2"]], [/edinburgh/, ["edinburgh"]], [/krak/, ["krakow"]], [/nashville/, ["nashville"]], [/san juan|puerto rico/, ["san-juan"]], [/tallinn/, ["tallinn"]], [/vancouver/, ["vancouver"]], [/dublin|ireland/, ["dublin1", "dublin2", "dublin3"]], [/machu/, ["machu1", "machu2"]], [/budapest/, ["budapest1", "budapest2"]], [/phuket/, ["phuket"]], [/tulum/, ["tulum"]], [/santa fe/, ["santa-fe"]], [/portland, maine|portland maine/, ["portland-maine"]], [/oahu|waikiki/, ["oahu"]], [/hawaii/, ["hawaii", "oahu"]], [/las vegas/, ["vegas"]], [/heathrow|london/, ["london"]], [/kyoto/, ["kyoto"]], [/tokyo/, ["tokyo"]], [/japan/, ["kyoto", "tokyo"]], [/bangkok|thailand/, ["bangkok"]], [/\bbali\b/, ["bali"]], [/barcelona/, ["barcelona"]], [/\bparis\b/, ["paris"]], [/\brome\b/, ["rome"]], [/\bnyc\b|new york/, ["new-york"]], [/amsterdam/, ["amsterdam"]], [/iceland|reykjav/, ["iceland"]], [/mexico city/, ["mexico-city"]], [/miami/, ["miami"]], [/seoul/, ["seoul"]], [/singapore/, ["singapore"]], [/marrakech|morocco/, ["marrakech"]], [/greece|rhodes/, ["rhodes"]]];
const TOPICS = [[/train|rail/, ["train3", "train2", "train1"]], [/lounge/, ["lounge1", "lounge2"]], [/layover|carry-on|packing|airport/, ["airport1", "airport2", "airport3"]], [/flight|fly |airline|fare/, ["wing1", "plane1", "wing2", "airport3", "plane2"]], [/hotel|hostel/, ["lobby1", "lobby2", "lobby3"]], [/card|points|miles|fees/, ["lounge1", "wing2", "airport2", "lobby2", "lounge2", "airport1"]], [/beach|island/, ["beach1", "beach2", "beach3"]]];
const hash = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
function photoFor(slug, title) {
  const t = title.toLowerCase(), pool = (PLACES.find(([re]) => re.test(t)) || TOPICS.find(([re]) => re.test(t)) || [0, ["lake", "alps", "beach3", "train3", "airport2"]])[1];
  const key = pool[hash(slug) % pool.length], r = PHOTOS[key], name = r.file.split("/").pop();
  return { key, ...r, src: `https://upload.wikimedia.org/wikipedia/commons/thumb/${r.file.split("/").map(encodeURIComponent).join("/")}/1280px-${encodeURIComponent(name)}${/\.png$/i.test(name) ? "" : ""}`, page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name)}` };
}
const img = (p, big) => { const u = (w) => `/_vercel/image?url=${encodeURIComponent(p.src)}&amp;w=${w}&amp;q=75`; return `<img src="${u(960)}" srcset="${[420, 640, 960, 1280].map((w) => `${u(w)} ${w}w`).join(", ")}" sizes="${big ? "(max-width:1000px) 100vw, 900px" : "(max-width:640px) 100vw, 420px"}" width="1280" height="810" alt="${esc(p.caption)}"${big ? "" : ' loading="lazy"'}>`; };
const figure = (p, cap) => `<figure>${img(p, cap)}${cap ? `<figcaption>${esc(p.caption)}. File photo: <a href="${p.page}" rel="noopener">${esc(p.by)}, ${p.license}</a></figcaption>` : ""}</figure>`;

const clean = (h) => h.replace(/<(script|style|nav|header|footer|form|svg|aside)\b[\s\S]*?<\/\1>/g, "").replace(/ (class|style|id|data-[\w-]+)="[^"]*"/g, "").replace(/<p>\s*<\/p>/g, "").replace(/href="\/([a-z-]+)\/"/g, 'href="/$1"');
async function read() {
  const list = [], titles = new Map();
  for (const section of Object.keys(SECTIONS)) {
    const dir = path.join(ROOT, section), files = [];
    for (const e of await fs.readdir(dir, { withFileTypes: true })) {
      if (e.isDirectory()) files.push([e.name, path.join(dir, e.name, "index.html")]);
      else if (e.name.endsWith(".html") && e.name !== "index.html") files.push([e.name.slice(0, -5), path.join(dir, e.name)]);
    }
    const kept = (await fs.readdir(path.join(KEPT, section)).catch(() => [])).filter((f) => f.endsWith(".html")).map((f) => [f.slice(0, -5), path.join(KEPT, section, f)]);
    const seen = new Set();
    for (const [slug, file] of [...kept, ...files.sort((a, b) => b[1].endsWith("/index.html") - a[1].endsWith("/index.html"))]) {
      if (slug === "emerald-reserve" || seen.has(slug)) continue;
      seen.add(slug);
      if (RETIRED.has(`/${section}/${slug}`)) continue;
      if (section === "cards" && !CHECKED.has(slug)) { console.warn("Held back until its card facts are checked:", slug); continue; }
      const html = await fs.readFile(file, "utf8").catch(() => "");
      const main = first(html, /<main[^>]*>([\s\S]*?)<\/main>/) || "";
      const items = [...main.split("<aside")[0].matchAll(/<div class="item">\s*<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)<\/div>/g)];
      const text = (h) => (section === "cards" ? h : noTravelTales(noCardFigures(h)));
      let body = items.map((m) => [fix(strip(m[1])), text(fix(clean(m[2])))]).filter(([, h]) => strip(h)).map(([t, h]) => `<h2>${t}</h2>${h}`).join("\n");
      if (!body) body = clean(first(main, /<article[^>]*>([\s\S]*?)<\/article>/) || "");
      const title = fix(strip(first(main, /<h1[^>]*>([\s\S]*?)<\/h1>/) || ""));
      if (!title || strip(body).length < 200) { console.warn("Skipped, no readable article:", section, slug); continue; }
      const dup = section !== "cards" && coveredBy(`/${section}/${slug}`, title);
      if (dup) { console.warn("Held back, already covered by", dup + ":", slug); continue; }
      const eyebrow = strip(first(main, /class="eyebrow"[^>]*>([\s\S]*?)<\/p>/) || ""), my = eyebrow.match(/([A-Z][a-z]+)(?: \d{1,2},)? (20\d\d)/);
      const date = my && MONTHS.includes(my[1]) ? `${my[2]}-${String(MONTHS.indexOf(my[1]) + 1).padStart(2, "0")}` : "";
      const url = `/${section}/${slug}`, twin = titles.get(title.toLowerCase());
      if (!twin) titles.set(title.toLowerCase(), url);
      const own = (t) => strip(section === "cards" ? t : noTravelTales(noCardFigures(`<p>${t}</p>`)));
      const lede = own(fix(strip(first(main, /class="lede"[^>]*>([\s\S]*?)<\/p>/) || "")));
      list.push({ checked: file.startsWith(KEPT), url, section, slug, title, body, lede, date, twin, desc: own(fix(first(html, /<meta name="description" content="([^"]*)"/) || "")) || lede || title, mins: Math.max(1, Math.round(strip(body).split(" ").length / 220)), photo: photoFor(slug, title) });
    }
  }
  return list.sort((a, b) => b.date.localeCompare(a.date) || b.checked - a.checked || hash(a.slug) - hash(b.slug));
}
const nice = (d) => { const [y, m] = d.split("-").map(Number); return `${MONTHS[m - 1]} ${y}`; };
const line = (a) => `<p class="line">${a.date ? `<time datetime="${a.date}">${nice(a.date)}</time> · ` : ""}${a.mins} min read</p>`;
const kick = (a) => `<p class="kick"><a href="/${a.section}">${SECTIONS[a.section]}</a></p>`;
const card = (a, size = "", pic = false) => `<article class="story ${size}">${pic ? `<a href="${a.url}" tabindex="-1" aria-hidden="true">${figure(a.photo)}</a>` : ""}${kick(a)}<h3><a href="${a.url}">${esc(a.title)}</a></h3>${a.lede ? `<p class="deck">${esc(a.lede)}</p>` : ""}${line(a)}</article>`;
const spread = (l) => { const s = new Set(), a = [], b = []; for (const x of l) s.has(x.photo.key) ? b.push(x) : (s.add(x.photo.key), a.push(x)); return [...a, ...b]; }; // vary places and pictures

const nav = [["Destinations", "/destinations"], ["Guides", "/guides"], ["Cards and points", "/cards"], ["Calculators", "/tools"], ["How we work", "/methodology"]];
const signup = `<section class="signup" id="newsletter"><div class="wrap"><h2>The Gazette, by email.</h2><p>New guides and points news. Leave whenever you like.</p><form data-signup action="/api/subscribe" method="post"><label for="mail">Your email</label><div><input id="mail" name="email" type="email" required autocomplete="email"><button type="submit">Subscribe</button></div><p role="status"></p></form></div></section>`;
const page = ({ title, desc, url, body, type = "website", front, noindex, canon = url, image }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${canon}">
${noindex ? '<meta name="robots" content="noindex,follow">\n' : ""}<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${canon}">
<meta property="og:image" content="${image || photoFor("lisbon-home", "Lisbon").src}">
<meta name="twitter:card" content="summary_large_image">
${front ? '<meta name="google-site-verification" content="xSI_j7B_Gkm9LfISbugW3TpHShby_g5lq_jr6hs9q7k">\n' : ""}<link rel="icon" type="image/svg+xml" href="/assets/icon.svg">
<link rel="alternate" type="application/rss+xml" title="${NAME}" href="/feed.xml">
<link rel="stylesheet" href="/assets/news.css">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-ZJ4Y0PC1W0"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("consent","default",{ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied",analytics_storage:"denied"});gtag("consent","default",{analytics_storage:"granted",region:["US"]});gtag("js",new Date());gtag("config","G-ZJ4Y0PC1W0")</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top${front ? " front" : ""}"><div class="wrap util"><span class="day">${today}</span><a class="logo" href="/">${front ? `<h1>${NAME}</h1>` : NAME}</a><span class="acts"><a href="/search">Search</a><a class="sub" href="#newsletter">Subscribe</a></span></div><nav class="wrap secs" aria-label="Sections">${nav.map(([n, h]) => `<a href="${h}"${h === url ? ' aria-current="page"' : ""}>${n}</a>`).join("")}</nav></header>
<main id="main">
${body}
</main>
${signup}
<footer><div class="wrap"><span>© ${new Date().getUTCFullYear()} ${NAME}. A <a href="https://3787mccree.com">3787 McCree</a> company.</span><nav aria-label="Site"><a href="/about">About</a><a href="/methodology">How we work</a><a href="/affiliate-disclosure">Affiliate disclosure</a><a href="/feed.xml">RSS</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav></div></footer>
<script src="/assets/news.js" defer></script>
</body>
</html>
`;

// Every ad on the site comes from site/ads.json. Replace the house ads there, or return a network tag here.
const ADS = JSON.parse(await fs.readFile(path.join(ROOT, "site/ads.json"), "utf8"));
const hashAd = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
// slot 0 is the slim one at the top of a page, 1 is in the middle, 2 is at the end. One page never shows the same ad twice.
const ad = (seed, slot = 1) => { const x = ADS[(hashAd(seed) + slot) % ADS.length]; return `<aside class="ad${slot ? "" : " slim"}" aria-label="Advertisement"><span>Advertisement</span><a href="${x.url}" rel="sponsored noopener"><strong>${esc(x.head)}</strong><em>${esc(x.copy)}</em><b>${esc(x.cta)}</b></a><small>${esc(x.name)} and ${NAME} are both 3787 McCree companies.</small></aside>`; };
const topAd = (seed) => `<div class="wrap">${ad(seed, 0)}</div>`;
const withAd = (html, seed) => { let n = 0; const total = (html.match(/<\/p>/g) || []).length; return html.replace(/<\/p>/g, (m) => (++n === Math.min(2, total) ? m + ad(seed) : m)); };

const all = await read(), news = all.filter((a) => !a.twin);
await fs.rm(OUT, { recursive: true, force: true });
await fs.cp(path.join(ROOT, "site/assets"), path.join(OUT, "assets"), { recursive: true });
const write = async (rel, data) => { const f = path.join(OUT, rel); await fs.mkdir(path.dirname(f), { recursive: true }); await fs.writeFile(f, data); };

for (const a of all) {
  const more = spread(news.filter((n) => n.url !== a.url && n.section === a.section && n.photo.key !== a.photo.key)).slice(0, 4);
  await write(`${a.url.slice(1)}.html`, page({ title: `${a.title} | ${NAME}`, desc: a.desc, url: a.url, canon: a.twin || a.url, type: "article", image: a.photo.src,
    body: `${topAd(a.slug)}<article class="wrap read"><header>${kick(a)}<h1>${esc(a.title)}</h1>${a.lede ? `<p class="lede">${esc(a.lede)}</p>` : ""}<p class="by">By <strong>Mile Gazette staff</strong></p>${line(a)}</header>${figure(a.photo, true)}<div class="text">${withAd(a.body, a.slug)}<p class="note">Written with the help of AI. Prices, card fees and offers change, so confirm them with the company before you book or apply.${a.section === "cards" ? " This is general information, not financial advice." : ""}</p>${ad(a.slug, 2)}</div></article><section class="wrap strip"><h2>More in ${SECTIONS[a.section].toLowerCase()}</h2><div class="row">${more.map((m) => card(m)).join("")}</div></section>` }));
}
const top = spread(news), [lead, l2, l3, ...rest] = top;
await write("index.html", page({ title: `${NAME}: travel, points and what trips really cost`, desc: "Destination guides, booking help and plain talk about travel cards and points.", url: "/", front: true,
  body: `${topAd("home")}<div class="wrap front3"><div class="colA">${card(l2, "", true)}${rest.slice(0, 2).map((a) => card(a)).join("")}</div>
<article class="story main">${kick(lead)}<h2><a href="${lead.url}">${esc(lead.title)}</a></h2><p class="deck">${esc(lead.lede)}</p>${line(lead)}${figure(lead.photo, true)}<div class="under">${rest.slice(2, 4).map((a) => card(a)).join("")}</div></article>
<div class="colB">${card(l3, "", true)}<div class="box"><h2>More this month</h2><ol>${rest.slice(4, 10).map((a) => `<li><a href="${a.url}">${esc(a.title)}</a>${line(a)}</li>`).join("")}</ol></div></div></div>
<div class="wrap">${ad("home")}</div>
${Object.keys(SECTIONS).map((s) => { const used = new Set(top.slice(0, 13).map((a) => a.url)), l = spread(news.filter((a) => a.section === s && !used.has(a.url))); return `<section class="wrap strip desk"><h2><a href="/${s}">${SECTIONS[s]}</a></h2><div class="row">${card(l[0], "wide", true)}${l.slice(1, 4).map((a) => card(a)).join("")}</div></section>`; }).join("")}
<div class="wrap">${ad("home", 2)}</div>
<section class="wrap strip desk"><h2><a href="/tools">Calculators</a></h2><div class="row"><article class="story"><h3><a href="/tools#points-value">What are your points worth?</a></h3><p class="deck">Cents per point, after taxes and fees.</p></article><article class="story"><h3><a href="/tools#fees">What does the “free” flight cost?</a></h3><p class="deck">Add up the surcharges and compare with the cash fare.</p></article></div></section>` }));
for (const [s, name] of Object.entries(SECTIONS)) {
  const l = spread(news.filter((a) => a.section === s)), n = 24, seen = new Set();
  await write(`${s}.html`, page({ title: `${name} | ${NAME}`, desc: INTRO[s], url: `/${s}`, body: `${topAd(s)}<div class="wrap list"><h1>${name}</h1><p class="lede">${INTRO[s]}</p><div class="row grid">${l.slice(0, n).map((a) => card(a, "", !seen.has(a.photo.key) && Boolean(seen.add(a.photo.key)))).join("")}</div>${ad(s)}${l.length > n ? `<h2>All ${name.toLowerCase()}</h2><ul class="plain">${l.slice(n).map((a) => `<li><a href="${a.url}">${esc(a.title)}</a></li>`).join("")}</ul>` : ""}</div>` }));
}
await write("search.html", page({ title: `Search | ${NAME}`, desc: "Search Mile Gazette.", url: "/search", noindex: true, body: `<div class="wrap list"><h1>Search</h1><label for="q" class="big-label">What are you looking for?</label><input id="q" type="search" data-search autocomplete="off"><p id="count" role="status"></p><div class="row grid">${news.map((a) => card(a).replace('<article class="', `<article data-find="${esc(`${a.title} ${a.lede} ${SECTIONS[a.section]}`.toLowerCase())}" class="`)).join("")}</div></div>` }));

const old = async (f) => (await fs.readFile(path.join(ROOT, f, "index.html"), "utf8"));
const forms = [...(await old("tools")).matchAll(/<form id="([\w-]+)" ?[^>]*?(data-[\w-]+-calculator)[^>]*>([\s\S]*?)<\/form>/g)].map((m) => `<form id="${m[1]}" ${m[2]}>${m[3].replace(/ (class|style)="[^"]*"/g, "").replace(/<p>(Redemption|Surcharge) check<\/p>/g, "")}</form>`);
if (forms.length !== 2) throw new Error("Calculators missing from tools/index.html");
await write("tools.html", page({ title: `Points calculators | ${NAME}`, desc: "Work out what your points are worth and what an award flight really costs.", url: "/tools", body: `<div class="wrap list">${ad("tools", 0)}<h1>Calculators</h1><p class="lede">Nothing you type leaves your browser.</p><div class="calcs">${forms.join("")}</div>${ad("tools")}</div>` }));
for (const [f, t] of [["about", "About"], ["methodology", "How we work"], ["affiliate-disclosure", "Affiliate disclosure"], ["privacy", "Privacy"], ["terms", "Terms"]]) {
  const h = await old(f), main = first(h, /<main[^>]*>([\s\S]*?)<\/main>/) || "", lede = strip(first(main, /<p class="lede"[^>]*>([\s\S]*?)<\/p>/) || "");
  const extra = f === "about" ? "<h2>How stories are made</h2><p>Stories are written with the help of AI and published automatically. We do not check every price by hand, and photos are openly licensed file photos. Confirm costs and terms with the company before you spend money.</p>" : "";
  await write(`${f}.html`, page({ title: `${t} | ${NAME}`, desc: lede || t, url: `/${f}`, body: `<article class="wrap read legal"><header><h1>${t}</h1>${lede ? `<p class="lede">${esc(lede)}</p>` : ""}</header><div class="text">${clean(first(main, /<article[^>]*>([\s\S]*?)<\/article>/) || main.replace(/<h1[\s\S]*?<\/h1>/, ""))}${extra}</div></article>` }));
}
await write("404.html", page({ title: `Page not found | ${NAME}`, desc: "That page is not here.", url: "/404", noindex: true, body: `<div class="wrap list"><h1>That page is not here.</h1><p class="lede">It may have moved. Try <a href="/search">search</a>, or start with one of these.</p><div class="row grid">${top.slice(0, 3).map((a) => card(a, "", true)).join("")}</div></div>` }));
await write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["/", ...Object.keys(SECTIONS).map((s) => `/${s}`), "/tools", "/about", "/methodology", "/affiliate-disclosure", "/privacy", "/terms", ...news.map((a) => a.url)].map((u) => `<url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
await write("feed.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${NAME}</title><link>${SITE}/</link><description>Travel, points and what trips really cost.</description>\n${news.slice(0, 30).map((a) => `<item><title>${esc(a.title)}</title><link>${SITE}${a.url}</link><guid>${SITE}${a.url}</guid><description>${esc(a.lede)}</description></item>`).join("\n")}\n</channel></rss>\n`);
await write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Built ${all.length} stories (${all.length - news.length} duplicates point to the original). Lead: ${lead.title}`);
// Proves to IndexNow that this site is ours. See .github/workflows/indexnow.yml.
await write("a08e39d1e481029a206b7851fd745804.txt", "a08e39d1e481029a206b7851fd745804");
