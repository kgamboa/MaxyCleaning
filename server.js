import express from 'express';
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDb, insertLead, setNotifyStatus } from './lib/db.js';
import { notifyAll } from './lib/notify.js';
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
      if (r.error) console.error(`lead ${row.id} notify issues:`, r.error);
    } catch (e) {
      console.error(`lead ${row.id} notify crashed`, e);
    }
  });

  app.get('/', (_req, res) => res.sendFile(path.join(root, 'index.html'), { maxAge: '5m' }));
  for (const f of ['robots.txt', 'sitemap.xml', 'llms.txt']) {
    app.get('/' + f, (_req, res) => res.sendFile(path.join(root, f)));
  }
  // dedicated service pages: /airbnb-cleaning-naperville-il -> pages/airbnb-cleaning-naperville-il.html
  app.get('/:slug', (req, res, next) => {
    if (!/^[a-z0-9-]+$/.test(req.params.slug)) return next();
    const file = path.join(root, 'pages', req.params.slug + '.html');
    if (!fs.existsSync(file)) return next();
    res.sendFile(file);
  });
  app.use('/img', express.static(path.join(root, 'img'), { maxAge: '30d' }));
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await initDb();
  const port = process.env.PORT || 3000;
  createApp().listen(port, () => console.log(`Maxy Cleaning listening on :${port}`));
}
