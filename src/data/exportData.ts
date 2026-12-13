import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase';

/** Download every writing and flashcard of the signed-in user as one JSON file. */
export async function exportUserData(uid: string): Promise<void> {
  const [writings, mistakes] = await Promise.all(
    ['writings', 'mistakes'].map(async (name) => {
      const snap = await getDocs(collection(db, 'users', uid, name));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }),
  );
  const blob = new Blob(
    [JSON.stringify({ exportedAt: new Date().toISOString(), writings, mistakes }, null, 2)],
    { type: 'application/json' },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'emendo-export.json';
  a.click();
  URL.revokeObjectURL(url);
}
