import { useState } from 'react';
import { Lock, Pencil, Plus, Trash2, Unlock, Upload, X } from 'lucide-react';
import type {
  DurationUnit,
  PlatformSettings,
  Topic,
  TopicCategory,
  TopicMediaType,
  TopicStatus,
  UserProfile,
} from '../../types';
import { TOPIC_CATEGORIES } from '../../types';
import { compressImageFileToDataUrl } from '../../utils/media';
import { formatBdt } from '../../utils/payout';
import { computeEndsAtIso, formatBengaliDate, formatDurationLabel } from '../../utils/time';
import { MediaViewer } from '../MediaViewer';

interface AdminTopicsTabProps {
  topics: Topic[];
  settings: PlatformSettings;
  adminUser: UserProfile;
  onSaveTopic: (
    data: Omit<
      Topic,
      | 'id'
      | 'createdAt'
      | 'updatedAt'
      | 'createdBy'
      | 'lastWagerId'
      | 'totalCommissionTaken'
      | 'totalPaidOut'
      | 'resolvedAt'
      | 'winningSide'
    > & { id?: string; existing?: Topic },
  ) => Promise<void>;
  onToggleLock: (topic: Topic, nextStatus: TopicStatus) => Promise<void>;
  onDelete: (topic: Topic) => Promise<void>;
  onGoSettle: (topicId: string) => void;
}

export function AdminTopicsTab({
  topics,
  settings,
  onSaveTopic,
  onToggleLock,
  onDelete,
  onGoSettle,
}: AdminTopicsTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Topic | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TopicCategory>('খেলাধুলা');
  const [mediaType, setMediaType] = useState<TopicMediaType>('image');
  const [mediaUrl, setMediaUrl] = useState('');
  const [durationValue, setDurationValue] = useState(7);
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('days');
  const [customDate, setCustomDate] = useState('');
  const [minEntryCoins, setMinEntryCoins] = useState(50);
  const [maxEntryCoins, setMaxEntryCoins] = useState(25000);
  const [fixedEntryCoins, setFixedEntryCoins] = useState(0);
  const [commissionPercent, setCommissionPercent] = useState(
    settings.defaultCommissionPercent,
  );
  const [customWinnerPoolPercent, setCustomWinnerPoolPercent] = useState(0);
  const [featured, setFeatured] = useState(false);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const resetForm = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory('খেলাধুলা');
    setMediaType('image');
    setMediaUrl('');
    setDurationValue(7);
    setDurationUnit('days');
    setCustomDate('');
    setMinEntryCoins(50);
    setMaxEntryCoins(25000);
    setFixedEntryCoins(0);
    setCommissionPercent(settings.defaultCommissionPercent);
    setCustomWinnerPoolPercent(0);
    setFeatured(false);
    setError('');
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (topic: Topic) => {
    setEditing(topic);
    setTitle(topic.title);
    setDescription(topic.description);
    setCategory(topic.category);
    setMediaType(topic.mediaType);
    setMediaUrl(topic.mediaUrl);
    setDurationValue(topic.durationValue);
    setDurationUnit(topic.durationUnit);
    setCustomDate(topic.endsAt.slice(0, 10));
    setMinEntryCoins(topic.minEntryCoins);
    setMaxEntryCoins(topic.maxEntryCoins);
    setFixedEntryCoins(topic.fixedEntryCoins);
    setCommissionPercent(topic.commissionPercent);
    setCustomWinnerPoolPercent(topic.customWinnerPoolPercent);
    setFeatured(topic.featured);
    setError('');
    setFormOpen(true);
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setMediaType('image');
      setMediaUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ছবি আপলোড করতে সমস্যা হয়েছে।');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');

    if (title.trim().length < 3) {
      setError('টপিকের শিরোনাম কমপক্ষে ৩ অক্ষরের হতে হবে।');
      return;
    }
    if (maxEntryCoins < minEntryCoins) {
      setError('সর্বোচ্চ কয়েন সর্বনিম্ন কয়েনের চেয়ে কম হতে পারবে না।');
      return;
    }

    const { endsAt, effectiveDays } = computeEndsAtIso(
      durationValue,
      durationUnit,
      customDate ? `${customDate}T23:59:59.000Z` : undefined,
    );

    setSaving(true);
    try {
      await onSaveTopic({
        id: editing?.id,
        existing: editing || undefined,
        title: title.trim(),
        description: description.trim(),
        category,
        mediaType,
        mediaUrl: mediaUrl.trim(),
        durationValue: durationUnit === 'custom' ? effectiveDays : durationValue,
        durationUnit,
        endsAt,
        minEntryCoins,
        maxEntryCoins,
        fixedEntryCoins,
        commissionPercent,
        customWinnerPoolPercent,
        yesPool: editing?.yesPool || 0,
        noPool: editing?.noPool || 0,
        yesCount: editing?.yesCount || 0,
        noCount: editing?.noCount || 0,
        status: editing?.status || 'active',
        featured,
      });
      setStatusMsg(editing ? 'টপিক সফলভাবে আপডেট হয়েছে।' : 'নতুন টপিক সফলভাবে তৈরি হয়েছে।');
      setFormOpen(false);
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'টপিক সংরক্ষণ করতে সমস্যা হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">টপিক ও মিডিয়া ব্যবস্থাপনা</h2>
          <p className="text-sm text-slate-600">
            নিজের টপিক, ছবি বা ভিডিও, সময়সীমা (দিন/মাস/বছর) এবং কমিশন শতাংশ নির্ধারণ করুন।
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors"
        >
          <Plus className="w-4 h-4" />
          নতুন টপিক তৈরি করুন
        </button>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800"
        >
          {statusMsg}
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <h3 className="text-lg font-bold text-slate-900">
              {editing ? 'টপিক সম্পাদনা' : 'নতুন হ্যাঁ/না টপিক তৈরি করুন'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="ফর্ম বন্ধ করুন"
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div>
                <label htmlFor="t-title" className="block text-sm font-medium text-slate-700 mb-1">
                  টপিকের প্রশ্ন / শিরোনাম
                </label>
                <input
                  id="t-title"
                  type="text"
                  required
                  maxLength={160}
                  placeholder="যেমন: আগামী ম্যাচে বাংলাদেশ কি জিতবে?"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label htmlFor="t-desc" className="block text-sm font-medium text-slate-700 mb-1">
                  বিস্তারিত বিবরণ ও ফলাফল নির্ধারণের নিয়ম
                </label>
                <textarea
                  id="t-desc"
                  rows={3}
                  maxLength={2000}
                  placeholder="ফলাফল কোন অফিসিয়াল তথ্যের ভিত্তিতে নির্ধারিত হবে তা লিখুন..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="t-cat" className="block text-sm font-medium text-slate-700 mb-1">
                    ক্যাটাগরি
                  </label>
                  <select
                    id="t-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TopicCategory)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {TOPIC_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="t-media-type" className="block text-sm font-medium text-slate-700 mb-1">
                    মিডিয়ার ধরন (ছবি / ভিডিও)
                  </label>
                  <select
                    id="t-media-type"
                    value={mediaType}
                    onChange={(e) => setMediaType(e.target.value as TopicMediaType)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <option value="image">ছবি (Image)</option>
                    <option value="video">ভিডিও (YouTube বা MP4 লিংক)</option>
                    <option value="none">কোনো মিডিয়া নয়</option>
                  </select>
                </div>
              </div>

              {mediaType !== 'none' && (
                <div className="space-y-2">
                  <label htmlFor="t-media-url" className="block text-sm font-medium text-slate-700">
                    {mediaType === 'image'
                      ? 'ছবির লিংক দিন অথবা কম্পিউটার/ফোন থেকে আপলোড করুন'
                      : 'ভিডিও লিংক (YouTube বা .mp4)'}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="t-media-url"
                      type="text"
                      placeholder={
                        mediaType === 'image'
                          ? 'https://... অথবা আপলোড করুন'
                          : 'https://www.youtube.com/watch?v=... বা .mp4'
                      }
                      value={mediaUrl}
                      onChange={(e) => setMediaUrl(e.target.value)}
                      className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                    {mediaType === 'image' && (
                      <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-medium rounded-lg cursor-pointer shrink-0">
                        <Upload className="w-4 h-4" />
                        {uploading ? 'প্রসেস হচ্ছে...' : 'ছবি আপলোড'}
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={handleImageFileUpload}
                        />
                      </label>
                    )}
                  </div>
                </div>
              )}

              {/* Duration Controls: Days / Months / Years / Custom */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label htmlFor="t-dur-unit" className="block text-sm font-medium text-slate-700 mb-1">
                    সময়সীমার একক
                  </label>
                  <select
                    id="t-dur-unit"
                    value={durationUnit}
                    onChange={(e) => setDurationUnit(e.target.value as DurationUnit)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <option value="days">দিন (Days)</option>
                    <option value="months">মাস (Months)</option>
                    <option value="years">বছর (Years)</option>
                    <option value="custom">নির্দিষ্ট তারিখ</option>
                  </select>
                </div>

                {durationUnit === 'custom' ? (
                  <div className="sm:col-span-2">
                    <label htmlFor="t-custom-date" className="block text-sm font-medium text-slate-700 mb-1">
                      শেষ হওয়ার তারিখ নির্বাচন করুন
                    </label>
                    <input
                      id="t-custom-date"
                      type="date"
                      required
                      value={customDate}
                      onChange={(e) => setCustomDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                ) : (
                  <div className="sm:col-span-2">
                    <label htmlFor="t-dur-val" className="block text-sm font-medium text-slate-700 mb-1">
                      কত {durationUnit === 'days' ? 'দিন' : durationUnit === 'months' ? 'মাস' : 'বছর'} চলবে?
                    </label>
                    <input
                      id="t-dur-val"
                      type="number"
                      min={1}
                      max={3650}
                      value={durationValue}
                      onChange={(e) => setDurationValue(Number(e.target.value) || 1)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                )}
              </div>

              {/* Entry Coins & Commission */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label htmlFor="t-min" className="block text-xs font-medium text-slate-600 mb-1">
                    সর্বনিম্ন কয়েন
                  </label>
                  <input
                    id="t-min"
                    type="number"
                    min={1}
                    value={minEntryCoins}
                    onChange={(e) => setMinEntryCoins(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="t-max" className="block text-xs font-medium text-slate-600 mb-1">
                    সর্বোচ্চ কয়েন
                  </label>
                  <input
                    id="t-max"
                    type="number"
                    min={1}
                    value={maxEntryCoins}
                    onChange={(e) => setMaxEntryCoins(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="t-fixed" className="block text-xs font-medium text-slate-600 mb-1">
                    ফিক্সড এন্ট্রি (০ = মুক্ত)
                  </label>
                  <input
                    id="t-fixed"
                    type="number"
                    min={0}
                    value={fixedEntryCoins}
                    onChange={(e) => setFixedEntryCoins(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label htmlFor="t-comm" className="block text-xs font-medium text-slate-600 mb-1">
                    অ্যাডমিন কমিশন: <strong className="font-mono text-slate-900">{commissionPercent}%</strong>
                  </label>
                  <input
                    id="t-comm"
                    type="range"
                    min={0}
                    max={50}
                    step={1}
                    value={commissionPercent}
                    onChange={(e) => setCommissionPercent(Number(e.target.value))}
                    className="w-full accent-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="t-override-split" className="block text-xs font-medium text-slate-600 mb-1">
                    কাস্টম জয়ী পক্ষের অংশ % (০ = স্বয়ংক্রিয় {100 - commissionPercent}%)
                  </label>
                  <input
                    id="t-override-split"
                    type="number"
                    min={0}
                    max={100}
                    value={customWinnerPoolPercent}
                    onChange={(e) =>
                      setCustomWinnerPoolPercent(
                        Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="rounded border-slate-300 accent-slate-900"
                />
                হোম পেজের প্রধান (Featured) ব্যানারে দেখান
              </label>
            </div>

            {/* Live Media Preview */}
            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-medium text-slate-500">মিডিয়া প্রিভিউ</p>
              <div className="rounded-xl overflow-hidden border border-slate-200">
                <MediaViewer
                  mediaType={mediaType}
                  mediaUrl={mediaUrl}
                  title={title || 'টপিক প্রিভিউ'}
                  aspectClass="aspect-video"
                  allowVideoPlayback
                />
              </div>
              <p className="text-xs text-slate-500">
                বড় ভিডিওর জন্য YouTube লিংক অথবা সরাসরি .mp4 লিংক দিন। আপলোড করা ছবি স্বয়ংক্রিয়ভাবে কম্প্রেস করে সংরক্ষিত হবে।
              </p>
            </div>
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-6 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : editing ? 'পরিবর্তন সংরক্ষণ করুন' : 'টপিক প্রকাশ করুন'}
            </button>
          </div>
        </form>
      )}

      {/* Topics Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {topics.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            কোনো টপিক নেই। উপরের বাটনে ক্লিক করে নতুন টপিক তৈরি করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="text-left px-5 py-3 font-medium">টপিক</th>
                  <th className="text-left px-3 py-3 font-medium">মেয়াদ</th>
                  <th className="text-right px-3 py-3 font-medium">হ্যাঁ পুল</th>
                  <th className="text-right px-3 py-3 font-medium">না পুল</th>
                  <th className="text-right px-3 py-3 font-medium">কমিশন</th>
                  <th className="text-left px-3 py-3 font-medium">অবস্থা</th>
                  <th className="text-right px-5 py-3 font-medium">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {topics.map((topic) => (
                  <tr key={topic.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 max-w-xs">
                      <p className="font-semibold text-slate-900 line-clamp-1">
                        {topic.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {topic.category} · {topic.mediaType === 'video' ? 'ভিডিও' : topic.mediaType === 'image' ? 'ছবি' : 'টেক্সট'}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">
                      <p>{formatDurationLabel(topic.durationValue, topic.durationUnit)}</p>
                      <p className="text-slate-400">{formatBengaliDate(topic.endsAt)}</p>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-emerald-700 font-semibold whitespace-nowrap">
                      {formatBdt(topic.yesPool)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-red-700 font-semibold whitespace-nowrap">
                      {formatBdt(topic.noPool)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-700 whitespace-nowrap">
                      {topic.commissionPercent}%
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          topic.status === 'active'
                            ? 'text-emerald-700'
                            : topic.status === 'resolved'
                              ? 'text-slate-900'
                              : topic.status === 'cancelled'
                                ? 'text-red-700'
                                : 'text-amber-700'
                        }
                      >
                        {topic.status === 'active'
                          ? 'চলমান'
                          : topic.status === 'locked'
                            ? 'লক'
                            : topic.status === 'cancelled'
                              ? 'বাতিল'
                              : `জয়ী: ${topic.winningSide === 'yes' ? 'হ্যাঁ' : 'না'}`}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {topic.status !== 'resolved' && topic.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => onGoSettle(topic.id)}
                            className="px-2.5 py-1 text-xs font-semibold bg-slate-900 text-white rounded hover:bg-slate-800 whitespace-nowrap"
                          >
                            ফলাফল
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(topic)}
                          aria-label={`সম্পাদনা ${topic.title}`}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {(topic.status === 'active' || topic.status === 'locked') && (
                          <button
                            type="button"
                            onClick={() =>
                              void onToggleLock(
                                topic,
                                topic.status === 'active' ? 'locked' : 'active',
                              )
                            }
                            aria-label={
                              topic.status === 'active' ? 'টপিক লক করুন' : 'টপিক চালু করুন'
                            }
                            className="p-1.5 text-amber-700 hover:bg-amber-50 rounded"
                          >
                            {topic.status === 'active' ? (
                              <Lock className="w-4 h-4" />
                            ) : (
                              <Unlock className="w-4 h-4" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDelete(topic)}
                          aria-label={`মুছে ফেলুন ${topic.title}`}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
