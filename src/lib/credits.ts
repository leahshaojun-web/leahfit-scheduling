import { doc, collection, serverTimestamp, runTransaction } from 'firebase/firestore';
import { db } from './firebase';

export async function deductCredit(tx: any, userId: string, category: string, classId: string, bookingId: string) {
  const userRef = doc(db, 'users', userId);
  const userSnap = await tx.get(userRef);
  const balances = userSnap.data()?.creditBalances || {};
  const current = balances[category] || 0;
  const newBalance = Math.max(0, current - 1);

  const txRef = doc(collection(db, 'creditTransactions'));
  tx.set(txRef, {
    studioId: userSnap.data()?.studioId,
    userId,
    type: 'deduct',
    category,
    amount: -1,
    balanceAfter: newBalance,
    classId,
    bookingId,
    notes: '课时扣除',
    createdAt: serverTimestamp(),
    createdBy: 'system',
  });
  tx.update(userRef, {
    [`creditBalances.${category}`]: newBalance,
    updatedAt: serverTimestamp(),
  });
  return txRef.id;
}

export async function refundCredit(tx: any, userId: string, category: string, classId: string, bookingId: string) {
  const userRef = doc(db, 'users', userId);
  const userSnap = await tx.get(userRef);
  const balances = userSnap.data()?.creditBalances || {};
  const current = balances[category] || 0;
  const newBalance = current + 1;

  const txRef = doc(collection(db, 'creditTransactions'));
  tx.set(txRef, {
    studioId: userSnap.data()?.studioId,
    userId,
    type: 'refund',
    category,
    amount: 1,
    balanceAfter: newBalance,
    classId,
    bookingId,
    notes: '课时退回',
    createdAt: serverTimestamp(),
    createdBy: 'system',
  });
  tx.update(userRef, {
    [`creditBalances.${category}`]: newBalance,
    updatedAt: serverTimestamp(),
  });
  return txRef.id;
}
