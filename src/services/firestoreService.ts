import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { BOOTSTRAP_ADMIN_EMAIL, buildSettlementRows, roundCoins } from '../utils/payout';
import { DEFAULT_SETTINGS, createSeedTopics } from '../data/seedTopics';
import type {
  AuditLog,
  CoinRequest,
  PlatformSettings,
  PredictionSide,
  Topic,
  TopicStatus,
  UserProfile,
  Wager,
} from '../types';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function isEmailBootstrapAdmin(email?: string | null, verified?: boolean): boolean {
  return Boolean(verified && email && email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase());
}

export async function checkIsUserAdmin(user: User): Promise<boolean> {
  if (isEmailBootstrapAdmin(user.email, user.emailVerified)) return true;
  if (!user.emailVerified) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function ensureUserProfile(user: User): Promise<{
  profile: UserProfile;
  isAdmin: boolean;
}> {
  const adminStatus = await checkIsUserAdmin(user);
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return { profile: data, isAdmin: adminStatus || data.role === 'admin' };
    }

    const newProfile: UserProfile = {
      uid: user.uid,
      displayName: (user.displayName || 'খেলোয়াড়').slice(0, 80),
      email: (user.email || '').slice(0, 120),
      photoURL: (user.photoURL || '').slice(0, 500),
      phone: '',
      coins: 0,
      totalDeposited: 0,
      totalWon: 0,
      totalStaked: 0,
      role: isEmailBootstrapAdmin(user.email, user.emailVerified) ? 'admin' : 'user',
      lastWagerId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, newProfile);
    return { profile: newProfile, isAdmin: adminStatus };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      } catch (e) {
        onError?.(e as Error);
      }
    },
  );
}

export async function updateOwnProfile(
  uid: string,
  updates: { displayName: string; phone: string },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, 80),
      phone: updates.phone.trim().slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export function subscribeSettings(
  onData: (settings: PlatformSettings) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'global'),
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as PlatformSettings);
      } else {
        onData(DEFAULT_SETTINGS);
      }
    },
    () => {
      onData(DEFAULT_SETTINGS);
    },
  );
}

export function subscribeTopics(
  onData: (topics: Topic[], fromServer: boolean) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'topics'),
    where('status', 'in', ['active', 'locked', 'resolved', 'cancelled']),
    limit(60),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as Topic);
      list.sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return b.endsAt.localeCompare(a.endsAt);
      });
      onData(list, true);
    },
    (error) => {
      console.error('Topics listener error:', error);
      onData([], false);
    },
  );
}

export function subscribeUserWagers(
  uid: string,
  onData: (wagers: Wager[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'wagers'),
    where('userId', '==', uid),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Wager);
      list.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'wagers');
    },
  );
}

export function subscribeUserCoinRequests(
  uid: string,
  onData: (requests: CoinRequest[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'coinRequests'),
    where('userId', '==', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as CoinRequest);
      list.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'coinRequests');
    },
  );
}

export async function placeWager(params: {
  topicId: string;
  userId: string;
  userName: string;
  side: PredictionSide;
  amount: number;
}): Promise<string> {
  const wagerId = makeId('wg');
  const cleanAmount = Math.floor(params.amount);
  const topicRef = doc(db, 'topics', params.topicId);
  const userRef = doc(db, 'users', params.userId);
  const wagerRef = doc(db, 'wagers', wagerId);

  try {
    await runTransaction(db, async (tx) => {
      const [topicSnap, userSnap] = await Promise.all([
        tx.get(topicRef),
        tx.get(userRef),
      ]);

      if (!topicSnap.exists()) {
        throw new Error('এই টপিকটি খুঁজে পাওয়া যায়নি।');
      }
      if (!userSnap.exists()) {
        throw new Error('ব্যবহারকারীর প্রোফাইল পাওয়া যায়নি।');
      }

      const topic = topicSnap.data() as Topic;
      const user = userSnap.data() as UserProfile;

      if (topic.status !== 'active') {
        throw new Error('এই টপিকটিতে এখন অংশগ্রহণ বন্ধ রয়েছে।');
      }
      if (new Date(topic.endsAt).getTime() <= Date.now()) {
        throw new Error('এই টপিকের নির্ধারিত সময় শেষ হয়ে গেছে।');
      }
      if (topic.fixedEntryCoins > 0 && cleanAmount !== topic.fixedEntryCoins) {
        throw new Error(`এই টপিকে নির্ধারিত এন্ট্রি ঠিক ${topic.fixedEntryCoins} কয়েন।`);
      }
      if (cleanAmount < topic.minEntryCoins || cleanAmount > topic.maxEntryCoins) {
        throw new Error(
          `কয়েনের পরিমাণ ${topic.minEntryCoins} থেকে ${topic.maxEntryCoins} এর মধ্যে হতে হবে।`,
        );
      }
      if (user.coins < cleanAmount) {
        throw new Error('আপনার ওয়ালেটে পর্যাপ্ত কয়েন নেই। বিকাশে কয়েন কিনুন।');
      }

      const wager: Wager = {
        id: wagerId,
        topicId: topic.id,
        topicTitle: topic.title.slice(0, 160),
        userId: user.uid,
        userName: (params.userName || user.displayName || 'খেলোয়াড়').slice(0, 80),
        side: params.side,
        amount: cleanAmount,
        status: 'pending',
        payoutAmount: 0,
        manualOverride: false,
        settledAt: '',
        createdAt: serverTimestamp(),
      };

      tx.set(wagerRef, wager);
      tx.update(userRef, {
        coins: roundCoins(user.coins - cleanAmount),
        totalStaked: roundCoins(user.totalStaked + cleanAmount),
        lastWagerId: wagerId,
        updatedAt: serverTimestamp(),
      });
      tx.update(topicRef, {
        yesPool: params.side === 'yes' ? roundCoins(topic.yesPool + cleanAmount) : topic.yesPool,
        noPool: params.side === 'no' ? roundCoins(topic.noPool + cleanAmount) : topic.noPool,
        yesCount: params.side === 'yes' ? topic.yesCount + 1 : topic.yesCount,
        noCount: params.side === 'no' ? topic.noCount + 1 : topic.noCount,
        lastWagerId: wagerId,
        updatedAt: serverTimestamp(),
      });
    });

    return wagerId;
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `wagers/${wagerId}`);
  }
}

export async function submitCoinRequest(params: {
  type: 'deposit' | 'withdraw';
  userId: string;
  userName: string;
  amount: number;
  coins: number;
  senderPhone: string;
  trxId: string;
  note: string;
}): Promise<string> {
  const reqId = makeId(params.type === 'deposit' ? 'dep' : 'wd');
  const payload: CoinRequest = {
    id: reqId,
    type: params.type,
    userId: params.userId,
    userName: params.userName.slice(0, 80),
    amount: roundCoins(params.amount),
    coins: roundCoins(params.coins),
    senderPhone: params.senderPhone.trim().slice(0, 15),
    trxId: params.trxId.trim().toUpperCase().slice(0, 30),
    note: params.note.trim().slice(0, 300),
    status: 'pending',
    adminNote: '',
    reviewedBy: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'coinRequests', reqId), payload);
    return reqId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `coinRequests/${reqId}`);
  }
}

// ------------------------------------------------------------------
// Admin Operations
// ------------------------------------------------------------------

async function writeAuditLog(
  actor: { uid: string; displayName: string },
  action: string,
  summary: string,
  amount: number,
  targetId: string,
): Promise<void> {
  const logId = makeId('log');
  const entry: AuditLog = {
    id: logId,
    action: action.slice(0, 80),
    summary: summary.slice(0, 400),
    amount: roundCoins(amount),
    actorUid: actor.uid,
    actorName: (actor.displayName || 'অ্যাডমিন').slice(0, 80),
    targetId: targetId.slice(0, 128),
    createdAt: serverTimestamp(),
  };
  await setDoc(doc(db, 'auditLogs', logId), entry);
}

export async function seedInitialData(adminUser: UserProfile): Promise<void> {
  try {
    const batch = writeBatch(db);
    const settingsRef = doc(db, 'settings', 'global');
    batch.set(settingsRef, {
      ...DEFAULT_SETTINGS,
      updatedBy: adminUser.uid,
      updatedAt: serverTimestamp(),
    });

    const topics = createSeedTopics(adminUser.uid);
    for (const topic of topics) {
      batch.set(doc(db, 'topics', topic.id), {
        ...topic,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await writeAuditLog(
      adminUser,
      'seed_data',
      `প্রাথমিক সেটিংস এবং ${topics.length}টি ডেমো টপিক যুক্ত করা হয়েছে।`,
      0,
      'global',
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'topics');
  }
}

export async function saveTopic(
  topicData: Omit<Topic, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'lastWagerId' | 'totalCommissionTaken' | 'totalPaidOut' | 'resolvedAt' | 'winningSide'> & {
    id?: string;
    existing?: Topic;
  },
  adminUser: UserProfile,
): Promise<string> {
  const isEdit = Boolean(topicData.id && topicData.existing);
  const id = isEdit ? topicData.id! : makeId('topic');

  try {
    if (isEdit && topicData.existing) {
      const updated: Topic = {
        ...topicData.existing,
        title: topicData.title.trim().slice(0, 160),
        description: topicData.description.trim().slice(0, 2000),
        category: topicData.category,
        mediaType: topicData.mediaType,
        mediaUrl: topicData.mediaUrl.trim().slice(0, 250000),
        durationValue: Math.max(1, Math.round(topicData.durationValue)),
        durationUnit: topicData.durationUnit,
        endsAt: topicData.endsAt,
        minEntryCoins: Math.max(1, Math.round(topicData.minEntryCoins)),
        maxEntryCoins: Math.max(
          Math.round(topicData.minEntryCoins),
          Math.round(topicData.maxEntryCoins),
        ),
        fixedEntryCoins: Math.max(0, Math.round(topicData.fixedEntryCoins)),
        commissionPercent: Math.max(0, Math.min(50, topicData.commissionPercent)),
        customWinnerPoolPercent: Math.max(
          0,
          Math.min(100, topicData.customWinnerPoolPercent),
        ),
        featured: topicData.featured,
        status: topicData.status,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'topics', id), updated);
      await writeAuditLog(
        adminUser,
        'update_topic',
        `টপিক আপডেট: "${updated.title}" (কমিশন ${updated.commissionPercent}%)`,
        0,
        id,
      );
    } else {
      const fresh: Topic = {
        id,
        title: topicData.title.trim().slice(0, 160),
        description: topicData.description.trim().slice(0, 2000),
        category: topicData.category,
        mediaType: topicData.mediaType,
        mediaUrl: topicData.mediaUrl.trim().slice(0, 250000),
        durationValue: Math.max(1, Math.round(topicData.durationValue)),
        durationUnit: topicData.durationUnit,
        endsAt: topicData.endsAt,
        minEntryCoins: Math.max(1, Math.round(topicData.minEntryCoins)),
        maxEntryCoins: Math.max(
          Math.round(topicData.minEntryCoins),
          Math.round(topicData.maxEntryCoins),
        ),
        fixedEntryCoins: Math.max(0, Math.round(topicData.fixedEntryCoins)),
        commissionPercent: Math.max(0, Math.min(50, topicData.commissionPercent)),
        customWinnerPoolPercent: Math.max(
          0,
          Math.min(100, topicData.customWinnerPoolPercent),
        ),
        yesPool: Math.max(0, Math.round(topicData.yesPool || 0)),
        noPool: Math.max(0, Math.round(topicData.noPool || 0)),
        yesCount: Math.max(0, Math.round(topicData.yesCount || 0)),
        noCount: Math.max(0, Math.round(topicData.noCount || 0)),
        status: topicData.status || 'active',
        winningSide: '',
        totalCommissionTaken: 0,
        totalPaidOut: 0,
        featured: Boolean(topicData.featured),
        lastWagerId: '',
        createdBy: adminUser.uid,
        resolvedAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'topics', id), fresh);
      await writeAuditLog(
        adminUser,
        'create_topic',
        `নতুন টপিক তৈরি: "${fresh.title}"`,
        0,
        id,
      );
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `topics/${id}`);
  }
}

export async function updateTopicStatus(
  topicId: string,
  title: string,
  status: TopicStatus,
  adminUser: UserProfile,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'topics', topicId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      adminUser,
      'topic_status',
      `টপিকের অবস্থা পরিবর্তন (${status}): "${title}"`,
      0,
      topicId,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `topics/${topicId}`);
  }
}

export async function deleteTopicById(
  topicId: string,
  title: string,
  adminUser: UserProfile,
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'topics', topicId));
    await writeAuditLog(
      adminUser,
      'delete_topic',
      `টপিক মুছে ফেলা হয়েছে: "${title}"`,
      0,
      topicId,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `topics/${topicId}`);
  }
}

export async function loadTopicWagers(topicId: string): Promise<Wager[]> {
  try {
    const q = query(
      collection(db, 'wagers'),
      where('topicId', '==', topicId),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Wager);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wagers');
  }
}

export async function resolveTopicWithOverrides(params: {
  topic: Topic;
  winningSide: 'yes' | 'no' | 'cancelled';
  commissionPercent: number;
  customWinnerPoolPercent: number;
  wagers: Wager[];
  manualOverrides: Record<string, number>;
  adminUser: UserProfile;
}): Promise<{ totalPaidOut: number; adminCommission: number }> {
  const {
    topic,
    winningSide,
    commissionPercent,
    customWinnerPoolPercent,
    wagers,
    manualOverrides,
    adminUser,
  } = params;

  const { preview, rows, totalFinalPayout, effectiveAdminNet } =
    buildSettlementRows(
      wagers,
      winningSide,
      commissionPercent,
      customWinnerPoolPercent,
      manualOverrides,
    );

  // If topic had seeded pool amounts with no real wager documents, compute summary from topic pools
  const adminCommission =
    wagers.length > 0 ? Math.max(0, effectiveAdminNet) : preview.commissionAmount;
  const totalPaidOut =
    wagers.length > 0 ? totalFinalPayout : preview.totalWinnerPayout;

  const resolvedAt = new Date().toISOString();

  try {
    const batch = writeBatch(db);

    batch.update(doc(db, 'topics', topic.id), {
      status: winningSide === 'cancelled' ? 'cancelled' : 'resolved',
      winningSide,
      commissionPercent: preview.commissionPercent,
      customWinnerPoolPercent,
      totalCommissionTaken: roundCoins(adminCommission),
      totalPaidOut: roundCoins(totalPaidOut),
      resolvedAt,
      updatedAt: serverTimestamp(),
    });

    const userCredits = new Map<string, { payout: number; wonIncrement: number }>();

    for (const row of rows) {
      batch.update(doc(db, 'wagers', row.wagerId), {
        status: row.status,
        payoutAmount: row.finalPayout,
        manualOverride: row.manualOverride,
        settledAt: resolvedAt,
      });

      if (row.finalPayout > 0) {
        const prev = userCredits.get(row.userId) || { payout: 0, wonIncrement: 0 };
        userCredits.set(row.userId, {
          payout: roundCoins(prev.payout + row.finalPayout),
          wonIncrement:
            row.status === 'won'
              ? roundCoins(prev.wonIncrement + row.finalPayout)
              : prev.wonIncrement,
        });
      }
    }

    for (const [uid, credit] of userCredits.entries()) {
      batch.update(doc(db, 'users', uid), {
        coins: increment(credit.payout),
        totalWon: increment(credit.wonIncrement),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    const sideLabel =
      winningSide === 'yes' ? 'হ্যাঁ' : winningSide === 'no' ? 'না' : 'বাতিল ও রিফান্ড';
    await writeAuditLog(
      adminUser,
      'resolve_topic',
      `ফলাফল ঘোষণা (${sideLabel}): "${topic.title}" · কমিশন ৳${adminCommission} · মোট বণ্টন ৳${totalPaidOut}`,
      adminCommission,
      topic.id,
    );

    return { totalPaidOut, adminCommission };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `topics/${topic.id}`);
  }
}

export async function reviewCoinRequest(params: {
  request: CoinRequest;
  decision: 'approved' | 'rejected';
  adminNote: string;
  adminUser: UserProfile;
}): Promise<void> {
  const { request, decision, adminNote, adminUser } = params;
  const reqRef = doc(db, 'coinRequests', request.id);
  const userRef = doc(db, 'users', request.userId);

  try {
    await runTransaction(db, async (tx) => {
      const [reqSnap, userSnap] = await Promise.all([
        tx.get(reqRef),
        tx.get(userRef),
      ]);
      if (!reqSnap.exists()) throw new Error('অনুরোধটি পাওয়া যায়নি।');
      const liveReq = reqSnap.data() as CoinRequest;
      if (liveReq.status !== 'pending') {
        throw new Error('এই অনুরোধটি ইতোমধ্যে পর্যালোচনা করা হয়েছে।');
      }

      if (decision === 'approved' && userSnap.exists()) {
        const user = userSnap.data() as UserProfile;
        if (liveReq.type === 'deposit') {
          tx.update(userRef, {
            coins: roundCoins(user.coins + liveReq.coins),
            totalDeposited: roundCoins(user.totalDeposited + liveReq.coins),
            updatedAt: serverTimestamp(),
          });
        } else {
          if (user.coins < liveReq.coins) {
            throw new Error('ব্যবহারকারীর ওয়ালেটে পর্যাপ্ত কয়েন নেই।');
          }
          tx.update(userRef, {
            coins: roundCoins(user.coins - liveReq.coins),
            updatedAt: serverTimestamp(),
          });
        }
      }

      tx.update(reqRef, {
        status: decision,
        adminNote: adminNote.trim().slice(0, 300),
        reviewedBy: adminUser.uid,
        updatedAt: serverTimestamp(),
      });
    });

    const actionText =
      decision === 'approved'
        ? liveTypeLabel(request.type) + ' অনুমোদিত'
        : liveTypeLabel(request.type) + ' বাতিল';
    await writeAuditLog(
      adminUser,
      `bkash_${decision}`,
      `${actionText}: ${request.userName} (${request.coins} কয়েন · TrxID: ${request.trxId || 'N/A'})`,
      request.coins,
      request.id,
    );
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `coinRequests/${request.id}`);
  }
}

function liveTypeLabel(type: 'deposit' | 'withdraw'): string {
  return type === 'deposit' ? 'বিকাশ কয়েন ক্রয়' : 'কয়েন উইথড্র';
}

export async function adjustUserCoins(params: {
  targetUid: string;
  targetName: string;
  delta: number;
  reason: string;
  adminUser: UserProfile;
}): Promise<void> {
  const userRef = doc(db, 'users', params.targetUid);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) throw new Error('ব্যবহারকারী পাওয়া যায়নি।');
      const user = snap.data() as UserProfile;
      const nextCoins = roundCoins(Math.max(0, user.coins + params.delta));
      tx.update(userRef, {
        coins: nextCoins,
        updatedAt: serverTimestamp(),
      });
    });
    await writeAuditLog(
      params.adminUser,
      'manual_coin_adjust',
      `কয়েন সমন্বয় (${params.delta >= 0 ? '+' : ''}${params.delta}): ${params.targetName} — ${params.reason}`,
      Math.abs(params.delta),
      params.targetUid,
    );
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.targetUid}`);
  }
}

export async function setAdminRole(params: {
  targetUid: string;
  targetEmail: string;
  grant: boolean;
  adminUser: UserProfile;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    if (params.grant) {
      batch.set(doc(db, 'admins', params.targetUid), {
        uid: params.targetUid,
        email: params.targetEmail.slice(0, 120),
        grantedBy: params.adminUser.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', params.targetUid), {
        role: 'admin',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.delete(doc(db, 'admins', params.targetUid));
      batch.update(doc(db, 'users', params.targetUid), {
        role: 'user',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await writeAuditLog(
      params.adminUser,
      params.grant ? 'grant_admin' : 'revoke_admin',
      `${params.grant ? 'অ্যাডমিন অ্যাক্সেস প্রদান' : 'অ্যাডমিন অ্যাক্সেস বাতিল'}: ${params.targetEmail}`,
      0,
      params.targetUid,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${params.targetUid}`);
  }
}

export async function savePlatformSettings(
  settings: Omit<PlatformSettings, 'updatedAt' | 'updatedBy'>,
  adminUser: UserProfile,
): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'global'), {
      ...settings,
      updatedBy: adminUser.uid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      adminUser,
      'update_settings',
      `প্ল্যাটফর্ম সেটিংস আপডেট: বিকাশ ${settings.bkashNumber} · ডিফল্ট কমিশন ${settings.defaultCommissionPercent}%`,
      0,
      'global',
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/global');
  }
}

export function subscribeAllCoinRequests(
  onData: (requests: CoinRequest[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'coinRequests'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as CoinRequest);
      list.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      console.error('Admin coinRequests listener error:', error);
    },
  );
}

export function subscribeAllUsers(
  onData: (users: UserProfile[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'users'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as UserProfile);
      list.sort((a, b) => b.coins - a.coins);
      onData(list);
    },
    (error) => {
      console.error('Admin users listener error:', error);
    },
  );
}

export function subscribeAuditLogs(
  onData: (logs: AuditLog[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'auditLogs'),
    orderBy('createdAt', 'desc'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as AuditLog));
    },
    (error) => {
      console.error('Admin auditLogs listener error:', error);
    },
  );
}

export function subscribeAllWagers(
  onData: (wagers: Wager[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'wagers'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Wager);
      list.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      console.error('Admin wagers listener error:', error);
    },
  );
}

function getMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'string') {
    return new Date(ts).getTime() || 0;
  }
  return 0;
}
