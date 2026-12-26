import type { PredictionSide, Topic, Wager } from '../types';

export const BOOTSTRAP_ADMIN_EMAIL = 'shimul2017s@gmail.com';
export const BD_PHONE_REGEX = /^01[3-9][0-9]{8}$/;

export interface PoolMetrics {
  totalPool: number;
  yesPercent: number;
  noPercent: number;
  yesNetPoolIfWin: number;
  noNetPoolIfWin: number;
  yesCommissionIfWin: number;
  noCommissionIfWin: number;
  yesMultiplier: number;
  noMultiplier: number;
}

export interface SideResolutionPreview {
  winningSide: 'yes' | 'no' | 'cancelled';
  winningPool: number;
  losingPool: number;
  totalPool: number;
  commissionPercent: number;
  winnerPoolPercent: number;
  commissionAmount: number;
  distributableProfitPool: number;
  totalWinnerPayout: number;
  isOneSidedRefund: boolean;
}

export interface IndividualPayoutRow {
  wagerId: string;
  userId: string;
  userName: string;
  side: PredictionSide;
  stake: number;
  status: 'won' | 'lost' | 'refunded';
  calculatedPayout: number;
  finalPayout: number;
  profitLoss: number;
  manualOverride: boolean;
}

export function roundCoins(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value * 100) / 100);
}

/**
 * Returns the effective fraction (0..1) of the LOSING pool that goes to winning backers.
 * If admin sets customWinnerPoolPercent (> 0), that overrides (100 - commissionPercent).
 */
export function getEffectiveSplit(
  commissionPercent: number,
  customWinnerPoolPercent = 0,
): { winnerSharePercent: number; commissionSharePercent: number } {
  const safeCustom = Math.max(0, Math.min(100, customWinnerPoolPercent));
  if (safeCustom > 0) {
    return {
      winnerSharePercent: safeCustom,
      commissionSharePercent: roundCoins(100 - safeCustom),
    };
  }
  const safeComm = Math.max(0, Math.min(50, commissionPercent));
  return {
    winnerSharePercent: roundCoins(100 - safeComm),
    commissionSharePercent: safeComm,
  };
}

export function calculatePoolMetrics(
  yesPool: number,
  noPool: number,
  commissionPercent: number,
  customWinnerPoolPercent = 0,
): PoolMetrics {
  const safeYes = Math.max(0, yesPool);
  const safeNo = Math.max(0, noPool);
  const totalPool = safeYes + safeNo;

  const yesPercent = totalPool > 0 ? Math.round((safeYes / totalPool) * 100) : 50;
  const noPercent = totalPool > 0 ? 100 - yesPercent : 50;

  const { winnerSharePercent, commissionSharePercent } = getEffectiveSplit(
    commissionPercent,
    customWinnerPoolPercent,
  );

  // If Yes wins: losing pool is No pool
  const yesCommissionIfWin = roundCoins(safeNo * (commissionSharePercent / 100));
  const yesNetPoolIfWin = roundCoins(safeNo * (winnerSharePercent / 100));
  const yesMultiplier =
    safeYes > 0 ? roundCoins((safeYes + yesNetPoolIfWin) / safeYes) : 1;

  // If No wins: losing pool is Yes pool
  const noCommissionIfWin = roundCoins(safeYes * (commissionSharePercent / 100));
  const noNetPoolIfWin = roundCoins(safeYes * (winnerSharePercent / 100));
  const noMultiplier =
    safeNo > 0 ? roundCoins((safeNo + noNetPoolIfWin) / safeNo) : 1;

  return {
    totalPool,
    yesPercent,
    noPercent,
    yesNetPoolIfWin,
    noNetPoolIfWin,
    yesCommissionIfWin,
    noCommissionIfWin,
    yesMultiplier,
    noMultiplier,
  };
}

export function estimateWagerPayout(
  topic: Pick<
    Topic,
    'yesPool' | 'noPool' | 'commissionPercent' | 'customWinnerPoolPercent'
  >,
  side: PredictionSide,
  stake: number,
): {
  stake: number;
  projectedShareProfit: number;
  projectedTotalPayout: number;
  commissionFromLosingPool: number;
  effectiveMultiplier: number;
} {
  const cleanStake = Math.max(0, stake);
  if (cleanStake === 0) {
    return {
      stake: 0,
      projectedShareProfit: 0,
      projectedTotalPayout: 0,
      commissionFromLosingPool: 0,
      effectiveMultiplier: 1,
    };
  }
  const winningPoolAfterEntry =
    (side === 'yes' ? topic.yesPool : topic.noPool) + cleanStake;
  const losingPool = side === 'yes' ? topic.noPool : topic.yesPool;

  const { winnerSharePercent, commissionSharePercent } = getEffectiveSplit(
    topic.commissionPercent,
    topic.customWinnerPoolPercent,
  );

  const commissionFromLosingPool = roundCoins(
    losingPool * (commissionSharePercent / 100),
  );
  const netLosingPool = roundCoins(losingPool * (winnerSharePercent / 100));
  const stakeShare = cleanStake / winningPoolAfterEntry;
  const projectedShareProfit = roundCoins(netLosingPool * stakeShare);
  const projectedTotalPayout = roundCoins(cleanStake + projectedShareProfit);
  const effectiveMultiplier = roundCoins(projectedTotalPayout / cleanStake);

  return {
    stake: cleanStake,
    projectedShareProfit,
    projectedTotalPayout,
    commissionFromLosingPool,
    effectiveMultiplier,
  };
}

export function previewResolution(
  yesPool: number,
  noPool: number,
  winningSide: 'yes' | 'no' | 'cancelled',
  commissionPercent: number,
  customWinnerPoolPercent = 0,
): SideResolutionPreview {
  const safeYes = Math.max(0, yesPool);
  const safeNo = Math.max(0, noPool);
  const totalPool = safeYes + safeNo;

  if (winningSide === 'cancelled') {
    return {
      winningSide,
      winningPool: totalPool,
      losingPool: 0,
      totalPool,
      commissionPercent: 0,
      winnerPoolPercent: 100,
      commissionAmount: 0,
      distributableProfitPool: 0,
      totalWinnerPayout: totalPool,
      isOneSidedRefund: false,
    };
  }

  const winningPool = winningSide === 'yes' ? safeYes : safeNo;
  const losingPool = winningSide === 'yes' ? safeNo : safeYes;

  // If no one backed the winning side, everyone is refunded safely
  if (winningPool === 0 && losingPool > 0) {
    return {
      winningSide,
      winningPool: 0,
      losingPool,
      totalPool,
      commissionPercent: 0,
      winnerPoolPercent: 100,
      commissionAmount: 0,
      distributableProfitPool: 0,
      totalWinnerPayout: losingPool,
      isOneSidedRefund: true,
    };
  }

  const { winnerSharePercent, commissionSharePercent } = getEffectiveSplit(
    commissionPercent,
    customWinnerPoolPercent,
  );

  const commissionAmount = roundCoins(losingPool * (commissionSharePercent / 100));
  const distributableProfitPool = roundCoins(
    losingPool * (winnerSharePercent / 100),
  );
  const totalWinnerPayout = roundCoins(winningPool + distributableProfitPool);

  return {
    winningSide,
    winningPool,
    losingPool,
    totalPool,
    commissionPercent: commissionSharePercent,
    winnerPoolPercent: winnerSharePercent,
    commissionAmount,
    distributableProfitPool,
    totalWinnerPayout,
    isOneSidedRefund: false,
  };
}

export function buildSettlementRows(
  wagers: Pick<Wager, 'id' | 'userId' | 'userName' | 'side' | 'amount'>[],
  winningSide: 'yes' | 'no' | 'cancelled',
  commissionPercent: number,
  customWinnerPoolPercent = 0,
  manualOverrides: Record<string, number> = {},
): {
  preview: SideResolutionPreview;
  rows: IndividualPayoutRow[];
  totalFinalPayout: number;
  effectiveAdminNet: number;
} {
  const yesPool = wagers
    .filter((w) => w.side === 'yes')
    .reduce((sum, w) => sum + w.amount, 0);
  const noPool = wagers
    .filter((w) => w.side === 'no')
    .reduce((sum, w) => sum + w.amount, 0);

  const preview = previewResolution(
    yesPool,
    noPool,
    winningSide,
    commissionPercent,
    customWinnerPoolPercent,
  );

  const rows: IndividualPayoutRow[] = wagers.map((wager) => {
    let status: 'won' | 'lost' | 'refunded' = 'lost';
    let calculatedPayout = 0;

    if (winningSide === 'cancelled' || preview.isOneSidedRefund) {
      status = 'refunded';
      calculatedPayout = roundCoins(wager.amount);
    } else if (wager.side === winningSide) {
      status = 'won';
      const share =
        preview.winningPool > 0 ? wager.amount / preview.winningPool : 0;
      calculatedPayout = roundCoins(
        wager.amount + preview.distributableProfitPool * share,
      );
    } else {
      status = 'lost';
      calculatedPayout = 0;
    }

    const hasOverride = Object.prototype.hasOwnProperty.call(
      manualOverrides,
      wager.id,
    );
    const finalPayout = hasOverride
      ? roundCoins(manualOverrides[wager.id])
      : calculatedPayout;

    return {
      wagerId: wager.id,
      userId: wager.userId,
      userName: wager.userName,
      side: wager.side,
      stake: wager.amount,
      status,
      calculatedPayout,
      finalPayout,
      profitLoss: roundCoins(finalPayout - wager.amount),
      manualOverride: hasOverride,
    };
  });

  const totalFinalPayout = roundCoins(
    rows.reduce((sum, row) => sum + row.finalPayout, 0),
  );
  const effectiveAdminNet = roundCoins(preview.totalPool - totalFinalPayout);

  return {
    preview,
    rows,
    totalFinalPayout,
    effectiveAdminNet,
  };
}

export function validateBdPhone(phone: string): boolean {
  return BD_PHONE_REGEX.test(phone.trim());
}

export function validateTrxId(trxId: string): boolean {
  const clean = trxId.trim();
  return clean.length >= 6 && clean.length <= 24 && /^[a-zA-Z0-9]+$/.test(clean);
}

export function formatCoins(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
}

export function formatBdt(amount: number): string {
  return `৳${formatCoins(amount)}`;
}
