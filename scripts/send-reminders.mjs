// Sends the hourly email reminders. Run by .github/workflows/reminders.yml, not by Netlify.
//
// Env: FIREBASE_SERVICE_ACCOUNT (JSON), BREVO_API_KEY, SENDER_EMAIL (a sender verified in
// Brevo), APP_URL. Email goes out through Brevo's HTTPS API, so there is nothing to install.
import admin from 'firebase-admin';

const { FIREBASE_SERVICE_ACCOUNT, BREVO_API_KEY, SENDER_EMAIL, APP_URL } = process.env;
if (!FIREBASE_SERVICE_ACCOUNT || !BREVO_API_KEY || !SENDER_EMAIL || !APP_URL) {
  console.error('Missing FIREBASE_SERVICE_ACCOUNT, BREVO_API_KEY, SENDER_EMAIL or APP_URL.');
  process.exit(1);
}

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();

const TEXT = {
  en: (n) => ['Time to practise', n === 1 ? 'Review 1 card in Emendo.' : `Review ${n} cards in Emendo.`, 'Open Emendo'],
  nb: (n) => ['På tide å øve', n === 1 ? 'Repeter 1 kort i Emendo.' : `Repeter ${n} kort i Emendo.`, 'Åpne Emendo'],
  de: (n) => ['Zeit zum Üben', n === 1 ? 'Wiederhole 1 Karte in Emendo.' : `Wiederhole ${n} Karten in Emendo.`, 'Emendo öffnen'],
  es: (n) => ['Hora de practicar', n === 1 ? 'Repasa 1 tarjeta en Emendo.' : `Repasa ${n} tarjetas en Emendo.`, 'Abrir Emendo'],
};

/** The weekday (0 = Monday) and hour right now in a timezone. */
function localNow(tz, now) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, weekday: 'short', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday'));
  return { day, hour: Number(get('hour')) };
}

async function sendMail(to, title, body, cta, url) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Emendo', email: SENDER_EMAIL },
      to: [{ email: to }],
      subject: title,
      textContent: `${body}\n\n${url}`,
      htmlContent:
        `<p style="font:16px system-ui,sans-serif;color:#2b2823">${body}</p>` +
        `<p><a href="${url}" style="display:inline-block;padding:12px 28px;border-radius:999px;` +
        `background:#697c50;color:#fff;font:600 15px system-ui,sans-serif;text-decoration:none">${cta}</a></p>`,
    }),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

const now = new Date();
// Every user's settings doc is users/{uid}/meta/prefs.
const metas = await db.collectionGroup('meta').get();
let sent = 0;

for (const snap of metas.docs) {
  if (snap.id !== 'prefs') continue;
  const prefs = snap.data();
  const r = prefs.reminder;
  if (!r?.enabled || !Array.isArray(r.days)) continue;

  let local;
  try {
    local = localNow(r.tz || 'UTC', now);
  } catch {
    continue; // unknown timezone
  }
  if (!r.days.includes(local.day) || local.hour !== parseInt(r.time, 10)) continue;

  const uidRef = snap.ref.parent.parent; // users/{uid}
  const n = [1, 3, 5].includes(r.cards) ? r.cards : 3;

  // Only nudge when something is actually due.
  const due = await uidRef
    .collection('mistakes')
    .where('dueDate', '<=', now.getTime())
    .limit(n)
    .get();
  if (due.empty) continue;

  try {
    const { email } = await admin.auth().getUser(uidRef.id);
    if (!email) continue;
    const [title, body, cta] = (TEXT[prefs.uiLang] ?? TEXT.en)(due.size);
    await sendMail(email, title, body, cta, `${APP_URL.replace(/\/$/, '')}/review?n=${n}`);
    sent++;
  } catch (e) {
    console.error('email failed for', uidRef.id, e.message ?? e);
  }
}
console.log(`Done: ${sent} email(s) sent.`);
