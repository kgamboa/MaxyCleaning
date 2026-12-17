import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

// No database needed: exercises lib/notify.js against a mock Resend endpoint.
function listen(handler) {
  return new Promise((resolve) => {
    const s = http.createServer(handler).listen(0, '127.0.0.1', () => resolve(s));
  });
}

test('notify: lead + review emails go to the official inbox', async () => {
  const calls = [];
  const mock = await listen((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      calls.push(JSON.parse(b));
      res.setHeader('Content-Type', 'application/json');
      res.end('{"id":"mock"}');
    });
  });
  const base = `http://127.0.0.1:${mock.address().port}`;
  process.env.RESEND_API_KEY = 'rk_test';
  process.env.RESEND_API_URL = `${base}/emails`;
  process.env.EMAIL_FROM = 'Maxy Cleaning <avisos@maxycleaningil.com>';
  delete process.env.NOTIFY_EMAIL_TO; // must fall back to the official email
  delete process.env.SITE_URL;

  const { sendEmail, notifyNewReview } = await import('../lib/notify.js');
  try {
    const lead = {
      name: 'Ana Lopez', phone: '(630) 555-0102', email: 'ana@example.com', city: 'Naperville',
      service: 'Deep cleaning', frequency: 'Weekly', addons: ['Inside oven'], details: 'Casa 3 recámaras', lang: 'es',
    };
    assert.equal(await sendEmail(lead, 7), 'sent');
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].to, ['marodriguez@maxycleaningil.com']);
    assert.match(calls[0].subject, /Nueva solicitud #7/);
    for (const part of ['Ana Lopez', '(630) 555-0102', 'Naperville', 'Deep cleaning', 'Casa 3 recámaras']) {
      assert.ok(calls[0].text.includes(part), `lead email missing ${part}`);
    }
    assert.equal(calls[0].reply_to, 'ana@example.com');

    const review = { name: 'Harry', service: 'Deep cleaning', stars: 5, text: 'The best cleaning in my house ever', lang: 'en' };
    assert.equal(await notifyNewReview(review, 3), 'sent');
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1].to, ['marodriguez@maxycleaningil.com']);
    assert.match(calls[1].subject, /Nueva reseña pendiente #3: Harry \(5★\)/);
    assert.ok(calls[1].text.includes('The best cleaning in my house ever'));
    assert.ok(calls[1].text.includes('https://www.maxycleaningil.com/admin'), 'admin link uses the www site');

    // without an API key nothing is sent, but the result is explicit (and logged)
    delete process.env.RESEND_API_KEY;
    assert.equal(await notifyNewReview(review, 4), 'skipped');
    assert.equal(await sendEmail(lead, 8), 'skipped');
    assert.equal(calls.length, 2, 'no email attempted without RESEND_API_KEY');
  } finally {
    mock.close();
  }
});
