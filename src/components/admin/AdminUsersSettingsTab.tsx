import { useState } from 'react';
import { ShieldCheck, ShieldOff } from 'lucide-react';
import type {
  AuditLog,
  BkashAccountType,
  PlatformSettings,
  UserProfile,
} from '../../types';
import { formatBdt, formatCoins, validateBdPhone } from '../../utils/payout';

interface AdminUsersTabProps {
  users: UserProfile[];
  currentAdminUid: string;
  onAdjustCoins: (uid: string, name: string, delta: number, reason: string) => Promise<void>;
  onSetAdmin: (uid: string, email: string, grant: boolean) => Promise<void>;
}

export function AdminUsersTab({
  users,
  currentAdminUid,
  onAdjustCoins,
  onSetAdmin,
}: AdminUsersTabProps) {
  const [deltas, setDeltas] = useState<Record<string, string>>({});
  const [busyUid, setBusyUid] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleAdjust = async (user: UserProfile, sign: 1 | -1) => {
    const val = Math.abs(Number(deltas[user.uid]) || 0);
    if (val <= 0) {
      setErr('কয়েনের সঠিক সংখ্যা দিন।');
      return;
    }
    setBusyUid(user.uid);
    setErr('');
    setMsg('');
    try {
      await onAdjustCoins(
        user.uid,
        user.displayName,
        sign * val,
        sign === 1 ? 'অ্যাডমিন বোনাস / সমন্বয়' : 'অ্যাডমিন কর্তন',
      );
      setDeltas((prev) => ({ ...prev, [user.uid]: '' }));
      setMsg(`${user.displayName} এর ব্যালেন্স সফলভাবে আপডেট হয়েছে।`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'ব্যালেন্স আপডেটে সমস্যা।');
    } finally {
      setBusyUid('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">ব্যবহারকারী ও কয়েন নিয়ন্ত্রণ</h2>
        <p className="text-sm text-slate-600">
          সকল নিবন্ধিত ব্যবহারকারীর কয়েন ব্যালেন্স সমন্বয় করুন অথবা অ্যাডমিন অ্যাক্সেস প্রদান/বাতিল করুন।
        </p>
      </div>

      {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}
      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{msg}</div>}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {users.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            কোনো ব্যবহারকারী পাওয়া যায়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="text-left px-5 py-3 font-medium">নাম ও ইমেইল</th>
                  <th className="text-left px-3 py-3 font-medium">ভূমিকা</th>
                  <th className="text-right px-3 py-3 font-medium">ব্যালেন্স</th>
                  <th className="text-right px-3 py-3 font-medium">মোট ডিপোজিট</th>
                  <th className="text-right px-5 py-3 font-medium">কয়েন সমন্বয়</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {users.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900">{u.displayName}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold">
                      <span className={u.role === 'admin' ? 'text-slate-900' : 'text-slate-500'}>
                        {u.role === 'admin' ? 'অ্যাডমিন' : 'খেলোয়াড়'}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-slate-900">
                      {formatCoins(u.coins)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-600">
                      {formatBdt(u.totalDeposited)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          placeholder="কয়েন"
                          value={deltas[u.uid] || ''}
                          onChange={(e) =>
                            setDeltas((prev) => ({ ...prev, [u.uid]: e.target.value }))
                          }
                          className="w-20 px-2 py-1 text-xs font-mono border border-slate-300 rounded"
                        />
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => void handleAdjust(u, 1)}
                          className="px-2 py-1 text-xs font-bold bg-emerald-600 text-white rounded hover:bg-emerald-700"
                        >
                          +যোগ
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => void handleAdjust(u, -1)}
                          className="px-2 py-1 text-xs font-bold bg-red-600 text-white rounded hover:bg-red-700"
                        >
                          -বাদ
                        </button>
                        {u.uid !== currentAdminUid && (
                          <button
                            type="button"
                            onClick={() =>
                              void onSetAdmin(u.uid, u.email, u.role !== 'admin')
                            }
                            aria-label={u.role === 'admin' ? 'অ্যাডমিন বাদ দিন' : 'অ্যাডমিন বানান'}
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
                          >
                            {u.role === 'admin' ? (
                              <ShieldOff className="w-4 h-4 text-red-600" />
                            ) : (
                              <ShieldCheck className="w-4 h-4 text-emerald-700" />
                            )}
                          </button>
                        )}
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

interface AdminSettingsTabProps {
  settings: PlatformSettings;
  logs: AuditLog[];
  onSaveSettings: (
    next: Omit<PlatformSettings, 'updatedAt' | 'updatedBy'>,
  ) => Promise<void>;
}

export function AdminSettingsTab({
  settings,
  logs,
  onSaveSettings,
}: AdminSettingsTabProps) {
  const [bkashNumber, setBkashNumber] = useState(settings.bkashNumber);
  const [bkashType, setBkashType] = useState<BkashAccountType>(settings.bkashType);
  const [bkashInstructions, setBkashInstructions] = useState(settings.bkashInstructions);
  const [coinRateBdt, setCoinRateBdt] = useState(settings.coinRateBdt);
  const [defaultCommissionPercent, setDefaultCommissionPercent] = useState(
    settings.defaultCommissionPercent,
  );
  const [minDepositCoins, setMinDepositCoins] = useState(settings.minDepositCoins);
  const [maxDepositCoins, setMaxDepositCoins] = useState(settings.maxDepositCoins);
  const [minWithdrawCoins, setMinWithdrawCoins] = useState(settings.minWithdrawCoins);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!validateBdPhone(bkashNumber)) {
      setError('সঠিক ১১ ডিজিটের বিকাশ নম্বর দিন (যেমন: 01712345678)।');
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings({
        bkashNumber: bkashNumber.trim(),
        bkashType,
        bkashInstructions: bkashInstructions.trim(),
        coinRateBdt: Number(coinRateBdt) || 1,
        defaultCommissionPercent: Math.max(0, Math.min(50, defaultCommissionPercent)),
        minDepositCoins: Math.max(1, minDepositCoins),
        maxDepositCoins: Math.max(minDepositCoins, maxDepositCoins),
        minWithdrawCoins: Math.max(1, minWithdrawCoins),
        appName: settings.appName || 'হ্যাঁ-না এরিনা',
      });
      setSuccess('প্ল্যাটফর্ম ও বিকাশ সেটিংস সফলভাবে সংরক্ষিত হয়েছে।');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'সেটিংস সংরক্ষণে সমস্যা হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
      >
        <div>
          <h2 className="text-xl font-bold text-slate-900">বিকাশ ও কমিশন সেটিংস</h2>
          <p className="text-sm text-slate-600">
            কয়েন কেনার বিকাশ সেন্ড মানি নম্বর, নির্দেশনা, কয়েন রেট এবং ডিফল্ট কমিশন শতাংশ আপডেট করুন।
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="s-bkash" className="block text-sm font-medium text-slate-700 mb-1">
              বিকাশ সেন্ড মানি নম্বর
            </label>
            <input
              id="s-bkash"
              type="tel"
              value={bkashNumber}
              onChange={(e) => setBkashNumber(e.target.value)}
              className="w-full px-3.5 py-2.5 font-mono text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="s-bkash-type" className="block text-sm font-medium text-slate-700 mb-1">
              বিকাশ অ্যাকাউন্টের ধরন
            </label>
            <select
              id="s-bkash-type"
              value={bkashType}
              onChange={(e) => setBkashType(e.target.value as BkashAccountType)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Send Money (Personal)">Send Money (Personal)</option>
              <option value="Payment (Merchant)">Payment (Merchant)</option>
              <option value="Cash Out (Agent)">Cash Out (Agent)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="s-instr" className="block text-sm font-medium text-slate-700 mb-1">
            বিকাশ পেমেন্ট নির্দেশনা
          </label>
          <textarea
            id="s-instr"
            rows={4}
            maxLength={1000}
            value={bkashInstructions}
            onChange={(e) => setBkashInstructions(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label htmlFor="s-rate" className="block text-xs font-medium text-slate-600 mb-1">
              ১ কয়েন = কত টাকা
            </label>
            <input
              id="s-rate"
              type="number"
              step="0.5"
              min="0.5"
              value={coinRateBdt}
              onChange={(e) => setCoinRateBdt(Number(e.target.value) || 1)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="s-def-comm" className="block text-xs font-medium text-slate-600 mb-1">
              ডিফল্ট কমিশন (%)
            </label>
            <input
              id="s-def-comm"
              type="number"
              min={0}
              max={50}
              value={defaultCommissionPercent}
              onChange={(e) => setDefaultCommissionPercent(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="s-min-dep" className="block text-xs font-medium text-slate-600 mb-1">
              সর্বনিম্ন ডিপোজিট
            </label>
            <input
              id="s-min-dep"
              type="number"
              min={1}
              value={minDepositCoins}
              onChange={(e) => setMinDepositCoins(Number(e.target.value) || 1)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="s-max-dep" className="block text-xs font-medium text-slate-600 mb-1">
              সর্বোচ্চ ডিপোজিট
            </label>
            <input
              id="s-max-dep"
              type="number"
              min={1}
              value={maxDepositCoins}
              onChange={(e) => setMaxDepositCoins(Number(e.target.value) || 1000)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="s-min-wd" className="block text-xs font-medium text-slate-600 mb-1">
              সর্বনিম্ন উইথড্র
            </label>
            <input
              id="s-min-wd"
              type="number"
              min={1}
              value={minWithdrawCoins}
              onChange={(e) => setMinWithdrawCoins(Number(e.target.value) || 1)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}
        {success && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{success}</div>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? 'সংরক্ষণ হচ্ছে...' : 'সেটিংস সংরক্ষণ করুন'}
          </button>
        </div>
      </form>

      {/* Audit Log Ledger */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">অ্যাডমিন অ্যাক্টিভিটি ও কমিশন লগ</h3>
        </div>
        {logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            এখনো কোনো লগ রেকর্ড তৈরি হয়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="text-left px-5 py-3 font-medium">কার্যক্রম</th>
                  <th className="text-left px-4 py-3 font-medium">বিস্তারিত</th>
                  <th className="text-right px-4 py-3 font-medium">পরিমাণ</th>
                  <th className="text-left px-5 py-3 font-medium">অ্যাডমিন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{log.summary}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {log.amount > 0 ? formatBdt(log.amount) : '—'}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {log.actorName}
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
