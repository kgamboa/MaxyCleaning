// Zelle payment details. They are NOT in index.html: the page asks GET /api/pay
// only when a customer taps "Show Zelle payment details", so bots that read the
// page source do not see them. Railway variables override these defaults.
export function payInfo(env = process.env) {
  return {
    zelle: {
      id: env.ZELLE_ID || '(630) 386-2254', // email or phone enrolled in Zelle
      name: env.ZELLE_NAME || 'Ma. de Jesus Rodriguez', // name the customer sees in their bank app
      qr: env.ZELLE_QR || '', // e.g. img/zelle-qr.png once the QR image exists
    },
  };
}
