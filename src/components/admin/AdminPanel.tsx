import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  CreditCard,
  Database,
  LayoutDashboard,
  ListChecks,
  Scale,
  Settings,
  Users,
} from 'lucide-react';
import type {
  AdminTab,
  AuditLog,
  CoinRequest,
  PlatformSettings,
  Topic,
  TopicStatus,
  UserProfile,
  Wager,
} from '../../types';
import {
  adjustUserCoins,
  deleteTopicById,
  resolveTopicWithOverrides,
  reviewCoinRequest,
  savePlatformSettings,
  saveTopic,
  seedInitialData,
  setAdminRole,
  subscribeAllCoinRequests,
  subscribeAllUsers,
  subscribeAuditLogs,
  updateTopicStatus,
} from '../../services/firestoreService';
import { BOOTSTRAP_ADMIN_EMAIL, formatBdt, formatCoins } from '../../utils/payout';
import { AdminTopicsTab } from './AdminTopicsTab';
import { AdminSettlementTab } from './AdminSettlementTab';
import { AdminPaymentsTab } from './AdminPaymentsTab';
import { AdminSettingsTab, AdminUsersTab } from './AdminUsersSettingsTab';

interface AdminPanelProps {
  topics: Topic[];
  isDemoPreview: boolean;
  settings: PlatformSettings;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  onSignIn: () => void;
  onExitAdmin: () => void;
}

export function AdminPanel({
  topics,
  isDemoPreview,
  settings,
  userProfile,
  isAdmin,
  onSignIn,
  onExitAdmin,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [settleTopicId, setSettleTopicId] = useState<string>('');
  const [allRequests, setAllRequests] = useState<CoinRequest[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState('');
  const [copiedLink, setCopiedLink] = useState<'user' | 'admin' | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const userSiteUrl = `${origin}/`;
  const adminSiteUrl = `${origin}/admin`;

  const handleCopyUrl = async (key: 'user' | 'admin', url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(key);
      window.setTimeout(() => setCopiedLink((cur) => (cur === key ? null : cur)), 2000);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts
    }
  };

  useEffect(() => {
    if (!isAdmin || !userProfile) return;
    const unsubReq = subscribeAllCoinRequests(setAllRequests);
    const unsubUsers = subscribeAllUsers(setAllUsers);
    const unsubLogs = subscribeAuditLogs(setAuditLogs);
    return () => {
      unsubReq();
      unsubUsers();
      unsubLogs();
    };
  }, [isAdmin, userProfile?.uid]);

  const metrics = useMemo(() => {
    const totalPool = topics.reduce((sum, t) => sum + t.yesPool + t.noPool, 0);
    const totalCommission = topics.reduce(
      (sum, t) => sum + (t.totalCommissionTaken || 0),
      0,
    );
    const pendingDeposits = allRequests.filter(
      (r) => r.status === 'pending' && r.type === 'deposit',
    ).length;
    const pendingWithdraws = allRequests.filter(
      (r) => r.status === 'pending' && r.type === 'withdraw',
    ).length;
    const activeTopics = topics.filter((t) => t.status === 'active').length;
    const totalUserCoins = allUsers.reduce((sum, u) => sum + u.coins, 0);
    return {
      totalPool,
      totalCommission,
      pendingDeposits,
      pendingWithdraws,
      activeTopics,
      totalUserCoins,
    };
  }, [topics, allRequests, allUsers]);

  // Access Gate for non-admin or signed-out visitors
  if (!userProfile || !isAdmin) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 space-y-4">
          <h1 className="text-2xl font-bold text-slate-900">অ্যাডমিন কন্ট্রোল প্যানেল</h1>
          {!userProfile ? (
            <>
              <p className="text-sm text-slate-600 leading-relaxed">
                টপিক তৈরি, ছবি/ভিডিও যুক্ত করা, কমিশন ও ফলাফল বণ্টন নিয়ন্ত্রণ এবং বিকাশ সেন্ড মানি অনুমোদনের জন্য অ্যাডমিন অ্যাকাউন্ট দিয়ে সাইন ইন করুন।
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-6 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800"
                >
                  অ্যাডমিন সাইন ইন করুন
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600 leading-relaxed">
                বর্তমান অ্যাকাউন্ট (<span className="font-mono">{userProfile.email}</span>) এর অ্যাডমিন অনুমতি নেই। অনুমোদিত অ্যাডমিন ({BOOTSTRAP_ADMIN_EMAIL}) দিয়ে সাইন ইন করুন অথবা অ্যাডমিনের কাছ থেকে অ্যাক্সেস নিন।
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onExitAdmin}
                  className="px-5 py-2.5 bg-slate-100 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-200"
                >
                  এরিনায় ফিরে যান
                </button>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800"
                >
                  অন্য অ্যাকাউন্টে লগইন
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    );
  }

  const sidebarItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'ড্যাশবোর্ড', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'topics', label: 'টপিক ও মিডিয়া', icon: <ListChecks className="w-4 h-4" /> },
    { id: 'settlement', label: 'ফলাফল ও বণ্টন', icon: <Scale className="w-4 h-4" /> },
    {
      id: 'payments',
      label: 'বিকাশ অনুমোদন',
      icon: <CreditCard className="w-4 h-4" />,
      badge: metrics.pendingDeposits + metrics.pendingWithdraws,
    },
    { id: 'users', label: 'ইউজার ও কয়েন', icon: <Users className="w-4 h-4" /> },
    { id: 'settings', label: 'সেটিংস ও লগ', icon: <Settings className="w-4 h-4" /> },
  ];

  const handleSeed = async () => {
    setSeeding(true);
    setSeedMessage('');
    try {
      await seedInitialData(userProfile);
      setSeedMessage('প্রাথমিক বিকাশ সেটিংস এবং ৫টি ডেমো টপিক সফলভাবে ডাটাবেসে যুক্ত হয়েছে।');
    } catch (err) {
      setSeedMessage(err instanceof Error ? err.message : 'সিড করতে সমস্যা হয়েছে।');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col lg:flex-row bg-[#F8FAFC]">
      {/* Sidebar Command Center */}
      <aside className="lg:w-64 bg-[#0F172A] text-slate-200 flex flex-col shrink-0">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-white">অ্যাডমিন কন্ট্রোল</p>
            <p className="text-xs text-slate-400 truncate max-w-[160px]">
              {userProfile.displayName}
            </p>
          </div>
          <button
            type="button"
            onClick={onExitAdmin}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg"
            title="এরিনায় ফিরে যান"
            aria-label="এরিনায় ফিরে যান"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        <nav
          aria-label="অ্যাডমিন মেনু"
          className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible flex-1"
        >
          {sidebarItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-white text-slate-900 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="font-mono text-xs font-bold text-[#D12053] bg-pink-50 px-1.5 py-0.5 rounded">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex flex-col gap-2 p-4 border-t border-slate-800 text-xs text-slate-400">
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors"
          >
            ইউজার ওয়েবসাইট দেখুন
          </button>
        </div>
      </aside>

      {/* Main Analytical Workspace */}
      <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">অ্যাডমিন ড্যাশবোর্ড</h1>
                <p className="text-sm text-slate-600">
                  সব টপিক, কয়েন, বিকাশ সেন্ড মানি অনুরোধ এবং কমিশন আয়ের সার্বিক নিয়ন্ত্রণ।
                </p>
              </div>
              {isDemoPreview && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeed()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  <Database className="w-4 h-4" />
                  {seeding ? 'সিড হচ্ছে...' : 'প্রাথমিক ডেমো ডাটা সিড করুন'}
                </button>
              )}
            </div>

            {seedMessage && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
                {seedMessage}
              </div>
            )}

            <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-2xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 tabular-nums">
              <div className="p-5">
                <p className="text-xs text-slate-500">সর্বমোট পুল ভলিউম</p>
                <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
                  {formatBdt(metrics.totalPool)}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-slate-500">অর্জিত অ্যাডমিন কমিশন</p>
                <p className="text-2xl font-bold font-mono text-emerald-700 mt-1">
                  {formatBdt(metrics.totalCommission)}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-slate-500">অপেক্ষমাণ বিকাশ অনুরোধ</p>
                <p className="text-2xl font-bold font-mono text-[#D12053] mt-1">
                  {metrics.pendingDeposits + metrics.pendingWithdraws} টি
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-slate-500">ব্যবহারকারীদের মোট কয়েন</p>
                <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
                  {formatCoins(metrics.totalUserCoins)}
                </p>
              </div>
            </section>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('topics')}
                className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-400 transition-colors"
              >
                <p className="font-bold text-slate-900">নতুন টপিক ও মিডিয়া</p>
                <p className="text-xs text-slate-500 mt-1">
                  ছবি/ভিডিও ও সময়সীমা (দিন/মাস/বছর) সহ নতুন গেম তৈরি করুন।
                </p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settlement')}
                className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-400 transition-colors"
              >
                <p className="font-bold text-slate-900">ফলাফল ও কমিশন বণ্টন</p>
                <p className="text-xs text-slate-500 mt-1">
                  কোন পক্ষ ও কোন প্লেয়ার কত টাকা পাবে তা নিয়ন্ত্রণ করে সেটেল করুন।
                </p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-400 transition-colors"
              >
                <p className="font-bold text-slate-900">বিকাশ অনুমোদন ({metrics.pendingDeposits})</p>
                <p className="text-xs text-slate-500 mt-1">
                  TrxID যাচাই করে কয়েন ক্রয় ও উইথড্র অনুরোধ অনুমোদন করুন।
                </p>
              </button>
            </div>

            {/* Two Website Links */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">ওয়েবসাইটের দুইটি লিংক</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ইউজারদের শুধু প্রথম লিংকটি দিন (সেখানে কোনো অ্যাডমিন অপশন নেই)। দ্বিতীয় লিংকটি শুধু নিজের কাছে রাখুন।
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-700">ইউজার বেটিং ওয়েবসাইট</p>
                    <p className="text-xs font-mono text-slate-600 truncate mt-0.5">{userSiteUrl}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl('user', userSiteUrl)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg hover:bg-slate-100 shrink-0"
                  >
                    {copiedLink === 'user' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        কপি হয়েছে
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        কপি
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-700">অ্যাডমিন কন্ট্রোল প্যানেল</p>
                    <p className="text-xs font-mono text-slate-600 truncate mt-0.5">{adminSiteUrl}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl('admin', adminSiteUrl)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 shrink-0"
                  >
                    {copiedLink === 'admin' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        কপি হয়েছে
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        কপি
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Active Topics Overview */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">চলমান টপিক ({metrics.activeTopics})</h2>
                <span className="text-xs text-slate-500">
                  বিকাশ নম্বর: <span className="font-mono font-semibold">{settings.bkashNumber}</span>
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                      <th className="text-left px-6 py-3 font-medium">টপিক</th>
                      <th className="text-right px-4 py-3 font-medium">হ্যাঁ পুল</th>
                      <th className="text-right px-4 py-3 font-medium">না পুল</th>
                      <th className="text-right px-4 py-3 font-medium">কমিশন</th>
                      <th className="text-right px-6 py-3 font-medium">নিয়ন্ত্রণ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {topics.slice(0, 6).map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3 font-medium text-slate-900 line-clamp-1">
                          {t.title}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-emerald-700 font-semibold">
                          {formatBdt(t.yesPool)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-red-700 font-semibold">
                          {formatBdt(t.noPool)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-700">
                          {t.commissionPercent}%
                        </td>
                        <td className="px-6 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSettleTopicId(t.id);
                              setActiveTab('settlement');
                            }}
                            className="text-xs font-semibold text-slate-900 underline hover:text-slate-600"
                          >
                            বণ্টন দেখুন
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'topics' && (
          <AdminTopicsTab
            topics={topics}
            settings={settings}
            adminUser={userProfile}
            onSaveTopic={async (data) => {
              await saveTopic(data, userProfile);
            }}
            onToggleLock={async (topic, nextStatus: TopicStatus) => {
              await updateTopicStatus(topic.id, topic.title, nextStatus, userProfile);
            }}
            onDelete={async (topic) => {
              await deleteTopicById(topic.id, topic.title, userProfile);
            }}
            onGoSettle={(id) => {
              setSettleTopicId(id);
              setActiveTab('settlement');
            }}
          />
        )}

        {activeTab === 'settlement' && (
          <AdminSettlementTab
            topics={topics}
            initialTopicId={settleTopicId}
            adminUser={userProfile}
            onResolve={async (params) => {
              return resolveTopicWithOverrides({
                ...params,
                wagers: params.wagers as Wager[],
                adminUser: userProfile,
              });
            }}
          />
        )}

        {activeTab === 'payments' && (
          <AdminPaymentsTab
            requests={allRequests}
            onReview={async (request, decision, adminNote) => {
              await reviewCoinRequest({
                request,
                decision,
                adminNote,
                adminUser: userProfile,
              });
            }}
          />
        )}

        {activeTab === 'users' && (
          <AdminUsersTab
            users={allUsers}
            currentAdminUid={userProfile.uid}
            onAdjustCoins={async (uid, name, delta, reason) => {
              await adjustUserCoins({
                targetUid: uid,
                targetName: name,
                delta,
                reason,
                adminUser: userProfile,
              });
            }}
            onSetAdmin={async (uid, email, grant) => {
              await setAdminRole({
                targetUid: uid,
                targetEmail: email,
                grant,
                adminUser: userProfile,
              });
            }}
          />
        )}

        {activeTab === 'settings' && (
          <AdminSettingsTab
            settings={settings}
            logs={auditLogs}
            onSaveSettings={async (next) => {
              await savePlatformSettings(next, userProfile);
            }}
          />
        )}
      </main>
    </div>
  );
}
