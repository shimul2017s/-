import { useState } from 'react';
import { Check, Copy, Wallet } from 'lucide-react';
import type { CoinRequest, PlatformSettings, UserProfile } from '../types';
import {
  formatBdt,
  formatCoins,
  validateBdPhone,
  validateTrxId,
} from '../utils/payout';
import { formatBengaliDate } from '../utils/time';

interface WalletBkashViewProps {
  settings: PlatformSettings;
  userProfile: UserProfile | null;
  requests: CoinRequest[];
  onSignIn: () => void;
  onSubmitRequest: (payload: {
    type: 'deposit' | 'withdraw';
    amount: number;
    coins: number;
    senderPhone: string;
    trxId: string;
    note: string;
  }) => Promise<void>;
}

const DEPOSIT_PRESETS = [100, 250, 500, 1000, 2000, 5000];

export function WalletBkashView({
  settings,
  userProfile,
  requests,
  onSignIn,
  onSubmitRequest,
}: WalletBkashViewProps) {
  const [mode, setMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [coinsInput, setCoinsInput] = useState('500');
  const [phoneInput, setPhoneInput] = useState(userProfile?.phone || '');
  const [trxIdInput, setTrxIdInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const coins = Math.max(0, Math.floor(Number(coinsInput) || 0));
  const bdtAmount = Math.round(coins * settings.coinRateBdt * 100) / 100;

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(settings.bkashNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!userProfile) {
      onSignIn();
      return;
    }

    if (mode === 'deposit') {
      if (coins < settings.minDepositCoins || coins > settings.maxDepositCoins) {
        setError(
          `কয়েন কেনার পরিমাণ ${settings.minDepositCoins} থেকে ${settings.maxDepositCoins} এর মধ্যে হতে হবে।`,
        );
        return;
      }
      if (!validateBdPhone(phoneInput)) {
        setError('সঠিক ১১ ডিজিটের বিকাশ নম্বর দিন (যেমন: 01712345678)।');
        return;
      }
      if (!validateTrxId(trxIdInput)) {
        setError('সঠিক বিকাশ Transaction ID (TrxID) লিখুন।');
        return;
      }
    } else {
      if (coins < settings.minWithdrawCoins) {
        setError(`সর্বনিম্ন ${settings.minWithdrawCoins} কয়েন উইথড্র করা যাবে।`);
        return;
      }
      if (coins > userProfile.coins) {
        setError('আপনার ওয়ালেটে পর্যাপ্ত কয়েন নেই।');
        return;
      }
      if (!validateBdPhone(phoneInput)) {
        setError('সঠিক ১১ ডিজিটের বিকাশ নম্বর দিন যেখানে টাকা নিতে চান।');
        return;
      }
    }

    setSubmitting(true);
    try {
      await onSubmitRequest({
        type: mode,
        amount: bdtAmount,
        coins,
        senderPhone: phoneInput.trim(),
        trxId: mode === 'deposit' ? trxIdInput.trim().toUpperCase() : '',
        note: noteInput.trim(),
      });
      setTrxIdInput('');
      setNoteInput('');
      setSuccess(
        mode === 'deposit'
          ? `আপনার ${formatCoins(coins)} কয়েন (${formatBdt(bdtAmount)}) কেনার বিকাশ অনুরোধ জমা হয়েছে। যাচাই ও অনুমোদনের পর ব্যালেন্সে যোগ হবে।`
          : `আপনার ${formatCoins(coins)} কয়েন (${formatBdt(bdtAmount)}) উইথড্র অনুরোধ জমা হয়েছে।`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'অনুরোধ জমা দিতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            কয়েন ওয়ালেট ও বিকাশ সেন্ড মানি
          </h1>
          <p className="text-sm text-slate-600 mt-1 tabular-nums">
            1 কয়েন = {formatBdt(settings.coinRateBdt)} · বিকাশ সেন্ড মানি করে কয়েন কিনুন বা জিতা কয়েন ক্যাশআউট করুন।
          </p>
        </div>
        {userProfile ? (
          <div className="bg-slate-900 text-white rounded-xl px-6 py-4 flex items-center gap-4">
            <Wallet className="w-6 h-6 text-emerald-400" />
            <div>
              <p className="text-xs text-slate-300">বর্তমান ব্যালেন্স</p>
              <p className="text-2xl font-bold font-mono tabular-nums">
                {formatCoins(userProfile.coins)} কয়েন
              </p>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors"
          >
            ব্যালেন্স দেখতে সাইন ইন করুন
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: bKash Instructions Card */}
        <section className="lg:col-span-5 bg-[#D12053] text-white rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-pink-100">অফিসিয়াল বিকাশ মাধ্যম</p>
              <h2 className="text-2xl font-bold tracking-tight mt-0.5">
                bKash {settings.bkashType}
              </h2>
            </div>
            <span className="font-mono text-xs font-semibold bg-white/15 px-3 py-1 rounded-md tabular-nums">
              1 = ৳{settings.coinRateBdt}
            </span>
          </div>

          <div className="bg-white/10 rounded-xl p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-pink-100 mb-0.5">টাকা পাঠানোর নম্বর</p>
              <p className="text-2xl font-mono font-bold tracking-wide tabular-nums">
                {settings.bkashNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyNumber}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-[#D12053] font-semibold text-xs rounded-lg hover:bg-pink-50 transition-colors shrink-0"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'কপি হয়েছে' : 'কপি করুন'}
            </button>
          </div>

          <div className="space-y-2 text-sm text-pink-50 leading-relaxed whitespace-pre-line border-t border-white/20 pt-5">
            {settings.bkashInstructions}
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-white/20 text-xs text-pink-100 tabular-nums">
            <div>
              <p>সর্বনিম্ন ডিপোজিট</p>
              <p className="text-base font-mono font-bold text-white">
                {formatBdt(settings.minDepositCoins)}
              </p>
            </div>
            <div>
              <p>সর্বনিম্ন উইথড্র</p>
              <p className="text-base font-mono font-bold text-white">
                {formatBdt(settings.minWithdrawCoins)}
              </p>
            </div>
          </div>
        </section>

        {/* Right: Request Form */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => {
                setMode('deposit');
                setError('');
                setSuccess('');
              }}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'deposit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              কয়েন কিনুন (Send Money)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('withdraw');
                setError('');
                setSuccess('');
              }}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'withdraw'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              উইথড্র অনুরোধ
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="wallet-coins"
                  className="text-sm font-medium text-slate-700"
                >
                  {mode === 'deposit' ? 'কত কয়েন কিনবেন?' : 'কত কয়েন উইথড্র করবেন?'}
                </label>
                <span className="text-sm font-mono font-semibold text-[#D12053] tabular-nums">
                  প্রদেয়: {formatBdt(bdtAmount)}
                </span>
              </div>
              <input
                id="wallet-coins"
                type="number"
                min={mode === 'deposit' ? settings.minDepositCoins : settings.minWithdrawCoins}
                max={mode === 'deposit' ? settings.maxDepositCoins : 10000000}
                step={1}
                value={coinsInput}
                onChange={(e) => setCoinsInput(e.target.value)}
                className="w-full px-4 py-3 text-lg font-mono font-bold border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 tabular-nums"
              />
              {mode === 'deposit' && (
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {DEPOSIT_PRESETS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCoinsInput(String(val))}
                      className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg border transition-colors tabular-nums ${
                        coins === val
                          ? 'bg-[#D12053] border-[#D12053] text-white'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {formatCoins(val)} কয়েন
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="bkash-phone"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  {mode === 'deposit'
                    ? 'আপনার বিকাশ নম্বর (যেখান থেকে পাঠিয়েছেন)'
                    : 'আপনার বিকাশ নম্বর (যেখানে টাকা নেবেন)'}
                </label>
                <input
                  id="bkash-phone"
                  type="tel"
                  placeholder="017XXXXXXXX"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="w-full px-4 py-2.5 font-mono text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {mode === 'deposit' && (
                <div>
                  <label
                    htmlFor="bkash-trx"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    বিকাশ Transaction ID (TrxID)
                  </label>
                  <input
                    id="bkash-trx"
                    type="text"
                    placeholder="যেমন: BI92K8F4A1"
                    value={trxIdInput}
                    onChange={(e) => setTrxIdInput(e.target.value.toUpperCase())}
                    className="w-full px-4 py-2.5 font-mono text-sm uppercase border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="wallet-note"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                অতিরিক্ত নোট (ঐচ্ছিক)
              </label>
              <input
                id="wallet-note"
                type="text"
                maxLength={250}
                placeholder="প্রয়োজনে কোনো বার্তা লিখুন"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="w-full px-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
              >
                {error}
              </div>
            )}
            {success && (
              <div
                role="status"
                className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800"
              >
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-5 rounded-xl bg-[#D12053] hover:bg-[#B51946] text-white font-bold text-base transition-colors disabled:opacity-50"
            >
              {!userProfile
                ? 'সাইন ইন করে অনুরোধ জমা দিন'
                : submitting
                  ? 'জমা হচ্ছে...'
                  : mode === 'deposit'
                    ? `বিকাশ অনুরোধ জমা দিন (${formatBdt(bdtAmount)})`
                    : `উইথড্র অনুরোধ জমা দিন (${formatBdt(bdtAmount)})`}
            </button>
          </form>
        </section>
      </div>

      {/* Request History */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">আমার বিকাশ লেনদেনের ইতিহাস</h2>
        </div>

        {!userProfile ? (
          <div className="p-10 text-center text-sm text-slate-500">
            আপনার বিকাশ অনুরোধগুলো দেখতে সাইন ইন করুন।
          </div>
        ) : requests.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            এখনো কোনো ডিপোজিট বা উইথড্র অনুরোধ জমা দেওয়া হয়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="text-left px-6 py-3 font-medium">ধরন</th>
                  <th className="text-left px-4 py-3 font-medium">নম্বর</th>
                  <th className="text-left px-4 py-3 font-medium">TrxID</th>
                  <th className="text-right px-4 py-3 font-medium">কয়েন / টাকা</th>
                  <th className="text-right px-4 py-3 font-medium">অবস্থা</th>
                  <th className="text-left px-6 py-3 font-medium">মন্তব্য</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {requests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">
                      {req.type === 'deposit' ? 'কয়েন ক্রয়' : 'উইথড্র'}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-600">
                      {req.senderPhone}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-700">
                      {req.trxId || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900">
                      {formatCoins(req.coins)} ({formatBdt(req.amount)})
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium">
                      <span
                        className={
                          req.status === 'approved'
                            ? 'text-emerald-700'
                            : req.status === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }
                      >
                        {req.status === 'approved'
                          ? 'অনুমোদিত'
                          : req.status === 'rejected'
                            ? 'বাতিল'
                            : 'অপেক্ষমাণ'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-500 max-w-xs truncate">
                      {req.adminNote ||
                        (req.createdAt && typeof req.createdAt === 'string'
                          ? formatBengaliDate(req.createdAt)
                          : '—')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
