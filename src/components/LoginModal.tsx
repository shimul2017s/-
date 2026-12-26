import { useEffect, useState } from 'react';
import { ArrowRight, LogOut, ShieldCheck, X } from 'lucide-react';
import type { UserProfile } from '../types';
import { BOOTSTRAP_ADMIN_EMAIL, formatBdt } from '../utils/payout';

interface LoginModalProps {
  open: boolean;
  adminPortal?: boolean;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  authError: string;
  onClose: () => void;
  onGoogleSignIn: (mode: 'player' | 'admin') => Promise<boolean>;
  onSignOut: () => Promise<void>;
  onNavigateWallet: () => void;
}

export function LoginModal({
  open,
  adminPortal = false,
  userProfile,
  isAdmin,
  authError,
  onClose,
  onGoogleSignIn,
  onSignOut,
  onNavigateWallet,
}: LoginModalProps) {
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const mode = adminPortal ? 'admin' : 'player';

  const handleLoginClick = async () => {
    setSubmitting(true);
    try {
      const ok = await onGoogleSignIn(mode);
      if (ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden text-left">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h2 id="login-modal-title" className="text-xl font-bold text-slate-900">
              {userProfile
                ? 'আমার অ্যাকাউন্ট'
                : adminPortal
                  ? 'অ্যাডমিন লগইন'
                  : 'লগইন প্যানেল'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              হ্যাঁ-না এরিনা · নিরাপদ গুগল অথেনটিকেশন
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="লগইন প্যানেল বন্ধ করুন"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {userProfile ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3.5 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                {userProfile.photoURL ? (
                  <img
                    src={userProfile.photoURL}
                    alt={userProfile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-lg shrink-0">
                    {userProfile.displayName.slice(0, 1)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900 truncate">
                    {userProfile.displayName}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{userProfile.email}</p>
                  <p className="text-xs font-semibold text-emerald-700 mt-0.5 tabular-nums">
                    {adminPortal && isAdmin ? 'অ্যাডমিন অ্যাকাউন্ট' : `ব্যালেন্স ${formatBdt(userProfile.coins)}`}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {!adminPortal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateWallet();
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold flex items-center justify-between transition-colors"
                  >
                    <span>কয়েন ওয়ালেট ও বিকাশ</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await onSignOut();
                    onClose();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  সাইন আউট করুন
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600 leading-relaxed space-y-1.5">
                {adminPortal ? (
                  <>
                    <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      অ্যাডমিন এক্সেস
                    </p>
                    <p className="text-xs">
                      শুধুমাত্র অনুমোদিত অ্যাডমিন গুগল অ্যাকাউন্ট (
                      <span className="font-mono font-semibold text-slate-900">
                        {BOOTSTRAP_ADMIN_EMAIL}
                      </span>
                      ) দিয়ে সাইন ইন করে সবকিছু কন্ট্রোল করতে পারবেন।
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-slate-900">
                      খেলোয়াড় হিসেবে লগইন করুন
                    </p>
                    <p className="text-xs">
                      হ্যাঁ/না গেমে অংশগ্রহণ করতে, বিকাশ সেন্ড মানি দিয়ে কয়েন কিনতে এবং আপনার ফলাফল দেখতে যেকোনো গুগল অ্যাকাউন্ট দিয়ে সাইন ইন করুন।
                    </p>
                  </>
                )}
              </div>

              {authError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 leading-relaxed"
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleLoginClick()}
                className="w-full py-3.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
              >
                <svg
                  className="w-5 h-5 shrink-0"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.2-1.4 3.6-5.5 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z"
                  />
                  <path
                    fill="#4285F4"
                    d="M21.3 12.3c0-.6-.1-1.1-.2-1.6H12v3.4h5.3c-.3 1.3-1.1 2.4-2.2 3.1l3.3 2.6c1.9-1.8 2.9-4.4 2.9-7.5z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M6.5 14.4c-.3-.8-.5-1.6-.5-2.4s.2-1.7.5-2.4L3.2 7C2.6 8.5 2.2 10.2 2.2 12s.4 3.5 1 5l3.3-2.6z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 21.8c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2L3 16.2c1.7 3.3 5.1 5.6 9 5.6z"
                  />
                </svg>
                <span>
                  {submitting
                    ? 'সাইন ইন চলছে...'
                    : adminPortal
                      ? 'গুগল দিয়ে অ্যাডমিন সাইন ইন'
                      : 'গুগল দিয়ে সাইন ইন করুন'}
                </span>
              </button>

              <p className="text-center text-xs text-slate-500">
                পপআপ ব্লক হলে ব্রাউজার থেকে পপআপ অনুমতি দিন অথবা লিংকটি Safari / Chrome-এ খুলুন।
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
