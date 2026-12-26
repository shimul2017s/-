/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from './lib/firebase';
import { createSeedTopics, DEFAULT_SETTINGS } from './data/seedTopics';
import {
  ensureUserProfile,
  placeWager,
  subscribeSettings,
  subscribeTopics,
  subscribeUserCoinRequests,
  subscribeUserProfile,
  subscribeUserWagers,
  submitCoinRequest,
} from './services/firestoreService';
import type {
  AppView,
  CoinRequest,
  PlatformSettings,
  PredictionSide,
  Topic,
  UserProfile,
  Wager,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/TopBar';
import { ArenaView } from './components/ArenaView';
import { TopicDetailView } from './components/TopicDetailView';
import { WalletBkashView } from './components/WalletBkashView';
import { MyActivityView } from './components/MyActivityView';
import { AdminPanel } from './components/admin/AdminPanel';
import { LoginModal } from './components/LoginModal';

function detectAdminPortal(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname.replace(/\/+$/, '');
  return path === '/admin' || path.startsWith('/admin/') || params.get('view') === 'admin';
}

function MainApp() {
  const isAdminPortal = useMemo(() => detectAdminPortal(), []);
  const [activeView, setActiveView] = useState<AppView>(() => {
    if (detectAdminPortal()) return 'admin';
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view');
    if (v === 'wallet' || v === 'activity') return v;
    return 'arena';
  });
  const [selectedTopicId, setSelectedTopicId] = useState<string>('');
  const [selectedSide, setSelectedSide] = useState<PredictionSide>('yes');

  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState('');
  const [loginOpen, setLoginOpen] = useState(false);

  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [liveTopics, setLiveTopics] = useState<Topic[]>([]);
  const [topicsLoaded, setTopicsLoaded] = useState(false);
  const [userWagers, setUserWagers] = useState<Wager[]>([]);
  const [userRequests, setUserRequests] = useState<CoinRequest[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const demoSeedTopics = useMemo<Topic[]>(
    () =>
      createSeedTopics('demo').map((t) => ({
        ...t,
        createdAt: '',
        updatedAt: '',
      })),
    [],
  );

  const isDemoPreview = topicsLoaded && liveTopics.length === 0;
  const topics = isDemoPreview ? demoSeedTopics : liveTopics;

  const selectedTopic = useMemo(
    () => topics.find((t) => t.id === selectedTopicId) || topics[0] || null,
    [topics, selectedTopicId],
  );

  // Sync browser tab title with the active portal
  useEffect(() => {
    document.title = isAdminPortal
      ? 'হ্যাঁ-না এরিনা — অ্যাডমিন কন্ট্রোল প্যানেল'
      : 'হ্যাঁ-না এরিনা — কয়েন ভিত্তিক প্রেডিকশন ওয়েবসাইট';
  }, [isAdminPortal]);

  // Live countdown ticker
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Public subscriptions (settings & topics)
  useEffect(() => {
    const unsubSettings = subscribeSettings(setSettings);
    const unsubTopics = subscribeTopics((list) => {
      setLiveTopics(list);
      setTopicsLoaded(true);
    });
    return () => {
      unsubSettings();
      unsubTopics();
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUserProfile(null);
        setIsAdmin(false);
        setUserWagers([]);
        setUserRequests([]);
        setAuthReady(true);
        return;
      }

      try {
        const result = await ensureUserProfile(fbUser);
        setUserProfile(result.profile);
        setIsAdmin(result.isAdmin);
        setAuthError('');
      } catch (err) {
        console.error('Auth profile init error:', err);
        setAuthError('প্রোফাইল লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Authenticated user-scoped live subscriptions
  const uid = userProfile?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubProfile = subscribeUserProfile(uid, (profile) => {
      if (profile) setUserProfile(profile);
    });
    const unsubWagers = subscribeUserWagers(uid, setUserWagers);
    const unsubReqs = subscribeUserCoinRequests(uid, setUserRequests);
    return () => {
      unsubProfile();
      unsubWagers();
      unsubReqs();
    };
  }, [authReady, uid]);

  const openLoginPanel = () => {
    setAuthError('');
    setLoginOpen(true);
  };

  const performGoogleSignIn = async (mode: 'player' | 'admin'): Promise<boolean> => {
    setAuthError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const result = await ensureUserProfile(cred.user);
      setUserProfile(result.profile);
      setIsAdmin(result.isAdmin);
      if (mode === 'admin' && isAdminPortal) {
        setActiveView('admin');
      }
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled')) {
        setAuthError('সাইন ইন উইন্ডোটি বন্ধ করা হয়েছে। আবার চেষ্টা করুন।');
        return false;
      }
      if (msg.includes('popup-blocked')) {
        setAuthError(
          'ব্রাউজার পপআপ ব্লক করেছে। পপআপ অনুমতি দিন অথবা নতুন ট্যাবে ওয়েবসাইটটি খুলে লগইন করুন।',
        );
        return false;
      }
      if (msg.includes('unauthorized-domain')) {
        setAuthError(
          'এই ডোমেইনটি Firebase Auth-এ অনুমোদিত নয়। Firebase Console → Authentication → Settings → Authorized domains এ ডোমেইনটি যুক্ত করুন।',
        );
        return false;
      }
      setAuthError('সাইন ইন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      return false;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    if (!isAdminPortal) {
      setActiveView('arena');
    }
  };

  const handleNavigate = (view: AppView) => {
    if (!isAdminPortal && view === 'admin') return;
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTopic = (topic: Topic, initialSide: PredictionSide = 'yes') => {
    setSelectedTopicId(topic.id);
    setSelectedSide(initialSide);
    setActiveView('topic');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePlaceWager = async (side: PredictionSide, amount: number) => {
    if (!userProfile || !selectedTopic) return;
    await placeWager({
      topicId: selectedTopic.id,
      userId: userProfile.uid,
      userName: userProfile.displayName,
      side,
      amount,
    });
  };

  const handleSubmitCoinRequest = async (payload: {
    type: 'deposit' | 'withdraw';
    amount: number;
    coins: number;
    senderPhone: string;
    trxId: string;
    note: string;
  }) => {
    if (!userProfile) return;
    await submitCoinRequest({
      ...payload,
      userId: userProfile.uid,
      userName: userProfile.displayName,
    });
  };

  // Dedicated standalone Admin Portal app (separate URL: /?view=admin or /admin)
  if (isAdminPortal) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
        <header className="bg-[#0F172A] text-white border-b border-slate-800 px-4 sm:px-6 h-14 flex items-center justify-between">
          <span className="text-base font-bold whitespace-nowrap">
            হ্যাঁ-না এরিনা · অ্যাডমিন
          </span>
          {userProfile ? (
            <button
              type="button"
              onClick={openLoginPanel}
              className="text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap"
            >
              {userProfile.displayName}
            </button>
          ) : (
            <button
              type="button"
              onClick={openLoginPanel}
              className="px-3.5 py-1.5 text-xs font-semibold bg-white text-slate-900 rounded-lg hover:bg-slate-100 whitespace-nowrap"
            >
              অ্যাডমিন লগইন
            </button>
          )}
        </header>

        <div className="flex-1">
          <AdminPanel
            topics={topics}
            isDemoPreview={isDemoPreview}
            settings={settings}
            userProfile={userProfile}
            isAdmin={isAdmin}
            onSignIn={openLoginPanel}
            onExitAdmin={() => {
              window.location.href = '/';
            }}
          />
        </div>

        <LoginModal
          open={loginOpen}
          adminPortal
          userProfile={userProfile}
          isAdmin={isAdmin}
          authError={authError}
          onClose={() => setLoginOpen(false)}
          onGoogleSignIn={performGoogleSignIn}
          onSignOut={handleSignOut}
          onNavigateWallet={() => {
            window.location.href = '/?view=wallet';
          }}
        />
      </div>
    );
  }

  // Strictly User-Only App (ZERO admin buttons, links, or options anywhere)
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#0F172A]">
      <TopBar
        activeView={activeView}
        onNavigate={handleNavigate}
        userProfile={userProfile}
        isAdmin={false}
        onSignIn={openLoginPanel}
        onSignOut={() => void handleSignOut()}
        authLoading={!authReady}
      />

      {authError && !loginOpen && (
        <div
          role="alert"
          className="bg-red-50 border-b border-red-200 px-4 py-2.5 text-center text-sm text-red-700"
        >
          {authError}
        </div>
      )}

      <div className="flex-1">
        {activeView === 'arena' && (
          <ArenaView
            topics={topics}
            onSelectTopic={handleSelectTopic}
            onNavigateWallet={() => handleNavigate('wallet')}
            nowMs={nowMs}
          />
        )}

        {activeView === 'topic' && selectedTopic && (
          <TopicDetailView
            topic={selectedTopic}
            initialSide={selectedSide}
            userProfile={userProfile}
            userWagers={userWagers}
            isDemoPreview={isDemoPreview}
            onBack={() => handleNavigate('arena')}
            onSignIn={openLoginPanel}
            onNavigateWallet={() => handleNavigate('wallet')}
            onPlaceWager={handlePlaceWager}
            nowMs={nowMs}
          />
        )}

        {activeView === 'wallet' && (
          <WalletBkashView
            settings={settings}
            userProfile={userProfile}
            requests={userRequests}
            onSignIn={openLoginPanel}
            onSubmitRequest={handleSubmitCoinRequest}
          />
        )}

        {activeView === 'activity' && (
          <MyActivityView
            userProfile={userProfile}
            wagers={userWagers}
            topics={topics}
            onSelectTopic={handleSelectTopic}
            onNavigateArena={() => handleNavigate('arena')}
            onSignIn={openLoginPanel}
          />
        )}
      </div>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p className="tabular-nums">© 2026 হ্যাঁ-না এরিনা · 1 কয়েন = ৳{settings.coinRateBdt}</p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('arena')}
              className="hover:text-slate-900"
            >
              এরিনা
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('activity')}
              className="hover:text-slate-900"
            >
              আমার গেম
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('wallet')}
              className="hover:text-slate-900"
            >
              বিকাশে কয়েন কিনুন
            </button>
          </div>
        </div>
      </footer>

      <LoginModal
        open={loginOpen}
        adminPortal={false}
        userProfile={userProfile}
        isAdmin={isAdmin}
        authError={authError}
        onClose={() => setLoginOpen(false)}
        onGoogleSignIn={performGoogleSignIn}
        onSignOut={handleSignOut}
        onNavigateWallet={() => handleNavigate('wallet')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
