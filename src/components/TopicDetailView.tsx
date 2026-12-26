import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Info } from 'lucide-react';
import type { PredictionSide, Topic, UserProfile, Wager } from '../types';
import {
  calculatePoolMetrics,
  estimateWagerPayout,
  formatBdt,
  formatCoins,
  getEffectiveSplit,
} from '../utils/payout';
import { formatBengaliDate, formatDurationLabel, getCountdown } from '../utils/time';
import { MediaViewer } from './MediaViewer';
import { PoolSplitBar } from './PoolSplitBar';

interface TopicDetailViewProps {
  topic: Topic;
  initialSide?: PredictionSide;
  userProfile: UserProfile | null;
  userWagers: Wager[];
  isDemoPreview: boolean;
  onBack: () => void;
  onSignIn: () => void;
  onNavigateWallet: () => void;
  onPlaceWager: (side: PredictionSide, amount: number) => Promise<void>;
  nowMs: number;
}

export function TopicDetailView({
  topic,
  initialSide = 'yes',
  userProfile,
  userWagers,
  isDemoPreview,
  onBack,
  onSignIn,
  onNavigateWallet,
  onPlaceWager,
  nowMs,
}: TopicDetailViewProps) {
  const [selectedSide, setSelectedSide] = useState<PredictionSide>(initialSide);
  const [amountInput, setAmountInput] = useState<string>(
    String(topic.fixedEntryCoins > 0 ? topic.fixedEntryCoins : topic.minEntryCoins),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setSelectedSide(initialSide);
    setAmountInput(
      String(topic.fixedEntryCoins > 0 ? topic.fixedEntryCoins : topic.minEntryCoins),
    );
    setError('');
    setSuccess('');
  }, [topic.id, initialSide, topic.fixedEntryCoins, topic.minEntryCoins]);

  const numericAmount = Number(amountInput) || 0;
  const countdown = getCountdown(topic.endsAt, nowMs);
  const metrics = calculatePoolMetrics(
    topic.yesPool,
    topic.noPool,
    topic.commissionPercent,
    topic.customWinnerPoolPercent,
  );
  const split = getEffectiveSplit(
    topic.commissionPercent,
    topic.customWinnerPoolPercent,
  );
  const estimate = estimateWagerPayout(topic, selectedSide, numericAmount);

  const topicEntries = userWagers.filter((w) => w.topicId === topic.id);
  const isClosed =
    topic.status !== 'active' || countdown.expired;

  const quickPresets =
    topic.fixedEntryCoins > 0
      ? [topic.fixedEntryCoins]
      : [100, 250, 500, 1000, 2000].filter(
          (val) => val >= topic.minEntryCoins && val <= topic.maxEntryCoins,
        );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (isDemoPreview) {
      setError('এটি প্রিভিউ ডেমো টপিক। লাইভ টপিক প্রকাশিত হলে অংশগ্রহণ করতে পারবেন।');
      return;
    }
    if (!userProfile) {
      onSignIn();
      return;
    }
    if (isClosed) {
      setError('এই টপিকটিতে এখন অংশগ্রহণ বন্ধ রয়েছে।');
      return;
    }
    if (topic.fixedEntryCoins > 0 && numericAmount !== topic.fixedEntryCoins) {
      setError(`এই টপিকের নির্ধারিত এন্ট্রি ঠিক ${topic.fixedEntryCoins} কয়েন।`);
      return;
    }
    if (numericAmount < topic.minEntryCoins || numericAmount > topic.maxEntryCoins) {
      setError(
        `কয়েনের পরিমাণ ${topic.minEntryCoins} থেকে ${topic.maxEntryCoins} এর মধ্যে দিন।`,
      );
      return;
    }
    if (userProfile.coins < numericAmount) {
      setError('আপনার ওয়ালেটে পর্যাপ্ত কয়েন নেই। বিকাশে কয়েন কিনে আবার চেষ্টা করুন।');
      return;
    }

    setSubmitting(true);
    try {
      await onPlaceWager(selectedSide, numericAmount);
      setSuccess(
        `সফল! ${selectedSide === 'yes' ? 'হ্যাঁ' : 'না'} পক্ষে ${formatCoins(numericAmount)} কয়েন এন্ট্রি সম্পন্ন হয়েছে।`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'এন্ট্রি সম্পন্ন করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        সব টপিকে ফিরে যান
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Media & Pool Breakdown */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <MediaViewer
              mediaType={topic.mediaType}
              mediaUrl={topic.mediaUrl}
              title={topic.title}
              aspectClass="aspect-video"
              allowVideoPlayback
            />
            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">{topic.category}</span>
                <span aria-hidden="true">·</span>
                <span>মেয়াদ: {formatDurationLabel(topic.durationValue, topic.durationUnit)}</span>
                <span aria-hidden="true">·</span>
                <span>শেষ সময়: {formatBengaliDate(topic.endsAt)}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-700">
                  <Clock className="w-3.5 h-3.5" />
                  {countdown.compact}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
                {topic.title}
              </h1>

              <p className="text-base text-slate-600 leading-relaxed whitespace-pre-line">
                {topic.description}
              </p>

              {topic.status === 'resolved' && (
                <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <span className="font-semibold">
                      চূড়ান্ত ফলাফল: {topic.winningSide === 'yes' ? 'হ্যাঁ পক্ষ জয়ী' : 'না পক্ষ জয়ী'}
                    </span>
                  </div>
                  <div className="text-sm text-slate-300 font-mono tabular-nums">
                    বণ্টন: {formatBdt(topic.totalPaidOut)} · কমিশন: {formatBdt(topic.totalCommissionTaken)}
                  </div>
                </div>
              )}

              {topic.status === 'cancelled' && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-medium">
                  এই টপিকটি বাতিল করা হয়েছে এবং সকল অংশগ্রহণকারীর কয়েন রিফান্ড করা হয়েছে।
                </div>
              )}
            </div>
          </div>

          {/* Pool Distribution & Rule Transparency */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
            <h2 className="text-lg font-bold text-slate-900">পুল বিভাজন ও নিয়মাবলী</h2>
            <PoolSplitBar yesPool={topic.yesPool} noPool={topic.noPool} />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-100 tabular-nums">
              <div>
                <p className="text-xs text-slate-500">হ্যাঁ পুল</p>
                <p className="text-lg font-bold text-emerald-700 font-mono">
                  {formatBdt(topic.yesPool)}
                </p>
                <p className="text-xs text-slate-500">{topic.yesCount} জন</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">না পুল</p>
                <p className="text-lg font-bold text-red-700 font-mono">
                  {formatBdt(topic.noPool)}
                </p>
                <p className="text-xs text-slate-500">{topic.noCount} জন</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">জয়ী পক্ষ পাবে</p>
                <p className="text-lg font-bold text-slate-900 font-mono">
                  {split.winnerSharePercent}%
                </p>
                <p className="text-xs text-slate-500">বিপক্ষ পুলের</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">প্ল্যাটফর্ম কমিশন</p>
                <p className="text-lg font-bold text-slate-900 font-mono">
                  {split.commissionSharePercent}%
                </p>
                <p className="text-xs text-slate-500">বিপক্ষ পুল হতে</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-4 bg-slate-50 rounded-xl text-sm text-slate-600">
              <Info className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
              <p>
                হ্যাঁ পক্ষ জিতলে না পক্ষের মোট অর্থ থেকে {split.commissionSharePercent}% প্ল্যাটফর্ম কমিশন বাদ দিয়ে বাকি {formatBdt(metrics.yesNetPoolIfWin)} হ্যাঁ পক্ষের সবাই তাদের কয়েনের অনুপাতে ভাগ করে পাবেন। না পক্ষ জিতলেও একই নিয়মে হ্যাঁ পক্ষের অর্থ না পক্ষ পাবে। চূড়ান্ত ফলাফল ও বণ্টন কর্তৃপক্ষের মাধ্যমে নির্ধারিত হয়।
              </p>
            </div>
          </div>

          {/* User's Entries on this Topic */}
          {topicEntries.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                এই টপিকে আপনার অংশগ্রহণ ({topicEntries.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-xs">
                      <th className="text-left py-2 font-medium">পক্ষ</th>
                      <th className="text-right py-2 font-medium">কয়েন</th>
                      <th className="text-right py-2 font-medium">অবস্থা</th>
                      <th className="text-right py-2 font-medium">প্রাপ্ত অর্থ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {topicEntries.map((w) => (
                      <tr key={w.id}>
                        <td className="py-2.5 font-semibold">
                          <span className={w.side === 'yes' ? 'text-emerald-700' : 'text-red-700'}>
                            {w.side === 'yes' ? 'হ্যাঁ' : 'না'}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-mono">{formatBdt(w.amount)}</td>
                        <td className="py-2.5 text-right text-slate-600">
                          {w.status === 'pending'
                            ? 'চলমান'
                            : w.status === 'won'
                              ? 'জয়ী'
                              : w.status === 'refunded'
                                ? 'রিফান্ড'
                                : 'পরাজিত'}
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold text-slate-900">
                          {w.status === 'pending' ? '—' : formatBdt(w.payoutAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right: Play Slip */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 lg:sticky lg:top-24 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">আপনার মতামত দিন</h2>
            {userProfile && (
              <button
                type="button"
                onClick={onNavigateWallet}
                className="text-xs font-semibold text-[#D12053] hover:underline tabular-nums"
              >
                ব্যালেন্স: {formatBdt(userProfile.coins)}
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-2">পক্ষ নির্বাচন করুন</p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedSide('yes')}
                  className={`py-3.5 px-4 rounded-xl border text-sm font-bold transition-colors ${
                    selectedSide === 'yes'
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  হ্যাঁ · {metrics.yesMultiplier}x
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSide('no')}
                  className={`py-3.5 px-4 rounded-xl border text-sm font-bold transition-colors ${
                    selectedSide === 'no'
                      ? 'bg-red-600 border-red-600 text-white'
                      : 'bg-red-50 border-red-200 text-red-800 hover:bg-red-100'
                  }`}
                >
                  না · {metrics.noMultiplier}x
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="stake-coins"
                  className="text-xs font-medium text-slate-600 tabular-nums"
                >
                  কয়েনের পরিমাণ (1 কয়েন = ৳1)
                </label>
                <span className="text-xs text-slate-500 tabular-nums">
                  {topic.fixedEntryCoins > 0
                    ? `নির্ধারিত: ${topic.fixedEntryCoins}`
                    : `সীমা: ${topic.minEntryCoins} – ${topic.maxEntryCoins}`}
                </span>
              </div>
              <input
                id="stake-coins"
                type="number"
                min={topic.fixedEntryCoins > 0 ? topic.fixedEntryCoins : topic.minEntryCoins}
                max={topic.fixedEntryCoins > 0 ? topic.fixedEntryCoins : topic.maxEntryCoins}
                step={1}
                disabled={topic.fixedEntryCoins > 0 || isClosed}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full px-4 py-3 text-lg font-mono font-bold border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-50 disabled:text-slate-500 tabular-nums"
              />
              {quickPresets.length > 0 && topic.fixedEntryCoins === 0 && (
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {quickPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmountInput(String(preset))}
                      className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg border transition-colors tabular-nums ${
                        numericAmount === preset
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {formatCoins(preset)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Live Payout Preview */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-sm tabular-nums">
              <div className="flex items-center justify-between text-slate-600">
                <span>আপনার খরচ</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatBdt(estimate.stake)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>সম্ভাব্য অতিরিক্ত লাভ</span>
                <span className="font-mono font-semibold text-emerald-700">
                  +{formatBdt(estimate.projectedShareProfit)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>মোট বিপক্ষ পুল কমিশন ({split.commissionSharePercent}%)</span>
                <span className="font-mono">{formatBdt(estimate.commissionFromLosingPool)}</span>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between font-bold text-slate-900">
                <span>জিতলে সম্ভাব্য মোট প্রাপ্তি</span>
                <span className="font-mono text-lg text-emerald-700">
                  {formatBdt(estimate.projectedTotalPayout)}
                </span>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}
            {success && (
              <div
                role="status"
                className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800"
              >
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || isClosed}
              className={`w-full py-3.5 px-5 rounded-xl font-bold text-base text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                selectedSide === 'yes'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {isClosed
                ? 'সময় শেষ / বন্ধ'
                : !userProfile
                  ? 'সাইন ইন করে অংশ নিন'
                  : submitting
                    ? 'প্রসেস হচ্ছে...'
                    : `${selectedSide === 'yes' ? 'হ্যাঁ' : 'না'} পক্ষে ${formatCoins(numericAmount)} কয়েন দিন`}
            </button>

            {userProfile && userProfile.coins < numericAmount && (
              <button
                type="button"
                onClick={onNavigateWallet}
                className="w-full py-2.5 px-4 rounded-xl bg-[#D12053] hover:bg-[#B51946] text-white text-sm font-semibold transition-colors"
              >
                বিকাশে কয়েন কিনুন (১ কয়েন = ৳১)
              </button>
            )}
          </form>
        </aside>
      </div>
    </main>
  );
}
