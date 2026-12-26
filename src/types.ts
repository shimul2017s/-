export type TopicCategory =
  | 'খেলাধুলা'
  | 'অর্থনীতি'
  | 'প্রযুক্তি'
  | 'আবহাওয়া'
  | 'সমাজ'
  | 'অন্যান্য';

export const TOPIC_CATEGORIES: TopicCategory[] = [
  'খেলাধুলা',
  'অর্থনীতি',
  'প্রযুক্তি',
  'আবহাওয়া',
  'সমাজ',
  'অন্যান্য',
];

export type DurationUnit = 'days' | 'months' | 'years' | 'custom';
export type TopicMediaType = 'image' | 'video' | 'none';
export type TopicStatus = 'active' | 'locked' | 'resolved' | 'cancelled';
export type PredictionSide = 'yes' | 'no';
export type WinningSide = 'yes' | 'no' | 'cancelled' | '';
export type BkashAccountType =
  | 'Send Money (Personal)'
  | 'Payment (Merchant)'
  | 'Cash Out (Agent)';

export interface PlatformSettings {
  bkashNumber: string;
  bkashType: BkashAccountType;
  bkashInstructions: string;
  coinRateBdt: number;
  defaultCommissionPercent: number;
  minDepositCoins: number;
  maxDepositCoins: number;
  minWithdrawCoins: number;
  appName: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  phone: string;
  coins: number;
  totalDeposited: number;
  totalWon: number;
  totalStaked: number;
  role: 'user' | 'admin';
  lastWagerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Topic {
  id: string;
  title: string;
  description: string;
  category: TopicCategory;
  mediaType: TopicMediaType;
  mediaUrl: string;
  durationValue: number;
  durationUnit: DurationUnit;
  endsAt: string;
  minEntryCoins: number;
  maxEntryCoins: number;
  fixedEntryCoins: number;
  commissionPercent: number;
  customWinnerPoolPercent: number;
  yesPool: number;
  noPool: number;
  yesCount: number;
  noCount: number;
  status: TopicStatus;
  winningSide: WinningSide;
  totalCommissionTaken: number;
  totalPaidOut: number;
  featured: boolean;
  lastWagerId: string;
  createdBy: string;
  resolvedAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Wager {
  id: string;
  topicId: string;
  topicTitle: string;
  userId: string;
  userName: string;
  side: PredictionSide;
  amount: number;
  status: 'pending' | 'won' | 'lost' | 'refunded';
  payoutAmount: number;
  manualOverride: boolean;
  settledAt: string;
  createdAt?: unknown;
}

export interface CoinRequest {
  id: string;
  type: 'deposit' | 'withdraw';
  userId: string;
  userName: string;
  amount: number;
  coins: number;
  senderPhone: string;
  trxId: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  reviewedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  action: string;
  summary: string;
  amount: number;
  actorUid: string;
  actorName: string;
  targetId: string;
  createdAt?: unknown;
}

export type AppView = 'arena' | 'topic' | 'wallet' | 'activity' | 'admin';
export type AdminTab =
  | 'overview'
  | 'topics'
  | 'settlement'
  | 'payments'
  | 'users'
  | 'settings';
