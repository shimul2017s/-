import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSettlementRows,
  calculatePoolMetrics,
  estimateWagerPayout,
  previewResolution,
  validateBdPhone,
  validateTrxId,
} from './payout';

test('calculatePoolMetrics computes exact yes/no split and multipliers', () => {
  const metrics = calculatePoolMetrics(600, 400, 10, 0);
  assert.equal(metrics.totalPool, 1000);
  assert.equal(metrics.yesPercent, 60);
  assert.equal(metrics.noPercent, 40);
  assert.equal(metrics.yesCommissionIfWin, 40);
  assert.equal(metrics.yesNetPoolIfWin, 360);
  assert.equal(metrics.yesMultiplier, 1.6);
  assert.equal(metrics.noCommissionIfWin, 60);
  assert.equal(metrics.noNetPoolIfWin, 540);
  assert.equal(metrics.noMultiplier, 2.35);
});

test('previewResolution handles yes win with admin commission accurately', () => {
  const result = previewResolution(1000, 2000, 'yes', 10, 0);
  assert.equal(result.winningPool, 1000);
  assert.equal(result.losingPool, 2000);
  assert.equal(result.commissionAmount, 200);
  assert.equal(result.distributableProfitPool, 1800);
  assert.equal(result.totalWinnerPayout, 2800);
  assert.equal(result.isOneSidedRefund, false);
});

test('customWinnerPoolPercent overrides default commission split', () => {
  const result = previewResolution(1000, 1000, 'no', 10, 75);
  assert.equal(result.winnerPoolPercent, 75);
  assert.equal(result.commissionPercent, 25);
  assert.equal(result.commissionAmount, 250);
  assert.equal(result.distributableProfitPool, 750);
  assert.equal(result.totalWinnerPayout, 1750);
});

test('one-sided pool triggers safe full refund instead of trapping coins', () => {
  const result = previewResolution(0, 500, 'yes', 10, 0);
  assert.equal(result.isOneSidedRefund, true);
  assert.equal(result.commissionAmount, 0);
  assert.equal(result.totalWinnerPayout, 500);
});

test('buildSettlementRows distributes proportionally and respects manual admin overrides', () => {
  const wagers = [
    { id: 'w1', userId: 'u1', userName: 'রাহিম', side: 'yes' as const, amount: 200 },
    { id: 'w2', userId: 'u2', userName: 'করিম', side: 'yes' as const, amount: 800 },
    { id: 'w3', userId: 'u3', userName: 'তানিয়া', side: 'no' as const, amount: 1000 },
  ];

  const auto = buildSettlementRows(wagers, 'yes', 10, 0);
  assert.equal(auto.rows[0].finalPayout, 380); // 200 + 20% of 900
  assert.equal(auto.rows[1].finalPayout, 1520); // 800 + 80% of 900
  assert.equal(auto.rows[2].finalPayout, 0);
  assert.equal(auto.effectiveAdminNet, 100);

  const manual = buildSettlementRows(wagers, 'yes', 10, 0, { w1: 450 });
  assert.equal(manual.rows[0].manualOverride, true);
  assert.equal(manual.rows[0].finalPayout, 450);
  assert.equal(manual.effectiveAdminNet, 30);
});

test('estimateWagerPayout projects accurate return after user joins pool', () => {
  const estimate = estimateWagerPayout(
    {
      yesPool: 500,
      noPool: 1000,
      commissionPercent: 10,
      customWinnerPoolPercent: 0,
    },
    'yes',
    500,
  );
  // New yes pool = 1000, losing no pool = 1000, net losing = 900, user share = 50% => +450 profit
  assert.equal(estimate.projectedShareProfit, 450);
  assert.equal(estimate.projectedTotalPayout, 950);
  assert.equal(estimate.effectiveMultiplier, 1.9);
});

test('validateBdPhone and validateTrxId enforce Bangladeshi bKash rules', () => {
  assert.equal(validateBdPhone('01712345678'), true);
  assert.equal(validateBdPhone('01999887766'), true);
  assert.equal(validateBdPhone('01234567890'), false);
  assert.equal(validateBdPhone('0171234'), false);
  assert.equal(validateTrxId('9K8F2A1B3C'), true);
  assert.equal(validateTrxId('abc'), false);
  assert.equal(validateTrxId('BAD TRX!'), false);
});
