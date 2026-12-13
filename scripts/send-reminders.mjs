// Sends the hourly push reminders. Run by .github/workflows/reminders.yml, not by Netlify.
//
// Env: FIREBASE_SERVICE_ACCOUNT (JSON), VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, APP_URL.
import admin from 'firebase-admin';
import webpush from 'web-push';

const { FIREBASE_SERVICE_ACCOUNT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, APP_URL } = process.env;
if (!FIREBASE_SERVICE_ACCOUNT || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !APP_URL) {
  console.error('Missing FIREBASE_SERVICE_ACCOUNT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY or APP_URL.');
  process.exit(1);
}

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
webpush.setVapidDetails(new URL(APP_URL).origin, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const TEXT = {
  en: (n) => ['Time to practise', n === 1 ? 'Review 1 card in Emendo.' : `Review ${n} cards in Emendo.`],
  nb: (n) => ['På tide å øve', n === 1 ? 'Repeter 1 kort i Emendo.' : `Repeter ${n} kort i Emendo.`],
  de: (n) => ['Zeit zum Üben', n === 1 ? 'Wiederhole 1 Karte in Emendo.' : `Wiederhole ${n} Karten in Emendo.`],
  es: (n) => ['Hora de practicar', n === 1 ? 'Repasa 1 tarjeta en Emendo.' : `Repasa ${n} tarjetas en Emendo.`],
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

  const pushSnap = await uidRef.collection('meta').doc('push').get();
  const subs = pushSnap.data()?.subs ?? {};
  const [title, body] = (TEXT[prefs.uiLang] ?? TEXT.en)(due.size);
  const payload = JSON.stringify({ title, body, url: `/review?n=${n}` });

  for (const [key, sub] of Object.entries(subs)) {
    try {
      await webpush.sendNotification(sub, payload);
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        // The phone unsubscribed or the token expired; forget it.
        await pushSnap.ref.update({ [`subs.${key}`]: admin.firestore.FieldValue.delete() });
      } else {
        console.error('push failed', e.statusCode ?? e.message);
      }
    }
  }
}
console.log(`Done: ${sent} push message(s) sent.`);
