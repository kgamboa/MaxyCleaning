# Maxy Cleaning

Sitio web (`index.html`) + una API pequeña (`server.js`) que guarda cada solicitud del formulario en Postgres y avisa por correo y WhatsApp.

## Cómo funciona
1. El formulario envía `POST /api/leads`.
2. La solicitud se guarda en la tabla `leads` (se crea sola al arrancar).
3. Después de responder al cliente, se mandan los avisos: correo (Resend) y WhatsApp (Twilio). Si uno falla, el otro sigue y el resultado queda en `email_status` / `whatsapp_status` / `notify_error`.
4. Si la API no responde, el formulario abre el correo (`mailto:`) como antes, para no perder la solicitud.

## Publicar en Railway
1. En Railway: **New project → Deploy from GitHub repo** (`kgamboa/MaxyCleaning`).
2. **Add → Database → PostgreSQL**. Railway crea `DATABASE_URL`; en el servicio web agrégala como *Reference variable*.
3. En el servicio web, pestaña **Variables**, agrega las de `.env.example`:
   - Correo: `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFY_EMAIL_TO`. En Resend hay que verificar el dominio de `EMAIL_FROM`.
   - WhatsApp: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `WHATSAPP_TO`.
4. Sin las variables de un canal, ese aviso se omite (`skipped`) y la solicitud igual se guarda.

Nota WhatsApp: con el sandbox de Twilio el número que recibe debe unirse primero al sandbox. Para producción hay que registrar un número de WhatsApp Business en Twilio. Los avisos a ti mismo fuera de la ventana de 24 h pueden requerir una plantilla aprobada.

## Ver las solicitudes
`SELECT id, created_at, name, phone, city, service, frequency FROM leads ORDER BY id DESC;` (pestaña *Data* de Postgres en Railway).

## Desarrollo y pruebas
```
npm install
DATABASE_URL=postgres://... npm test     # prueba con servidores falsos de correo y WhatsApp
DATABASE_URL=postgres://... npm start    # http://localhost:3000
```

## Google Search Console
1. Entra a https://search.google.com/search-console con la cuenta de Google del negocio y elige **Agregar propiedad**.
2. Tipo **Prefijo de URL**: `https://maxycleaningil.com/` (es el que verifica con una etiqueta en la página).
3. Método **Etiqueta HTML**: copia el valor de `content="..."` y reemplaza `REEMPLAZAR_CON_TOKEN_DE_GOOGLE` en la etiqueta `google-site-verification` de `index.html` (o pásaselo a Claude). Publica el cambio y pulsa **Verificar**.
   - Alternativa sin tocar el código: tipo **Dominio** y verificar con un registro DNS TXT en el proveedor del dominio.
4. En **Sitemaps** envía `sitemap.xml`. Ya existe y `robots.txt` lo declara.
5. En **Inspección de URL** pega `https://maxycleaningil.com/` y pulsa **Solicitar indexación**.
6. Después, conecta Search Console en el panel de SEO ("Conectar Google Search Console").

`/robots.txt`, `/sitemap.xml` y `/llms.txt` los sirve `server.js` (probado localmente); en Railway funcionan igual porque corre el mismo servidor. Las palabras clave están en `docs/seo-keywords.md`.
