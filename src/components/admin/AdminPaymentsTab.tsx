import { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { CoinRequest } from '../../types';
import { formatBdt, formatCoins } from '../../utils/payout';

interface AdminPaymentsTabProps {
  requests: CoinRequest[];
  onReview: (
    request: CoinRequest,
    decision: 'approved' | 'rejected',
    adminNote: string,
  ) => Promise<void>;
}

export function AdminPaymentsTab({ requests, onReview }: AdminPaymentsTabProps) {
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const filtered = useMemo(() => {
    if (filter === 'all') return requests;
    return requests.filter((r) => r.status === filter);
  }, [requests, filter]);

  const handleAction = async (
    req: CoinRequest,
    decision: 'approved' | 'rejected',
  ) => {
    setBusyId(req.id);
    setError('');
    setSuccess('');
    try {
      await onReview(req, decision, notes[req.id] || '');
      setSuccess(
        decision === 'approved'
          ? `${req.userName} এর ${formatCoins(req.coins)} কয়েন অনুরোধ অনুমোদিত হয়েছে।`
          : `${req.userName} এর অনুরোধ বাতিল করা হয়েছে।`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'অনুরোধ পর্যালোচনায় ত্রুটি।');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">বিকাশ সেন্ড মানি ও উইথড্র অনুমোদন</h2>
          <p className="text-sm text-slate-600">
            TrxID যাচাই করে অনুমোদন দিন। অনুমোদন দিলেই ব্যবহারকারীর ওয়ালেটে কয়েন স্বয়ংক্রিয়ভাবে যোগ বা সমন্বয় হবে।
          </p>
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
          {(
            [
              { id: 'pending', label: 'অপেক্ষমাণ' },
              { id: 'approved', label: 'অনুমোদিত' },
              { id: 'rejected', label: 'বাতিল' },
              { id: 'all', label: 'সব' },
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
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div role="status" className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {success}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            এই বিভাগে কোনো বিকাশ অনুরোধ নেই।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="text-left px-5 py-3 font-medium">ব্যবহারকারী</th>
                  <th className="text-left px-3 py-3 font-medium">ধরন</th>
                  <th className="text-left px-3 py-3 font-medium">বিকাশ নম্বর</th>
                  <th className="text-left px-3 py-3 font-medium">TrxID</th>
                  <th className="text-right px-3 py-3 font-medium">পরিমাণ</th>
                  <th className="text-left px-3 py-3 font-medium">নোট</th>
                  <th className="text-right px-5 py-3 font-medium">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filtered.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-semibold text-slate-900">
                      {req.userName}
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold">
                      <span className={req.type === 'deposit' ? 'text-[#D12053]' : 'text-slate-700'}>
                        {req.type === 'deposit' ? 'কয়েন ক্রয়' : 'উইথড্র'}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-slate-700">
                      {req.senderPhone}
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold text-slate-900">
                      {req.trxId || '—'}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      {formatCoins(req.coins)} ({formatBdt(req.amount)})
                    </td>
                    <td className="px-3 py-3">
                      {req.status === 'pending' ? (
                        <input
                          type="text"
                          placeholder="নোট লিখুন..."
                          value={notes[req.id] || ''}
                          onChange={(e) =>
                            setNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          className="w-36 px-2.5 py-1 text-xs border border-slate-300 rounded-lg"
                        />
                      ) : (
                        <span className="text-xs text-slate-500">{req.adminNote || '—'}</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {req.status === 'pending' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => void handleAction(req, 'approved')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            অনুমোদন
                          </button>
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => void handleAction(req, 'rejected')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            বাতিল
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`text-xs font-semibold ${
                            req.status === 'approved' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {req.status === 'approved' ? 'অনুমোদিত' : 'বাতিল'}
                        </span>
                      )}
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
