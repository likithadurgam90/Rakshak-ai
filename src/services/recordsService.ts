import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { Complaint, SavedRecord } from '../types';

export async function saveRecord(
  record: Omit<SavedRecord, 'id' | 'userId' | 'createdAt'>
): Promise<string | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;

  const payload: Omit<SavedRecord, 'id'> = {
    userId: uid,
    kind: record.kind,
    title: record.title.trim().slice(0, 160) || 'Saved session',
    sourceLanguage: (record.sourceLanguage || 'auto').slice(0, 64),
    targetLanguage: (record.targetLanguage || '').slice(0, 64),
    sourceText: record.sourceText.trim().slice(0, 8000),
    outputText: (record.outputText || '').trim().slice(0, 8000),
    createdAt: new Date().toISOString(),
  };

  try {
    const ref = await addDoc(collection(db, 'records'), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'records');
  }
}

export async function fetchMyRecords(): Promise<SavedRecord[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(
      collection(db, 'records'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as SavedRecord));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'records');
  }
}

export async function deleteMyRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'records', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `records/${id}`);
  }
}

export async function fetchMyComplaints(): Promise<Complaint[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(
      collection(db, 'complaints'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Complaint));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'complaints');
  }
}
