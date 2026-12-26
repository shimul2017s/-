import { useMemo, useState } from 'react';
import { Clock, Search } from 'lucide-react';
import type { PredictionSide, Topic, TopicCategory } from '../types';
import { TOPIC_CATEGORIES } from '../types';
import { calculatePoolMetrics, formatBdt, formatCoins } from '../utils/payout';
import { formatDurationLabel, getCountdown } from '../utils/time';
import { MediaViewer } from './MediaViewer';
import { PoolSplitBar } from './PoolSplitBar';

interface ArenaViewProps {
  topics: Topic[];
  onSelectTopic: (topic: Topic, initialSide?: PredictionSide) => void;
  onNavigateWallet: () => void;
  nowMs: number;
}

export function ArenaView({
  topics,
  onSelectTopic,
  onNavigateWallet,
  nowMs,
}: ArenaViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'সব' | TopicCategory>('সব');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'resolved'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const featuredTopic = useMemo(() => {
    return (
      topics.find((t) => t.featured && t.status === 'active') ||
      topics.find((t) => t.status === 'active') ||
      topics[0] ||
      null
    );
  }, [topics]);

  const stats = useMemo(() => {
    const totalPool = topics.reduce((sum, t) => sum + t.yesPool + t.noPool, 0);
    const activeCount = topics.filter((t) => t.status === 'active').length;
    const totalParticipants = topics.reduce((sum, t) => sum + t.yesCount + t.noCount, 0);
    const resolvedCount = topics.filter((t) => t.status === 'resolved').length;
    return { totalPool, activeCount, totalParticipants, resolvedCount };
  }, [topics]);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return topics.filter((topic) => {
      if (selectedCategory !== 'সব' && topic.category !== selectedCategory) {
        return false;
      }
      if (statusFilter === 'active' && topic.status !== 'active') return false;
      if (
        statusFilter === 'resolved' &&
        topic.status !== 'resolved' &&
        topic.status !== 'cancelled'
      ) {
        return false;
      }
      if (
        q &&
        !topic.title.toLowerCase().includes(q) &&
        !topic.description.toLowerCase().includes(q) &&
        !topic.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [topics, selectedCategory, statusFilter, searchQuery]);

  const heroMetrics = featuredTopic
    ? calculatePoolMetrics(
        featuredTopic.yesPool,
        featuredTopic.noPool,
        featuredTopic.commissionPercent,
        featuredTopic.customWinnerPoolPercent,
      )
    : null;
  const heroCountdown = featuredTopic ? getCountdown(featuredTopic.endsAt, nowMs) : null;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Featured Hero Split */}
      {featuredTopic && heroMetrics && heroCountdown && (
        <section
          aria-label="প্রধান চলমান টপিক"
          className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
        >
          <div className="lg:col-span-7 relative min-h-[280px] lg:min-h-[380px]">
            <MediaViewer
              mediaType={featuredTopic.mediaType}
              mediaUrl={featuredTopic.mediaUrl}
              title={featuredTopic.title}
              aspectClass="h-full min-h-[280px]"
              allowVideoPlayback={false}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent pointer-events-none" />
            <div className="absolute bottom-5 left-5 right-5 text-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                <span>{featuredTopic.category}</span>
                <span aria-hidden="true">·</span>
                <span>{formatDurationLabel(featuredTopic.durationValue, featuredTopic.durationUnit)}</span>
                <span aria-hidden="true">·</span>
                <span>কমিশন {featuredTopic.commissionPercent}%</span>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-medium bg-slate-950/70 backdrop-blur px-3 py-1 rounded-md tabular-nums">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>{heroCountdown.compact}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-500 tabular-nums">
                প্রধান টপিক · 1 কয়েন = ৳1
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight [text-wrap:balance]">
                {featuredTopic.title}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                {featuredTopic.description}
              </p>
            </div>

            <div className="space-y-5">
              <PoolSplitBar
                yesPool={featuredTopic.yesPool}
                noPool={featuredTopic.noPool}
              />

              <div className="grid grid-cols-2 gap-3 text-sm tabular-nums">
                <button
                  type="button"
                  onClick={() => onSelectTopic(featuredTopic, 'yes')}
                  className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors whitespace-nowrap"
                >
                  হ্যাঁ · {heroMetrics.yesMultiplier}x রিটার্ন
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTopic(featuredTopic, 'no')}
                  className="py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors whitespace-nowrap"
                >
                  না · {heroMetrics.noMultiplier}x রিটার্ন
                </button>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 tabular-nums">
                <span>মোট পুল {formatBdt(heroMetrics.totalPool)}</span>
                <span>{featuredTopic.yesCount + featuredTopic.noCount} জন অংশগ্রহণকারী</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Full-width 4-column Summary Strip */}
      <section
        aria-label="সারসংক্ষেপ পরিসংখ্যান"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="p-5 border-b border-r lg:border-b-0 border-slate-200">
          <p className="text-xs text-slate-500 mb-1">সর্বমোট পুল ভলিউম</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatBdt(stats.totalPool)}
          </p>
        </div>
        <div className="p-5 border-b lg:border-b-0 lg:border-r border-slate-200">
          <p className="text-xs text-slate-500 mb-1">চলমান টপিক</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {stats.activeCount} টি
          </p>
        </div>
        <div className="p-5 border-r border-slate-200">
          <p className="text-xs text-slate-500 mb-1">মোট অংশগ্রহণ</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatCoins(stats.totalParticipants)}
          </p>
        </div>
        <div className="p-5 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs text-slate-500 mb-1">কয়েনের হার</p>
            <p className="text-2xl font-bold text-[#D12053] font-mono tabular-nums">
              1 = ৳1
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateWallet}
            className="px-3 py-2 text-xs font-semibold text-white bg-[#D12053] hover:bg-[#B51946] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            বিকাশে কিনুন
          </button>
        </div>
      </section>

      {/* Filters & Search Toolbar */}
      <section className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {(['সব', ...TOPIC_CATEGORIES] as const).map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3.5 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex items-center bg-slate-100 p-1 rounded-lg">
              {(
                [
                  { id: 'all', label: 'সব' },
                  { id: 'active', label: 'চলমান' },
                  { id: 'resolved', label: 'ফলাফল' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="topic-search" className="sr-only">
                টপিক খুঁজুন
              </label>
              <input
                id="topic-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="টপিক খুঁজুন..."
                className="w-full sm:w-56 pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>
        </div>

        {/* Topics Grid */}
        {filteredTopics.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <h2 className="text-lg font-semibold text-slate-900 mb-1">
              কোনো টপিক পাওয়া যায়নি
            </h2>
            <p className="text-sm text-slate-500">
              অন্য ক্যাটাগরি নির্বাচন করুন বা সার্চ পরিবর্তন করে দেখুন।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTopics.map((topic) => {
              const metrics = calculatePoolMetrics(
                topic.yesPool,
                topic.noPool,
                topic.commissionPercent,
                topic.customWinnerPoolPercent,
              );
              const countdown = getCountdown(topic.endsAt, nowMs);
              const statusText =
                topic.status === 'resolved'
                  ? topic.winningSide === 'yes'
                    ? 'জয়ী: হ্যাঁ'
                    : 'জয়ী: না'
                  : topic.status === 'cancelled'
                    ? 'বাতিল ও রিফান্ড'
                    : topic.status === 'locked'
                      ? 'লক করা'
                      : countdown.compact;

              return (
                <article
                  key={topic.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTopic(topic)}
                    className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900"
                  >
                    <MediaViewer
                      mediaType={topic.mediaType}
                      mediaUrl={topic.mediaUrl}
                      title={topic.title}
                      aspectClass="aspect-[4/3]"
                      allowVideoPlayback={false}
                    />
                  </button>

                  <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{topic.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{statusText}</span>
                      </div>
                      <h2 className="text-base font-bold text-slate-900 leading-snug line-clamp-2">
                        <button
                          type="button"
                          onClick={() => onSelectTopic(topic)}
                          className="text-left hover:text-slate-700 transition-colors"
                        >
                          {topic.title}
                        </button>
                      </h2>
                    </div>

                    <div className="space-y-4">
                      <PoolSplitBar
                        yesPool={topic.yesPool}
                        noPool={topic.noPool}
                        compact
                      />

                      <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                        <span>পুল {formatBdt(metrics.totalPool)}</span>
                        <span>
                          {topic.fixedEntryCoins > 0
                            ? `নির্ধারিত ${topic.fixedEntryCoins} কয়েন`
                            : `সর্বনিম্ন ${topic.minEntryCoins} কয়েন`}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => onSelectTopic(topic, 'yes')}
                          className="py-2.5 px-3 text-sm font-semibold rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white transition-colors tabular-nums whitespace-nowrap"
                        >
                          হ্যাঁ · {metrics.yesMultiplier}x
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectTopic(topic, 'no')}
                          className="py-2.5 px-3 text-sm font-semibold rounded-lg bg-red-50 text-red-800 hover:bg-red-600 hover:text-white transition-colors tabular-nums whitespace-nowrap"
                        >
                          না · {metrics.noMultiplier}x
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
