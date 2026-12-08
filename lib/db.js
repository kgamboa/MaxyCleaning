import pg from 'pg';

let pool;

export function getPool() {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
    const ssl = /sslmode=disable|localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)
      ? false
      : { rejectUnauthorized: false };
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl, max: 5 });
  }
  return pool;
}

export async function initDb() {
  await getPool().query(`
    CREATE TABLE IF NOT EXISTS leads (
      id               BIGSERIAL PRIMARY KEY,
      created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
      name             TEXT NOT NULL,
      phone            TEXT NOT NULL,
      email            TEXT,
      city             TEXT NOT NULL,
      service          TEXT,
      frequency        TEXT,
      addons           TEXT[] NOT NULL DEFAULT '{}',
      details          TEXT,
      lang             TEXT,
      user_agent       TEXT,
      email_status     TEXT NOT NULL DEFAULT 'pending',
      whatsapp_status  TEXT NOT NULL DEFAULT 'pending',
      notify_error     TEXT
    )`);
  await getPool().query(`
    CREATE TABLE IF NOT EXISTS reviews (
      id          BIGSERIAL PRIMARY KEY,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      name        TEXT NOT NULL,
      service     TEXT,
      stars       SMALLINT NOT NULL CHECK (stars BETWEEN 1 AND 5),
      text        TEXT NOT NULL,
      lang        TEXT,
      status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','hidden')),
      reviewed_at TIMESTAMPTZ,
      user_agent  TEXT
    )`);
}

export async function insertLead(l) {
  const { rows } = await getPool().query(
    `INSERT INTO leads (name, phone, email, city, service, frequency, addons, details, lang, user_agent)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, created_at`,
    [l.name, l.phone, l.email, l.city, l.service, l.frequency, l.addons, l.details, l.lang, l.userAgent]
  );
  return rows[0];
}

export async function setNotifyStatus(id, { email, whatsapp, error }) {
  await getPool().query(
    `UPDATE leads SET email_status=$2, whatsapp_status=$3, notify_error=$4 WHERE id=$1`,
    [id, email, whatsapp, error || null]
  );
}

/* ---- client reviews (moderated: only 'approved' rows are public) ---- */

export async function insertReview(r) {
  const { rows } = await getPool().query(
    `INSERT INTO reviews (name, service, stars, text, lang, user_agent)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, created_at`,
    [r.name, r.service, r.stars, r.text, r.lang, r.userAgent]
  );
  return rows[0];
}

export async function countPendingReviews() {
  const { rows } = await getPool().query(`SELECT count(*)::int n FROM reviews WHERE status='pending'`);
  return rows[0].n;
}

export async function listPublicReviews(limit = 30) {
  const { rows } = await getPool().query(
    `SELECT id, name, service, stars, text, lang, created_at FROM reviews
     WHERE status='approved' ORDER BY coalesce(reviewed_at, created_at) DESC LIMIT $1`,
    [limit]
  );
  return rows;
}

export async function listAllReviews() {
  const { rows } = await getPool().query(
    `SELECT id, name, service, stars, text, lang, status, created_at, reviewed_at FROM reviews
     ORDER BY (status='pending') DESC, created_at DESC LIMIT 500`
  );
  return rows;
}

export async function setReviewStatus(id, status) {
  const { rowCount } = await getPool().query(
    `UPDATE reviews SET status=$2, reviewed_at=now() WHERE id=$1`,
    [id, status]
  );
  return rowCount > 0;
}

export async function deleteReview(id) {
  const { rowCount } = await getPool().query(`DELETE FROM reviews WHERE id=$1`, [id]);
  return rowCount > 0;
}
