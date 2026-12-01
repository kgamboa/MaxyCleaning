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
