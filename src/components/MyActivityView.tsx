import { useMemo, useState } from 'react';
import type { Topic, UserProfile, Wager } from '../types';
import { formatBdt, formatCoins } from '../utils/payout';

interface MyActivityViewProps {
  userProfile: UserProfile | null;
  wagers: Wager[];
  topics: Topic[];
  onSelectTopic: (topic: Topic) => void;
  onNavigateArena: () => void;
  onSignIn: () => void;
}

export function MyActivityView({
  userProfile,
  wagers,
  topics,
  onSelectTopic,
  onNavigateArena,
  onSignIn,
}: MyActivityViewProps) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'won' | 'lost' | 'refunded'>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return wagers;
    return wagers.filter((w) => w.status === filter);
  }, [wagers, filter]);

  const summary = useMemo(() => {
    const staked = wagers.reduce((sum, w) => sum + w.amount, 0);
    const won = wagers.reduce((sum, w) => sum + w.payoutAmount, 0);
    const winCount = wagers.filter((w) => w.status === 'won').length;
    const pendingCount = wagers.filter((w) => w.status === 'pending').length;
    return { staked, won, winCount, pendingCount };
  }, [wagers]);

  if (!userProfile) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">আমার গেম ও ইতিহাস</h1>
        <p className="text-slate-600">
          আপনার সকল হ্যাঁ/না অংশগ্রহণ, জয়-পরাজয় এবং প্রাপ্ত কয়েনের হিসাব দেখতে সাইন ইন করুন।
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-6 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors"
        >
          গুগল দিয়ে সাইন ইন করুন
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          আমার গেম ও ফলাফল
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          আপনার প্রতিটি টপিকের এন্ট্রি, বর্তমান অবস্থা এবং চূড়ান্ত প্রাপ্ত অর্থের তালিকা।
        </p>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 tabular-nums">
        <div className="p-5">
          <p className="text-xs text-slate-500">মোট এন্ট্রি খরচ</p>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
            {formatBdt(summary.staked)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">মোট প্রাপ্ত অর্থ</p>
          <p className="text-2xl font-bold font-mono text-emerald-700 mt-1">
            {formatBdt(summary.won)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">জয়ী গেম</p>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
            {summary.winCount} টি
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">চলমান এন্ট্রি</p>
          <p className="text-2xl font-bold font-mono text-amber-700 mt-1">
            {summary.pendingCount} টি
          </p>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg overflow-x-auto">
            {(
              [
                { id: 'all', label: 'সব' },
                { id: 'pending', label: 'চলমান' },
                { id: 'won', label: 'জয়ী' },
                { id: 'lost', label: 'পরাজিত' },
                { id: 'refunded', label: 'রিফান্ড' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            মোট {filtered.length}টি রেকর্ড
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <p className="text-sm text-slate-600">
              এই বিভাগে এখনো কোনো গেমে অংশগ্রহণ নেই।
            </p>
            <button
              type="button"
              onClick={onNavigateArena}
              className="px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors"
            >
              চলমান টপিক দেখুন
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="text-left px-6 py-3 font-medium">টপিক</th>
                  <th className="text-left px-4 py-3 font-medium">পক্ষ</th>
                  <th className="text-right px-4 py-3 font-medium">কয়েন</th>
                  <th className="text-right px-4 py-3 font-medium">অবস্থা</th>
                  <th className="text-right px-6 py-3 font-medium">প্রাপ্ত অর্থ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filtered.map((wager) => {
                  const matchedTopic = topics.find((t) => t.id === wager.topicId);
                  return (
                    <tr key={wager.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 max-w-sm">
                        {matchedTopic ? (
                          <button
                            type="button"
                            onClick={() => onSelectTopic(matchedTopic)}
                            className="text-left font-medium text-slate-900 hover:underline line-clamp-1"
                          >
                            {wager.topicTitle}
                          </button>
                        ) : (
                          <span className="font-medium text-slate-900 line-clamp-1">
                            {wager.topicTitle}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-semibold">
                        <span
                          className={
                            wager.side === 'yes' ? 'text-emerald-700' : 'text-red-700'
                          }
                        >
                          {wager.side === 'yes' ? 'হ্যাঁ' : 'না'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono">
                        {formatCoins(wager.amount)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium">
                        <span
                          className={
                            wager.status === 'won'
                              ? 'text-emerald-700'
                              : wager.status === 'lost'
                                ? 'text-red-700'
                                : wager.status === 'refunded'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                          }
                        >
                          {wager.status === 'won'
                            ? 'জয়ী'
                            : wager.status === 'lost'
                              ? 'পরাজিত'
                              : wager.status === 'refunded'
                                ? 'রিফান্ড'
                                : 'চলমান'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-900">
                        {wager.status === 'pending'
                          ? '—'
                          : formatBdt(wager.payoutAmount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
