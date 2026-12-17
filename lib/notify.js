const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function lines(l) {
  return [
    ['Nombre', l.name],
    ['Teléfono', l.phone],
    ['Correo', l.email || '—'],
    ['Ciudad', l.city],
    ['Servicio', l.service || '—'],
    ['Frecuencia', l.frequency || '—'],
    ['Complementos', l.addons.length ? l.addons.join(', ') : '—'],
    ['Detalles', l.details || '—'],
    ['Idioma', l.lang || '—'],
  ];
}

export async function sendEmail(l, id) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error(`lead ${id} email NOT sent: RESEND_API_KEY is not set`);
    return 'skipped';
  }
  if (!process.env.EMAIL_FROM) console.warn(`lead ${id} email: EMAIL_FROM not set, using Resend test sender (only delivers to the Resend account owner)`);
  const to = (process.env.NOTIFY_EMAIL_TO || 'marodriguez@maxycleaningil.com').split(',').map((s) => s.trim());
  const rows = lines(l);
  const res = await fetch(process.env.RESEND_API_URL || 'https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || 'Maxy Cleaning <onboarding@resend.dev>',
      to,
      ...(l.email && /^\S+@\S+\.\S+$/.test(l.email) ? { reply_to: l.email } : {}),
      subject: `Nueva solicitud #${id}: ${l.name} (${l.service || 'sin servicio'})`,
      text: rows.map(([k, v]) => `${k}: ${v}`).join('\n'),
      html: `<h2>Nueva solicitud desde la página</h2><table cellpadding="6">${rows
        .map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`)
        .join('')}</table>`,
    }),
  });
  if (!res.ok) throw new Error(`email ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return 'sent';
}

export async function sendWhatsApp(l, id) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;
  const to = process.env.WHATSAPP_TO;
  if (!sid || !token || !from || !to) return 'skipped';
  const body =
    `Nueva solicitud #${id} en la página\n` +
    `${l.name} · ${l.phone}\n` +
    `${l.city} · ${l.service || '—'} · ${l.frequency || '—'}` +
    (l.details ? `\n${l.details.slice(0, 300)}` : '');
  const base = process.env.TWILIO_API_BASE || 'https://api.twilio.com';
  const res = await fetch(`${base}/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ From: from, To: to, Body: body }),
  });
  if (!res.ok) throw new Error(`whatsapp ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return 'sent';
}

/** Runs both channels independently; one failing never blocks the other. */
export async function notifyAll(l, id) {
  const out = { email: 'failed', whatsapp: 'failed', error: [] };
  await Promise.all(
    [['email', sendEmail], ['whatsapp', sendWhatsApp]].map(async ([k, fn]) => {
      try {
        out[k] = await fn(l, id);
      } catch (e) {
        out.error.push(e.message);
      }
    })
  );
  out.error = out.error.join(' | ') || null;
  return out;
}

/** Tells the owner a new review is waiting for approval. Never throws. */
export async function notifyNewReview(r, id) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error(`review ${id} email NOT sent: RESEND_API_KEY is not set`);
    return 'skipped';
  }
  if (!process.env.EMAIL_FROM) console.warn(`review ${id} email: EMAIL_FROM not set, using Resend test sender (only delivers to the Resend account owner)`);
  try {
    const to = (process.env.NOTIFY_EMAIL_TO || 'marodriguez@maxycleaningil.com').split(',').map((s) => s.trim());
    const site = (process.env.SITE_URL || 'https://www.maxycleaningil.com').replace(/\/$/, '');
    const res = await fetch(process.env.RESEND_API_URL || 'https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'Maxy Cleaning <onboarding@resend.dev>',
        to,
        subject: `Nueva reseña pendiente #${id}: ${r.name} (${r.stars}★)`,
        text: `${r.name} · ${r.service || '—'} · ${r.stars}/5\n\n${r.text}\n\nAprobar o borrar: ${site}/admin`,
        html: `<h2>Nueva reseña pendiente de aprobación</h2><p><b>${esc(r.name)}</b> · ${esc(r.service || '—')} · ${r.stars}/5</p><blockquote>${esc(r.text)}</blockquote><p><a href="${esc(site)}/admin">Aprobar o borrar en el panel</a></p>`,
      }),
    });
    if (!res.ok) throw new Error(`email ${res.status}`);
    return 'sent';
  } catch (e) {
    console.error(`review ${id} notify failed:`, e.message);
    return 'failed';
  }
}
