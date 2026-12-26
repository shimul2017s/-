import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import type { Topic, UserProfile, Wager } from '../../types';
import { loadTopicWagers } from '../../services/firestoreService';
import {
  buildSettlementRows,
  formatBdt,
  formatCoins,
  previewResolution,
} from '../../utils/payout';

interface AdminSettlementTabProps {
  topics: Topic[];
  initialTopicId?: string;
  adminUser: UserProfile;
  onResolve: (params: {
    topic: Topic;
    winningSide: 'yes' | 'no' | 'cancelled';
    commissionPercent: number;
    customWinnerPoolPercent: number;
    wagers: Wager[];
    manualOverrides: Record<string, number>;
  }) => Promise<{ totalPaidOut: number; adminCommission: number }>;
}

export function AdminSettlementTab({
  topics,
  initialTopicId,
  onResolve,
}: AdminSettlementTabProps) {
  const [selectedId, setSelectedId] = useState<string>(
    initialTopicId || topics.find((t) => t.status !== 'resolved')?.id || topics[0]?.id || '',
  );
  const [winningSide, setWinningSide] = useState<'yes' | 'no' | 'cancelled'>('yes');
  const [commissionPercent, setCommissionPercent] = useState<number>(10);
  const [customWinnerPoolPercent, setCustomWinnerPoolPercent] = useState<number>(0);
  const [wagers, setWagers] = useState<Wager[]>([]);
  const [loadingWagers, setLoadingWagers] = useState(false);
  const [manualOverrides, setManualOverrides] = useState<Record<string, number>>({});
  const [settling, setSettling] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (initialTopicId) setSelectedId(initialTopicId);
  }, [initialTopicId]);

  const topic = useMemo(
    () => topics.find((t) => t.id === selectedId) || null,
    [topics, selectedId],
  );

  useEffect(() => {
    if (!topic) return;
    setCommissionPercent(topic.commissionPercent);
    setCustomWinnerPoolPercent(topic.customWinnerPoolPercent);
    setManualOverrides({});
    setError('');
    setSuccess('');

    let cancelled = false;
    setLoadingWagers(true);
    loadTopicWagers(topic.id)
      .then((rows) => {
        if (!cancelled) setWagers(rows);
      })
      .catch(() => {
        if (!cancelled) setWagers([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingWagers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [topic?.id]);

  const settlement = useMemo(() => {
    if (!topic) return null;
    if (wagers.length > 0) {
      return buildSettlementRows(
        wagers,
        winningSide,
        commissionPercent,
        customWinnerPoolPercent,
        manualOverrides,
      );
    }
    const poolPreview = previewResolution(
      topic.yesPool,
      topic.noPool,
      winningSide,
      commissionPercent,
      customWinnerPoolPercent,
    );
    return {
      preview: poolPreview,
      rows: [],
      totalFinalPayout: poolPreview.totalWinnerPayout,
      effectiveAdminNet: poolPreview.commissionAmount,
    };
  }, [topic, wagers, winningSide, commissionPercent, customWinnerPoolPercent, manualOverrides]);

  const handleOverrideChange = (wagerId: string, rawVal: string) => {
    if (rawVal.trim() === '') {
      setManualOverrides((prev) => {
        const next = { ...prev };
        delete next[wagerId];
        return next;
      });
      return;
    }
    const parsed = Number(rawVal);
    if (Number.isFinite(parsed) && parsed >= 0) {
      setManualOverrides((prev) => ({ ...prev, [wagerId]: parsed }));
    }
  };

  const handleFinalize = async () => {
    if (!topic) return;
    setError('');
    setSuccess('');
    setSettling(true);
    try {
      const result = await onResolve({
        topic,
        winningSide,
        commissionPercent,
        customWinnerPoolPercent,
        wagers,
        manualOverrides,
      });
      setSuccess(
        `চূড়ান্ত ফলাফল ও বণ্টন সম্পন্ন হয়েছে! মোট বণ্টন: ${formatBdt(result.totalPaidOut)} · অ্যাডমিন কমিশন: ${formatBdt(result.adminCommission)}।`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ফলাফল সেটেল করতে সমস্যা হয়েছে।');
    } finally {
      setSettling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">ফলাফল ও অর্থ বণ্টন নিয়ন্ত্রণ</h2>
        <p className="text-sm text-slate-600">
          কোন পক্ষ জয়ী হবে, কমিশন কত শতাংশ থাকবে এবং প্রতিটি অংশগ্রহণকারী কত টাকা পাবে তা এখান থেকে সরাসরি নিয়ন্ত্রণ করুন।
        </p>
      </div>

      {/* Topic Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div>
          <label htmlFor="settle-topic" className="block text-sm font-semibold text-slate-700 mb-1.5">
            টপিক নির্বাচন করুন
          </label>
          <select
            id="settle-topic"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full px-4 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                [{t.status === 'resolved' ? 'সেটেল্ড' : t.status === 'cancelled' ? 'বাতিল' : 'চলমান'}] {t.title}
              </option>
            ))}
          </select>
        </div>

        {topic && settlement && (
          <>
            {/* Winning Side Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  { id: 'yes', label: 'হ্যাঁ পক্ষ জয়ী', cls: 'bg-emerald-600 border-emerald-600 text-white', idle: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
                  { id: 'no', label: 'না পক্ষ জয়ী', cls: 'bg-red-600 border-red-600 text-white', idle: 'bg-red-50 border-red-200 text-red-800' },
                  { id: 'cancelled', label: 'বাতিল ও রিফান্ড', cls: 'bg-amber-600 border-amber-600 text-white', idle: 'bg-amber-50 border-amber-200 text-amber-900' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setWinningSide(opt.id);
                    setManualOverrides({});
                  }}
                  className={`py-3 px-4 rounded-xl border text-sm font-bold transition-colors ${
                    winningSide === opt.id ? opt.cls : opt.idle
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Commission & Split Controls */}
            {winningSide !== 'cancelled' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="s-comm" className="font-semibold text-slate-700">
                      অ্যাডমিন কমিশন (%)
                    </label>
                    <span className="font-mono font-bold text-slate-900">
                      {commissionPercent}%
                    </span>
                  </div>
                  <input
                    id="s-comm"
                    type="range"
                    min={0}
                    max={50}
                    step={1}
                    value={commissionPercent}
                    onChange={(e) => {
                      setCommissionPercent(Number(e.target.value));
                      setCustomWinnerPoolPercent(0);
                    }}
                    className="w-full accent-slate-900"
                  />
                  <p className="text-xs text-slate-500">
                    পরাজিত পক্ষের মোট অর্থ থেকে এই অংশ অ্যাডমিন কমিশন হিসেবে রাখা হবে।
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="s-custom-split" className="font-semibold text-slate-700">
                      জয়ী পক্ষের কাস্টম অংশ (%)
                    </label>
                    <span className="font-mono font-bold text-emerald-700">
                      {settlement.preview.winnerPoolPercent}%
                    </span>
                  </div>
                  <input
                    id="s-custom-split"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={customWinnerPoolPercent || 100 - commissionPercent}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setCustomWinnerPoolPercent(val);
                    }}
                    className="w-full accent-emerald-600"
                  />
                  <p className="text-xs text-slate-500">
                    চাইলে সরাসরি নির্ধারণ করুন বিপক্ষ পুলের কত শতাংশ জয়ী পক্ষ পাবে (বাকিটা অ্যাডমিন ফান্ডে)।
                  </p>
                </div>
              </div>
            )}

            {/* Live Financial Summary */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">মোট পুল (হ্যাঁ + না)</p>
                <p className="text-xl font-bold font-mono text-slate-900 mt-1">
                  {formatBdt(settlement.preview.totalPool)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">বিপক্ষ পুল</p>
                <p className="text-xl font-bold font-mono text-slate-900 mt-1">
                  {formatBdt(settlement.preview.losingPool)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs text-emerald-800">মোট বিজয়ী বণ্টন</p>
                <p className="text-xl font-bold font-mono text-emerald-800 mt-1">
                  {formatBdt(settlement.totalFinalPayout)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-900 text-white">
                <p className="text-xs text-slate-300">অ্যাডমিন নেট কমিশন</p>
                <p className="text-xl font-bold font-mono text-amber-400 mt-1">
                  {formatBdt(settlement.effectiveAdminNet)}
                </p>
              </div>
            </div>

            {settlement.preview.isOneSidedRefund && (
              <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
                জয়ী পক্ষে কোনো অংশগ্রহণকারী না থাকায় সিস্টেম স্বয়ংক্রিয়ভাবে সবার কয়েন সম্পূর্ণ রিফান্ড করার হিসাব দেখাচ্ছে।
              </div>
            )}

            {/* Per-Player Payout Table with Manual Override */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  কে কত টাকা পাচ্ছে ({loadingWagers ? 'লোড হচ্ছে...' : `${settlement.rows.length} জন`})
                </h3>
                {Object.keys(manualOverrides).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setManualOverrides({})}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    সব অটো রিসেট করুন
                  </button>
                )}
              </div>

              {loadingWagers ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  অংশগ্রহণকারীদের তালিকা লোড হচ্ছে...
                </div>
              ) : settlement.rows.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  এই টপিকে এখনো কোনো লাইভ ইউজার এন্ট্রি (wager) নেই। ফলাফল ঘোষণা করলে পুল সারাংশ আপডেট হবে।
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500 bg-white">
                        <th className="text-left px-5 py-2.5 font-medium">খেলোয়াড়</th>
                        <th className="text-left px-3 py-2.5 font-medium">পক্ষ</th>
                        <th className="text-right px-3 py-2.5 font-medium">জমা কয়েন</th>
                        <th className="text-right px-3 py-2.5 font-medium">হিসাবকৃত প্রাপ্তি</th>
                        <th className="text-right px-5 py-2.5 font-medium">
                          চূড়ান্ত প্রাপ্তি (ম্যানুয়াল কন্ট্রোল)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {settlement.rows.map((row) => (
                        <tr key={row.wagerId} className="hover:bg-slate-50/70">
                          <td className="px-5 py-2.5 font-medium text-slate-900">
                            {row.userName}
                          </td>
                          <td className="px-3 py-2.5 font-semibold">
                            <span className={row.side === 'yes' ? 'text-emerald-700' : 'text-red-700'}>
                              {row.side === 'yes' ? 'হ্যাঁ' : 'না'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">
                            {formatCoins(row.stake)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-600">
                            {formatBdt(row.calculatedPayout)}
                          </td>
                          <td className="px-5 py-2.5 text-right">
                            <input
                              type="number"
                              min={0}
                              step={1}
                              aria-label={`${row.userName} এর চূড়ান্ত প্রাপ্তি`}
                              value={
                                row.manualOverride
                                  ? manualOverrides[row.wagerId]
                                  : row.calculatedPayout
                              }
                              onChange={(e) =>
                                handleOverrideChange(row.wagerId, e.target.value)
                              }
                              className={`w-28 px-2.5 py-1 text-right font-mono text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 ${
                                row.manualOverride
                                  ? 'border-amber-500 bg-amber-50 font-bold text-amber-900'
                                  : 'border-slate-300 bg-white text-slate-900'
                              }`}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {error && (
              <div role="alert" className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}
            {success && (
              <div role="status" className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {success}
              </div>
            )}

            <div className="flex items-center justify-end">
              <button
                type="button"
                disabled={settling || topic.status === 'resolved' || topic.status === 'cancelled'}
                onClick={() => void handleFinalize()}
                className="px-6 py-3 bg-slate-900 text-white text-sm font-bold rounded-xl hover:bg-slate-800 disabled:opacity-50"
              >
                {topic.status === 'resolved' || topic.status === 'cancelled'
                  ? 'ইতোমধ্যে সেটেল সম্পন্ন'
                  : settling
                    ? 'বণ্টন সম্পন্ন হচ্ছে...'
                    : 'ফলাফল ঘোষণা ও কয়েন বণ্টন করুন'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
