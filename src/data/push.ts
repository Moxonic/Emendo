import { doc, setDoc, deleteField } from 'firebase/firestore';
import { db } from '../firebase';

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

export const pushSupported =
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window &&
  Boolean(VAPID_PUBLIC_KEY);

/** iPhones only allow web push once Emendo is added to the Home Screen. */
export function needsHomeScreenInstall(): boolean {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

function key(endpoint: string): string {
  // Firestore field names can't contain "/" or "."; a short hash of the endpoint is enough.
  let h = 5381;
  for (let i = 0; i < endpoint.length; i++) h = ((h << 5) + h + endpoint.charCodeAt(i)) | 0;
  return 'd' + (h >>> 0).toString(36);
}

function pushDoc(uid: string) {
  return doc(db, 'users', uid, 'meta', 'push');
}

function urlBase64ToUint8Array(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Ask permission, subscribe this device and store it. Returns false if refused. */
export async function enablePush(uid: string): Promise<boolean> {
  if (!pushSupported) return false;
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return false;
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY!),
    }));
  const json = sub.toJSON();
  await setDoc(
    pushDoc(uid),
    { subs: { [key(sub.endpoint)]: { endpoint: json.endpoint, keys: json.keys, at: Date.now() } } },
    { merge: true },
  );
  return true;
}

/** Is this device currently subscribed (and allowed)? */
export async function isPushOn(): Promise<boolean> {
  if (!pushSupported || Notification.permission !== 'granted') return false;
  const reg = await navigator.serviceWorker.getRegistration('/sw.js');
  return Boolean(reg && (await reg.pushManager.getSubscription()));
}

export async function disablePush(uid: string): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration('/sw.js');
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await setDoc(pushDoc(uid), { subs: { [key(sub.endpoint)]: deleteField() } }, { merge: true });
  await sub.unsubscribe();
}
