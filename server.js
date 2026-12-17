import express from 'express';
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import {
  initDb, insertLead, setNotifyStatus,
  insertReview, countPendingReviews, listPublicReviews, listAllReviews, setReviewStatus, deleteReview,
} from './lib/db.js';
import { notifyAll, notifyNewReview } from './lib/notify.js';
import { payInfo } from './lib/pay.js';

const root = path.dirname(fileURLToPath(import.meta.url));

const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function validateLead(body = {}) {
  const l = {
    name: clean(body.name, 120),
    phone: clean(body.phone, 40),
    email: clean(body.email, 160),
    city: clean(body.city, 120),
    service: clean(body.service, 80),
    frequency: clean(body.frequency, 40),
    addons: Array.isArray(body.addons) ? body.addons.map((a) => clean(a, 60)).filter(Boolean).slice(0, 10) : [],
    details: clean(body.details, 2000),
    lang: body.lang === 'es' ? 'es' : 'en',
  };
  if (!l.name || !l.phone || !l.city) return { error: 'missing_fields' };
  if (l.phone.replace(/\D/g, '').length < 7) return { error: 'bad_phone' };
  if (l.email && !/^\S+@\S+\.\S+$/.test(l.email)) return { error: 'bad_email' };
  return { lead: l };
}

export const REVIEW_SERVICES = [
  'Home cleaning', 'Apartment cleaning', 'Deep cleaning', 'Office cleaning',
  'Move-in / move-out', 'Airbnb', 'Post-construction', 'Home organizing',
];

export function validateReview(body = {}) {
  const r = {
    name: clean(body.name, 60).replace(/\s+/g, ' '),
    service: REVIEW_SERVICES.includes(body.service) ? body.service : '',
    stars: Math.round(Number(body.stars)),
    text: clean(body.text, 1200).replace(/\n{3,}/g, '\n\n'),
    lang: body.lang === 'es' ? 'es' : 'en',
  };
  if (!r.name || !r.text) return { error: 'missing_fields' };
  if (!(r.stars >= 1 && r.stars <= 5)) return { error: 'bad_stars' };
  if (r.text.length < 10) return { error: 'too_short' };
  return { review: r };
}

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();

/** HTTP Basic auth against ADMIN_PASSWORD (any user name). Disabled if the variable is not set. */
function adminAuth() {
  const fails = new Map();
  return (req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    res.set('Cache-Control', 'no-store');
    const pass = process.env.ADMIN_PASSWORD;
    if (!pass) return res.status(503).type('text').send('Admin disabled: set ADMIN_PASSWORD in Railway.');
    const now = Date.now();
    const f = (fails.get(req.ip) || []).filter((t) => now - t < 900_000);
    if (f.length >= 10) return res.status(429).type('text').send('Demasiados intentos. Espera 15 minutos.');
    const [scheme, b64] = (req.get('authorization') || '').split(' ');
    const given = scheme === 'Basic' && b64 ? Buffer.from(b64, 'base64').toString().split(':').slice(1).join(':') : null;
    if (given !== null && crypto.timingSafeEqual(sha(given), sha(pass))) return next();
    if (given !== null) {
      f.push(now);
      fails.set(req.ip, f);
      if (fails.size > 5000) fails.clear();
    }
    res.set('WWW-Authenticate', 'Basic realm="Maxy Cleaning admin", charset="UTF-8"');
    res.status(401).type('text').send('Se requiere contraseña.');
  };
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // Railway sits behind a proxy
  app.use(compression());
  app.use(express.json({ limit: '20kb' }));

  // tiny in-memory rate limit: 5 requests / 10 min / IP
  const hits = new Map();
  const limited = (ip) => {
    const now = Date.now();
    const arr = (hits.get(ip) || []).filter((t) => now - t < 600_000);
    arr.push(now);
    hits.set(ip, arr);
    if (hits.size > 5000) hits.clear();
    return arr.length > 5;
  };

  app.get('/healthz', (_req, res) => res.json({ ok: true }));

  // Zelle details are loaded on demand (button in the Pay section), never in the HTML
  app.get('/api/pay', (_req, res) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' });
    res.json(payInfo());
  });

  app.post('/api/leads', async (req, res) => {
    if (req.body?.website) return res.json({ ok: true }); // honeypot: pretend success
    if (limited(req.ip)) return res.status(429).json({ ok: false, error: 'rate_limited' });
    const { lead, error } = validateLead(req.body);
    if (error) return res.status(400).json({ ok: false, error });
    lead.userAgent = clean(req.get('user-agent'), 300);
    let row;
    try {
      row = await insertLead(lead);
    } catch (e) {
      console.error('insertLead failed', e);
      return res.status(500).json({ ok: false, error: 'db' });
    }
    res.status(201).json({ ok: true, id: row.id });
    // notify after responding so a slow provider never delays the customer
    try {
      const r = await notifyAll(lead, row.id);
      await setNotifyStatus(row.id, r);
      if (r.email !== 'sent') console.error(`lead ${row.id} email notification not sent (status: ${r.email})${r.error ? `: ${r.error}` : ''}`);
      else if (r.error) console.error(`lead ${row.id} notify issues:`, r.error);
    } catch (e) {
      console.error(`lead ${row.id} notify crashed`, e);
    }
  });

  // ---- client reviews: public form stores as 'pending'; only approved ones are shown ----
  const reviewHits = new Map(); // 3 reviews / hour / IP
  const reviewLimited = (ip) => {
    const now = Date.now();
    const arr = (reviewHits.get(ip) || []).filter((t) => now - t < 3_600_000);
    arr.push(now);
    reviewHits.set(ip, arr);
    if (reviewHits.size > 5000) reviewHits.clear();
    return arr.length > 3;
  };

  app.get('/api/reviews', async (_req, res) => {
    try {
      const rows = await listPublicReviews();
      res.set('Cache-Control', 'public, max-age=60');
      res.json({ ok: true, reviews: rows.map(({ id, name, service, stars, text, lang, created_at }) => ({ id, name, service, stars, text, lang, date: created_at ? new Date(created_at).toISOString().slice(0, 7) : null })) });
    } catch (e) {
      console.error('listPublicReviews failed', e);
      res.status(500).json({ ok: false, error: 'db' });
    }
  });

  app.post('/api/reviews', async (req, res) => {
    if (req.body?.website) return res.status(201).json({ ok: true }); // honeypot
    if (Number(req.body?.t) > 0 && Number(req.body.t) < 3000) return res.status(201).json({ ok: true }); // filled too fast = bot
    if (reviewLimited(req.ip)) return res.status(429).json({ ok: false, error: 'rate_limited' });
    const { review, error } = validateReview(req.body);
    if (error) return res.status(400).json({ ok: false, error });
    review.userAgent = clean(req.get('user-agent'), 300);
    let row;
    try {
      if ((await countPendingReviews()) >= 300) return res.status(503).json({ ok: false, error: 'queue_full' });
      row = await insertReview(review);
    } catch (e) {
      console.error('insertReview failed', e);
      return res.status(500).json({ ok: false, error: 'db' });
    }
    res.status(201).json({ ok: true });
    // notify after responding; a mail failure never blocks the submission
    const notifyStatus = await notifyNewReview(review, row.id);
    if (notifyStatus !== 'sent') console.error(`review ${row.id} email notification not sent (status: ${notifyStatus})`);
  });

  // ---- admin panel (password in ADMIN_PASSWORD env var) ----
  const auth = adminAuth();
  app.get('/admin', auth, (_req, res) => res.sendFile(path.join(root, 'admin', 'index.html')));
  app.get('/api/admin/reviews', auth, async (_req, res) => {
    try {
      res.json({ ok: true, reviews: await listAllReviews() });
    } catch (e) {
      console.error('listAllReviews failed', e);
      res.status(500).json({ ok: false, error: 'db' });
    }
  });
  app.post('/api/admin/reviews/:id', auth, async (req, res) => {
    const id = Number(req.params.id);
    const status = req.body?.status;
    if (!Number.isSafeInteger(id) || !['pending', 'approved', 'hidden'].includes(status)) {
      return res.status(400).json({ ok: false, error: 'bad_request' });
    }
    if (req.get('x-requested-with') !== 'maxy-admin') return res.status(403).json({ ok: false, error: 'csrf' });
    const ok = await setReviewStatus(id, status).catch(() => null);
    res.status(ok ? 200 : ok === false ? 404 : 500).json({ ok: !!ok });
  });
  app.delete('/api/admin/reviews/:id', auth, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id)) return res.status(400).json({ ok: false, error: 'bad_request' });
    if (req.get('x-requested-with') !== 'maxy-admin') return res.status(403).json({ ok: false, error: 'csrf' });
    const ok = await deleteReview(id).catch(() => null);
    res.status(ok ? 200 : ok === false ? 404 : 500).json({ ok: !!ok });
  });


  // SEO redirects: legacy URLs Google still knows about -> their current homes (301).
  const REDIRECTS = {
    '/home-cleaning': '/home-cleaning-naperville-il',
    '/deep-cleaning': '/deep-cleaning-naperville-il',
    '/office-cleaning': '/office-cleaning-naperville-il',
  };
  app.use((req, res, next) => {
    const target = REDIRECTS[req.path] || REDIRECTS[req.path.replace(/\/$/, '')];
    if (target) return res.redirect(301, target);
    return next();
  });

  app.get('/', (_req, res) => res.sendFile(path.join(root, 'index.html'), { maxAge: '5m' }));
  for (const f of ['robots.txt', 'sitemap.xml', 'llms.txt', 'google1806e1fc32fb7971.html']) {
    app.get('/' + f, (_req, res) => res.sendFile(path.join(root, f)));
  }
  // dedicated service pages: /airbnb-cleaning-naperville-il -> pages/airbnb-cleaning-naperville-il.html
  app.get('/:slug', (req, res, next) => {
    if (!/^[a-z0-9_-]+$/.test(req.params.slug)) return next();
    const file = path.join(root, 'pages', req.params.slug + '.html');
    if (!fs.existsSync(file)) return next();
    res.sendFile(file);
  });
  app.use('/img', express.static(path.join(root, 'img'), { maxAge: '30d' }));
  // branded 404 for unknown routes (API keeps a JSON 404)
  app.use((req, res) => {
    if (req.path.startsWith('/api/')) return res.status(404).json({ ok: false, error: 'not_found' });
    return res.status(404).sendFile(path.join(root, '404.html'));
  });
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await initDb();
  const port = process.env.PORT || 3000;
  createApp().listen(port, () => console.log(`Maxy Cleaning listening on :${port}`));
}
