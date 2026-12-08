// Generates the dedicated service pages in pages/*.html and refreshes sitemap.xml.
// Run after changing the copy below or the GA4 ID in index.html:  node scripts/build-pages.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://maxycleaningil.com';
const CITIES = ['Naperville', 'Warrenville', 'St. Charles', 'Geneva', 'Aurora'];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// GA4 ID is read from index.html so there is one place to edit it.
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ga = (indexHtml.match(/ga4:'(G-[A-Z0-9]{6,})'/) || [])[1];
const gaId = ga && ga !== 'G-XXXXXXXXXX' ? ga : '';

export const pages = [
  {
    slug: 'airbnb-cleaning-naperville-il',
    name: 'Airbnb cleaning',
    title: 'Airbnb Cleaning in Naperville, IL | Maxy Cleaning',
    desc: 'Airbnb and short-term rental cleaning in Naperville, IL 60563: guest-ready turnovers, recurring schedules and free estimates. Serving Naperville, Aurora, Geneva and nearby.',
    h1: 'Airbnb Cleaning in Naperville, IL',
    intro: [
      'Maxy Cleaning keeps Airbnb, VRBO and other short-term rentals in Naperville and the western suburbs guest-ready. We focus on a clean, well-presented space and a fast turnaround between stays, so your listing is ready for the next check-in.',
      'We are based in Naperville, IL 60563 and serve hosts and property owners in Naperville, Warrenville, St. Charles, Geneva and Aurora. Send us your check-out and check-in times and we will plan the visit around them.',
    ],
    listTitle: 'What a turnover can include',
    list: [
      'Kitchens and bathrooms cleaned and reset for the next guests',
      'Bedrooms and living areas dusted, vacuumed and mopped',
      'Guest-ready presentation of the whole space',
      'Laundry and folding as an add-on',
      'Recurring turnovers on a schedule that matches your bookings',
      'One-time cleanings between occasional bookings',
    ],
    faq: [
      ['Can you clean between guest check-out and check-in?', 'Yes. Tell us your check-out and check-in times when you request an estimate and we will plan the turnover around them.'],
      ['Do you offer recurring Airbnb cleaning?', 'Yes. Recurring turnovers are available, and you can also book a one-time cleaning.'],
      ['Can you do the laundry and fold linens?', 'Laundry and folding is available as an add-on. Mention it when you request your free estimate.'],
      ['Which areas do you serve?', 'Naperville, Warrenville, St. Charles, Geneva and Aurora, Illinois.'],
    ],
    es: ['Limpieza para Airbnb en Naperville, IL', 'Mantenemos tu renta a corto plazo lista para los huéspedes, con enfoque en limpieza, presentación y rapidez entre estancias. Atendemos Naperville, Warrenville, St. Charles, Geneva y Aurora. Se habla español: llama al (630) 478-5239 para un estimado gratis.'],
  },
  {
    slug: 'apartment-cleaning-naperville-il',
    name: 'Apartment cleaning',
    title: 'Apartment Cleaning in Naperville, IL | Maxy Cleaning',
    desc: 'Apartment cleaning in Naperville, IL 60563: one-time, weekly, bi-weekly or monthly, plus move-in and move-out cleaning. Free estimates. Se habla español.',
    h1: 'Apartment Cleaning in Naperville, IL',
    intro: [
      'Maxy Cleaning offers apartment cleaning in Naperville, IL and nearby towns, from a regular tidy-up to a deep clean or a move-in or move-out turnover. Choose a one-time visit, or weekly, every two weeks or monthly cleaning.',
      'Every apartment is different, so we start with a free estimate based on the size and condition of your place, how often you want us, and any extras such as the inside of the oven or refrigerator.',
    ],
    listTitle: 'What we clean in an apartment',
    list: [
      'Kitchen and bathrooms',
      'Bedrooms and living areas',
      'Floors vacuumed and mopped',
      'Dusting of surfaces and furniture',
      'Add-ons: inside oven, inside refrigerator, interior windows, inside cabinets',
      'Move-in and move-out cleaning so the unit is ready for the next occupant',
    ],
    faq: [
      ['How long does an apartment cleaning take?', 'A basic visit typically takes three to four hours, depending on the size and condition of the apartment.'],
      ['Do you clean apartments when I move out?', 'Yes. We offer move-in and move-out cleaning for apartments and other rentals.'],
      ['Can I set up recurring apartment cleaning?', 'Yes. Weekly, every two weeks (bi-weekly) or monthly plans are available.'],
      ['Which towns do you serve?', 'Naperville, Warrenville, St. Charles, Geneva and Aurora, Illinois.'],
    ],
    es: ['Limpieza de apartamentos en Naperville, IL', 'Ofrecemos limpieza de apartamentos en Naperville y alrededores: una sola vez, semanal, quincenal o mensual, y limpieza de mudanza (entrada y salida). Pide tu estimado gratis en español al (630) 478-5239.'],
  },
  {
    slug: 'post-construction-cleaning-naperville-il',
    name: 'Post-construction cleaning',
    title: 'Post-Construction Cleaning in Naperville, IL | Maxy Cleaning',
    desc: 'Post-construction and after-renovation cleaning in Naperville, IL: we remove dust, debris and residue so your space is ready to use. Homes and commercial. Free estimates.',
    h1: 'Post-Construction Cleaning in Naperville, IL',
    intro: [
      'Newly built or renovated spaces need special attention. Maxy Cleaning removes the dust, debris and residue left behind after building work so the space is ready to use, whether it is a home, an office or a retail space.',
      'We work in Naperville, IL and nearby towns including Warrenville, St. Charles, Geneva and Aurora. Tell us your size and timeline and we will prepare a free estimate.',
    ],
    listTitle: 'What post-construction cleaning covers',
    list: [
      'Dust removal from surfaces, floors and fixtures',
      'Cleanup of residue and light debris left after the work',
      'Kitchens and bathrooms cleaned in detail',
      'Floors vacuumed and mopped',
      'Interior windows as an add-on',
      'Homes, offices and commercial spaces',
    ],
    faq: [
      ['When should post-construction cleaning happen?', 'After the builders or contractors have finished, so dust and debris are not tracked back in. Contact us with your timeline and we will plan the visit.'],
      ['Do you clean both homes and commercial spaces?', 'Yes. We clean residential and commercial spaces after construction and renovation.'],
      ['How do I get an estimate?', 'Send the form on our website with the size of the space and your timeline, or call (630) 478-5239.'],
      ['Which areas do you serve?', 'Naperville, Warrenville, St. Charles, Geneva and Aurora, Illinois.'],
    ],
    es: ['Limpieza posconstrucción en Naperville, IL', 'Retiramos el polvo, los escombros y los residuos que deja la obra para que tu casa u oficina quede lista para usarse. Atendemos Naperville, Warrenville, St. Charles, Geneva y Aurora. Llama al (630) 478-5239 para un estimado gratis.'],
  },
];

const css = `
:root{--purple:#5a3e7d;--night:#1b1525;--lav-2:#bfbec6;--bg:#f3f4f6;--ink:#1d1a21;--mut:#55505e;--serif:"Playfair Display",Georgia,serif;--sans:"Oxygen",system-ui,sans-serif;--lab:"Poppins",system-ui,sans-serif}
*{box-sizing:border-box;margin:0}body{font:400 1rem/1.7 var(--sans);color:var(--ink);background:#fff}
a{color:var(--purple)}.wrap{max-width:900px;margin:0 auto;padding:0 20px}
header{background:#fff;border-bottom:1px solid #e6e6ea;position:sticky;top:0;z-index:5}.nav{display:flex;align-items:center;justify-content:space-between;height:76px;gap:16px}
.nav img{height:52px;width:auto}.btn{display:inline-block;background:var(--purple);color:#fff;font:700 .8rem var(--lab);letter-spacing:.12em;text-transform:uppercase;text-decoration:none;padding:14px 24px}
.btn:hover{background:#7b5ea7}.hero{background:var(--night);color:#fff;padding:64px 0}.hero p{color:#e6defa;margin-top:14px;max-width:680px}
.lab{font:700 .75rem var(--lab);letter-spacing:.2em;text-transform:uppercase;color:#bfa8e6}h1{font:400 clamp(2rem,5vw,3rem)/1.15 var(--serif);margin-top:10px}
h2{font:400 1.7rem var(--serif);margin-bottom:14px}section{padding:44px 0}section+section{border-top:1px solid #eee}
ul.chk{list-style:none;padding:0;display:grid;gap:10px}ul.chk li{padding-left:28px;position:relative}ul.chk li:before{content:"✓";position:absolute;left:0;color:var(--purple);font-weight:700}
details{border:2px solid #e6e6ea;padding:0 20px;margin-top:10px}details[open]{border-color:var(--purple)}summary{padding:16px 0;font:400 1.1rem var(--serif);cursor:pointer}details p{padding-bottom:16px;color:var(--mut)}
.cta{background:var(--bg);text-align:center}.cta p{color:var(--mut);margin-bottom:20px}.cities{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px}.cities span{border:2px solid var(--purple);color:var(--purple);padding:8px 18px;font-weight:700}
.rel a{display:inline-block;margin:6px 14px 0 0}footer{background:var(--night);color:#e0dbe8;padding:28px 0;font-size:.9rem;text-align:center}footer a{color:#e0dbe8}
`;

function render(p) {
  const url = `${SITE}/${p.slug}`;
  const others = pages.filter((x) => x.slug !== p.slug);
  const service = {
    '@context': 'https://schema.org', '@type': 'Service', name: `${p.name} in Naperville, IL`, serviceType: p.name, url,
    description: p.desc,
    provider: { '@type': 'LocalBusiness', name: 'Maxy Cleaning', url: SITE + '/', telephone: '+1-630-478-5239', address: { '@type': 'PostalAddress', addressLocality: 'Naperville', addressRegion: 'IL', postalCode: '60563', addressCountry: 'US' } },
    areaServed: CITIES.map((n) => ({ '@type': 'City', name: n })),
  };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Maxy Cleaning', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: p.h1, item: url } ] };
  const faq = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const ldTags = [service, crumbs, faq].map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n');
  const gaTag = gaId
    ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${gaId}"></script>\n<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${gaId}');document.addEventListener('click',function(e){var a=e.target.closest('a');if(!a)return;var h=a.getAttribute('href')||'';if(h.indexOf('tel:')===0)gtag('event','click_phone');else if(h.indexOf('mailto:')===0)gtag('event','click_email');});</script>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/png" href="/img/favicon.png">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/img/hero-1.jpg">
<meta name="twitter:card" content="summary_large_image">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Oxygen:wght@300;400;700&family=Poppins:wght@600;700&display=swap" rel="stylesheet">
<style>${css}</style>
${ldTags}
${gaTag}
</head>
<body>
<header><div class="wrap nav"><a href="/" aria-label="Maxy Cleaning, home"><img src="/img/logo.png" alt="Maxy Cleaning" width="140" height="52"></a><a class="btn" href="tel:+16304785239">(630) 478-5239</a></div></header>
<main>
<div class="hero"><div class="wrap"><span class="lab">Maxy Cleaning · Naperville, IL 60563</span><h1>${esc(p.h1)}</h1><p>${esc(p.intro[0])}</p></div></div>
<section><div class="wrap"><p>${esc(p.intro[1])}</p></div></section>
<section><div class="wrap"><h2>${esc(p.listTitle)}</h2><ul class="chk">${p.list.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div></section>
<section><div class="wrap"><h2>Questions about ${esc(p.name.toLowerCase())}</h2>${p.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></section>
<section><div class="wrap"><h2>Where we work</h2><p>Maxy Cleaning is a woman-led, licensed and insured cleaning company based in Naperville, IL 60563.</p><div class="cities">${CITIES.map((c) => `<span>${c}, IL</span>`).join('')}</div></div></section>
<section lang="es"><div class="wrap"><h2>${esc(p.es[0])}</h2><p>${esc(p.es[1])}</p></div></section>
<section class="cta"><div class="wrap"><h2>Get a free estimate</h2><p>Tell us about your space and we will prepare a free estimate. Pay by cash, check or Zelle.</p><a class="btn" href="/#contact">Request a free estimate</a></div></section>
<section class="rel"><div class="wrap"><h2>More cleaning services</h2><a href="/">All cleaning services in Naperville, IL</a>${others.map((o) => `<a href="/${o.slug}">${esc(o.h1)}</a>`).join('')}</div></section>
</main>
<footer><div class="wrap">© Maxy Cleaning · <a href="tel:+16304785239">(630) 478-5239</a> · <a href="mailto:marodriguez@maxycleaningil.com">marodriguez@maxycleaningil.com</a></div></footer>
</body>
</html>
`;
}

fs.mkdirSync(path.join(root, 'pages'), { recursive: true });
for (const p of pages) fs.writeFileSync(path.join(root, 'pages', p.slug + '.html'), render(p));

const urls = [`${SITE}/`, ...pages.map((p) => `${SITE}/${p.slug}`)];
fs.writeFileSync(
  path.join(root, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u, i) => `  <url>\n    <loc>${u}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>${i ? '0.8' : '1.0'}</priority>\n  </url>`).join('\n') +
    `\n</urlset>\n`
);
console.log('built', pages.map((p) => p.slug).join(', '), gaId ? `(GA ${gaId})` : '(no GA id)');
