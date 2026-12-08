import test from 'node:test';
import assert from 'node:assert/strict';

// Needs a Postgres: DATABASE_URL=postgres://... npm test
const skip = !process.env.DATABASE_URL && 'DATABASE_URL not set';

test('reviews: public submit is pending, admin approves/hides/deletes', { skip }, async () => {
  process.env.ADMIN_PASSWORD = 's3cret:pass';
  delete process.env.RESEND_API_KEY;
  const { createApp, validateReview } = await import('../server.js');
  const { initDb, getPool } = await import('../lib/db.js');
  await initDb();
  await getPool().query('DELETE FROM reviews');
  const srv = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const json = { 'Content-Type': 'application/json' };
  const adm = { ...json, 'X-Requested-With': 'maxy-admin', Authorization: 'Basic ' + Buffer.from('admin:s3cret:pass').toString('base64') };
  const post = (body) => fetch(`${base}/api/reviews`, { method: 'POST', headers: json, body: JSON.stringify(body) });
  const pub = async () => (await (await fetch(`${base}/api/reviews`)).json()).reviews;

  try {
    assert.equal(validateReview({ name: 'A', text: 'short', stars: 5 }).error, 'too_short');
    assert.equal(validateReview({ name: 'A', text: 'long enough text', stars: 9 }).error, 'bad_stars');
    assert.equal((await post({ name: 'x' })).status, 400);
    // honeypot + too-fast submissions look fine but store nothing
    assert.equal((await post({ name: 'Bot', text: 'buy cheap stuff now', stars: 5, website: 'x' })).status, 201);
    assert.equal((await post({ name: 'Bot', text: 'buy cheap stuff now', stars: 5, t: 500 })).status, 201);
    assert.equal((await getPool().query('SELECT count(*)::int n FROM reviews')).rows[0].n, 0);

    const r = await post({ name: 'Ana <img src=x onerror=alert(1)>', service: 'Deep cleaning', stars: 5, text: 'Excelente servicio <script>x</script>', lang: 'es', t: 9000 });
    assert.equal(r.status, 201);
    assert.deepEqual(await pub(), [], 'pending reviews are not public');

    // admin requires the password
    assert.equal((await fetch(`${base}/admin`)).status, 401);
    assert.equal((await fetch(`${base}/api/admin/reviews`, { headers: { Authorization: 'Basic ' + Buffer.from('a:wrong').toString('base64') } })).status, 401);
    const page = await fetch(`${base}/admin`, { headers: adm });
    assert.equal(page.status, 200);
    assert.equal(page.headers.get('x-robots-tag'), 'noindex, nofollow');

    const all = (await (await fetch(`${base}/api/admin/reviews`, { headers: adm })).json()).reviews;
    assert.equal(all.length, 1);
    assert.equal(all[0].status, 'pending');
    const id = all[0].id;

    // CSRF header required for changes
    assert.equal((await fetch(`${base}/api/admin/reviews/${id}`, { method: 'POST', headers: { ...adm, 'X-Requested-With': '' }, body: '{"status":"approved"}' })).status, 403);
    assert.equal((await fetch(`${base}/api/admin/reviews/${id}`, { method: 'POST', headers: adm, body: '{"status":"approved"}' })).status, 200);
    const shown = await pub();
    assert.equal(shown.length, 1);
    assert.equal(shown[0].name, 'Ana <img src=x onerror=alert(1)>', 'stored raw; the page renders with textContent');
    assert.equal(shown[0].service, 'Deep cleaning');

    assert.equal((await fetch(`${base}/api/admin/reviews/${id}`, { method: 'POST', headers: adm, body: '{"status":"hidden"}' })).status, 200);
    assert.deepEqual(await pub(), []);
    assert.equal((await fetch(`${base}/api/admin/reviews/${id}`, { method: 'DELETE', headers: adm })).status, 200);
    assert.equal((await fetch(`${base}/api/admin/reviews/${id}`, { method: 'DELETE', headers: adm })).status, 404);

    // rate limit: 3 per hour per IP (1 used above)
    await post({ name: 'B', text: 'muy buen servicio', stars: 4, t: 9000 });
    await post({ name: 'C', text: 'muy buen servicio', stars: 4, t: 9000 });
    assert.equal((await post({ name: 'D', text: 'muy buen servicio', stars: 4, t: 9000 })).status, 429);
  } finally {
    srv.close();
    await getPool().end();
  }
});
