import {
  collection,
  doc,
  addDoc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  where,
  getDoc,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { Writing } from '../types';
import { translate, FALLBACK_LANG } from '../i18n/messages';

function writingsCol(uid: string) {
  return collection(db, 'users', uid, 'writings');
}
function writingRef(uid: string, id: string) {
  return doc(db, 'users', uid, 'writings', id);
}
function mistakesCol(uid: string) {
  return collection(db, 'users', uid, 'mistakes');
}

export interface NewWritingInput {
  title: string;
  topic?: string;
  targetLang: string;
  motherLang: string;
  promptId?: string;
  promptText?: string;
  attemptOf?: string;
}

export async function createWriting(uid: string, input: NewWritingInput): Promise<string> {
  const now = Date.now();
  const ref = await addDoc(writingsCol(uid), {
    title: input.title.trim() || 'Untitled',
    topic: input.topic?.trim() || input.title.trim() || 'Untitled',
    targetLang: input.targetLang,
    motherLang: input.motherLang,
    promptId: input.promptId ?? null,
    promptText: input.promptText ?? null,
    attemptOf: input.attemptOf ?? null,
    draft: '',
    text: '',
    status: 'draft',
    mistakeCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

function toWriting(id: string, data: Record<string, unknown>): Writing {
  return {
    id,
    title: (data.title as string) ?? '',
    topic: (data.topic as string) ?? undefined,
    targetLang: (data.targetLang as string) ?? 'nb',
    motherLang: (data.motherLang as string) ?? 'en',
    promptId: (data.promptId as string) ?? undefined,
    promptText: (data.promptText as string) ?? undefined,
    attemptOf: (data.attemptOf as string) ?? undefined,
    draft: (data.draft as string) ?? '',
    text: (data.text as string) ?? '',
    status: (data.status as Writing['status']) ?? 'draft',
    errorMessage: (data.errorMessage as string) ?? undefined,
    mistakeCount: (data.mistakeCount as number) ?? 0,
    createdAt: (data.createdAt as number) ?? 0,
    updatedAt: (data.updatedAt as number) ?? 0,
    submittedAt: (data.submittedAt as number) ?? undefined,
    grade: (data.grade as Writing['grade']) ?? undefined,
  };
}

export function subscribeWritings(
  uid: string,
  onChange: (list: Writing[]) => void,
  onError?: (e: Error) => void,
): () => void {
  const q = query(writingsCol(uid), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => toWriting(d.id, d.data()))),
    (err) => {
      console.error('[emendo] writings subscription failed:', err);
      onError?.(err);
    },
  );
}

export function subscribeWriting(
  uid: string,
  id: string,
  onChange: (w: Writing | null) => void,
  onError?: (e: Error) => void,
): () => void {
  return onSnapshot(
    writingRef(uid, id),
    (snap) => onChange(snap.exists() ? toWriting(snap.id, snap.data()) : null),
    (err) => {
      console.error('[emendo] writing subscription failed:', err);
      onError?.(err);
    },
  );
}

export async function getWriting(uid: string, id: string): Promise<Writing | null> {
  const snap = await getDoc(writingRef(uid, id));
  return snap.exists() ? toWriting(snap.id, snap.data()) : null;
}

/** The first non-empty line of a text is its heading, and becomes the title. */
export function titleFromText(text: string): string {
  const line = text.split('\n').find((l) => l.trim()) ?? '';
  return line.trim().slice(0, 80);
}

export async function saveDraft(uid: string, id: string, draft: string): Promise<void> {
  const title = titleFromText(draft);
  await updateDoc(writingRef(uid, id), {
    draft,
    ...(title ? { title } : {}),
    updatedAt: Date.now(),
  });
}

/**
 * Mark the writing as submitted and kick off the grading background function.
 * The function writes the grade + mistakes and flips status to 'graded' / 'error'.
 */
export async function submitForGrading(
  uid: string,
  id: string,
  text: string,
  idToken: string,
): Promise<void> {
  const now = Date.now();
  const title = titleFromText(text);
  await updateDoc(writingRef(uid, id), {
    text,
    draft: text,
    ...(title ? { title } : {}),
    status: 'grading',
    errorMessage: null,
    submittedAt: now,
    updatedAt: now,
  });
  await invokeGrading(uid, id, idToken);
}

/** Fire the grading function. Marks the writing 'error' if it can't be reached. */
export async function invokeGrading(uid: string, id: string, idToken: string): Promise<void> {
  try {
    const res = await fetch('/.netlify/functions/grade-background', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, writingId: id, idToken }),
    });
    // Background functions answer 202 with no useful body.
    if (!res.ok && res.status !== 202) {
      throw new Error(`Could not start grading (${res.status})`);
    }
  } catch {
    await markWritingError(
      uid,
      id,
      translate(FALLBACK_LANG, 'results.contactError'),
    );
  }
}

export async function markWritingError(uid: string, id: string, message: string): Promise<void> {
  await updateDoc(writingRef(uid, id), {
    status: 'error',
    errorMessage: message,
    updatedAt: Date.now(),
  });
}

/** Delete a writing and every flashcard that was generated from it. */
export async function deleteWriting(uid: string, id: string): Promise<void> {
  const cards = await getDocs(query(mistakesCol(uid), where('writingId', '==', id)));
  const batch = writeBatch(db);
  cards.forEach((d) => batch.delete(d.ref));
  batch.delete(writingRef(uid, id));
  await batch.commit();
}

/** Re-run grading on a text that's stuck or errored. */
export async function retryGrading(uid: string, id: string, idToken: string): Promise<void> {
  await updateDoc(writingRef(uid, id), {
    status: 'grading',
    errorMessage: null,
    updatedAt: Date.now(),
  });
  await invokeGrading(uid, id, idToken);
}
