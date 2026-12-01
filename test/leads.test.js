import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

// Needs a Postgres: DATABASE_URL=postgres://... npm test
const skip = !process.env.DATABASE_URL && 'DATABASE_URL not set';

function listen(handler) {
  return new Promise((resolve) => {
    const s = http.createServer(handler).listen(0, '127.0.0.1', () => resolve(s));
  });
}

test('POST /api/leads stores the lead and notifies by email + WhatsApp', { skip }, async () => {
  const calls = [];
  const mock = await listen((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      calls.push({ url: req.url, auth: req.headers.authorization, body: b });
      res.setHeader('Content-Type', 'application/json');
      res.end('{"ok":true}');
    });
  });
  const base = `http://127.0.0.1:${mock.address().port}`;
  Object.assign(process.env, {
    RESEND_API_KEY: 'rk_test',
    RESEND_API_URL: `${base}/emails`,
    NOTIFY_EMAIL_TO: 'owner@example.com',
    TWILIO_ACCOUNT_SID: 'AC123',
    TWILIO_AUTH_TOKEN: 'tok',
    TWILIO_WHATSAPP_FROM: 'whatsapp:+14155238886',
    WHATSAPP_TO: 'whatsapp:+16305550100',
    TWILIO_API_BASE: base,
  });

  const { createApp } = await import('../server.js');
  const { initDb, getPool } = await import('../lib/db.js').then(async (m) => ({ ...m }));
  await initDb();
  const app = createApp();
  const srv = await listen(app);
  const url = `http://127.0.0.1:${srv.address().port}/api/leads`;
  const post = (body) =>
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  try {
    // invalid
    assert.equal((await post({ name: 'x' })).status, 400);
    // honeypot: looks successful, stores nothing
    const before = (await getPool().query('SELECT count(*)::int n FROM leads')).rows[0].n;
    assert.equal((await post({ name: 'Bot', phone: '6305550101', city: 'Aurora', website: 'spam.com' })).status, 200);
    assert.equal((await getPool().query('SELECT count(*)::int n FROM leads')).rows[0].n, before);

    // valid (with HTML that must be escaped in the email)
    const r = await post({
      name: 'Ana <b>Lopez</b>', phone: '(630) 555-0102', email: 'ana@example.com', city: 'Naperville',
      service: 'Deep cleaning', frequency: 'Weekly', addons: ['Inside oven'], details: 'Casa 3 recámaras', lang: 'es',
    });
    assert.equal(r.status, 201);
    const { id } = await r.json();

    // notifications run after the response; wait for status update
    let row;
    for (let i = 0; i < 40; i++) {
      row = (await getPool().query('SELECT * FROM leads WHERE id=$1', [id])).rows[0];
      if (row.email_status !== 'pending' && row.whatsapp_status !== 'pending') break;
      await new Promise((r2) => setTimeout(r2, 50));
    }
    assert.equal(row.name, 'Ana <b>Lopez</b>');
    assert.equal(row.city, 'Naperville');
    assert.deepEqual(row.addons, ['Inside oven']);
    assert.equal(row.email_status, 'sent');
    assert.equal(row.whatsapp_status, 'sent');

    const mail = calls.find((c) => c.url === '/emails');
    assert.equal(mail.auth, 'Bearer rk_test');
    const mj = JSON.parse(mail.body);
    assert.deepEqual(mj.to, ['owner@example.com']);
    assert.equal(mj.reply_to, 'ana@example.com');
    assert.ok(!mj.html.includes('<b>Lopez</b>'), 'html must be escaped');
    assert.ok(mj.html.includes('&lt;b&gt;Lopez'));

    const wa = calls.find((c) => c.url.includes('/Messages.json'));
    assert.ok(wa.url.includes('/Accounts/AC123/'));
    const p = new URLSearchParams(wa.body);
    assert.equal(p.get('To'), 'whatsapp:+16305550100');
    assert.match(p.get('Body'), /Ana/);
    assert.match(p.get('Body'), /555-0102/);
  } finally {
    srv.close();
    mock.close();
    await getPool().end();
  }
});
