import React, { useEffect, useState } from 'react';
import { Shield, Users, FileWarning, CheckCircle2, Ban, RotateCcw, ClipboardList } from 'lucide-react';
import type { AppealItem, AuditLogItem, PostItem, ReportItem, UserProfile } from '../types/misti';
import {
  adminFetchDashboardData,
  adminPerformModeration,
  adminResolveAppeal,
} from '../services/mistiService';

interface AdminDashboardViewProps {
  currentUser: UserProfile | null;
  isAdmin: boolean;
  onBackHome?: () => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  currentUser,
  isAdmin,
  onBackHome,
}) => {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [appeals, setAppeals] = useState<AppealItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [decisionReason, setDecisionReason] = useState('Community policy enforcement');
  const [loading, setLoading] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [tab, setTab] = useState<'reports' | 'users' | 'appeals' | 'logs'>('reports');

  const hasVerifiedAdminAccess = Boolean(
    currentUser && isAdmin && currentUser.accountStatus !== 'suspended'
  );

  const loadData = async () => {
    if (!hasVerifiedAdminAccess) return;
    setLoading(true);
    setActionError('');
    try {
      const data = await adminFetchDashboardData();
      setProfiles(data.profiles);
      setReports(data.reports);
      setAppeals(data.appeals);
      setAuditLogs(data.auditLogs);
      setPosts(data.posts);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Unable to load admin metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasVerifiedAdminAccess) {
      loadData().catch(() => undefined);
    } else {
      setProfiles([]);
      setReports([]);
      setAppeals([]);
      setAuditLogs([]);
      setPosts([]);
    }
  }, [hasVerifiedAdminAccess, currentUser?.uid]);

  if (!hasVerifiedAdminAccess || !currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <Shield className="w-8 h-8 text-[#6E3449] mx-auto" />
        <h1 className="font-display text-3xl font-semibold">Restricted Admin Console</h1>
        <p className="text-xs text-[#8A7D82]">
          Admin access is strictly enforced via verified administrator roles. Standard member and guest accounts cannot access this console.
        </p>
        {onBackHome && (
          <button
            type="button"
            onClick={onBackHome}
            className="px-4 py-2 rounded-xl bg-[#6E3449] text-white text-xs font-medium hover:bg-[#5c2a3c] transition-colors"
          >
            Return to Home
          </button>
        )}
      </div>
    );
  }

  const activeUsers = profiles.filter((p) => p.accountStatus === 'active').length;
  const recentRegistrations = profiles.filter((p) => Date.now() - p.createdAtMs < 86400_000 * 7).length;
  const totalComments = posts.reduce((acc, p) => acc + p.commentsCount, 0);

  const filteredUsers = profiles.filter(
    (p) =>
      p.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.displayName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">MISTI Admin Dashboard</h1>
          <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] mt-1">
            Platform oversight, content moderation, user status controls, and immutable audit trail.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="px-4 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-white dark:bg-[#211A1E] text-xs font-medium"
        >
          {loading ? 'Refreshing...' : 'Refresh Metrics'}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Users', value: profiles.length },
          { label: 'Active Users', value: activeUsers },
          { label: 'New (7d)', value: recentRegistrations },
          { label: 'Total Posts', value: posts.length },
          { label: 'Total Comments', value: totalComments },
          { label: 'Open Reports', value: reports.filter((r) => r.status === 'pending').length },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-4"
          >
            <p className="text-[11px] text-[#8A7D82]">{kpi.label}</p>
            <p className="text-2xl font-semibold tabular-nums mt-1">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] w-fit">
        {(
          [
            ['reports', 'Content Reports'],
            ['users', 'User Management'],
            ['appeals', 'Appeals'],
            ['logs', 'Audit Logs'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
              tab === id ? 'bg-[#6E3449] text-white' : 'text-[#8A7D82]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {actionError && (
        <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
          {actionError}
        </div>
      )}

      {/* Decision Reason Input */}
      <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <label htmlFor="admin-reason" className="text-xs font-medium shrink-0">Moderation Decision Reason:</label>
        <input
          id="admin-reason"
          type="text"
          value={decisionReason}
          onChange={(e) => setDecisionReason(e.target.value)}
          className="flex-1 px-3.5 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
        />
      </div>

      {tab === 'reports' && (
        <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl overflow-hidden">
          {reports.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#8A7D82]">
              <FileWarning className="w-6 h-6 mx-auto mb-2 text-[#A65D73]" />
              No user reports submitted yet.
            </div>
          ) : (
            <div className="divide-y divide-[#EDE5E5] dark:divide-[#362B30]">
              {reports.map((rep) => (
                <div key={rep.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold capitalize">
                      {rep.targetType} report · {rep.reason.replace('_', ' ')} ·{' '}
                      <span className="text-[#6E3449] dark:text-[#D48DA3]">{rep.status}</span>
                    </p>
                    <p className="text-[11px] text-[#8A7D82]">{rep.explanation || 'No explanation provided.'}</p>
                  </div>
                  {rep.status === 'pending' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={actionBusyId === rep.id}
                        onClick={async () => {
                          setActionBusyId(rep.id);
                          setActionError('');
                          try {
                            await adminPerformModeration({
                              adminId: currentUser.uid,
                              report: rep,
                              targetType: rep.targetType,
                              targetId: rep.targetId,
                              targetUserId: rep.targetOwnerId || rep.targetId,
                              action: rep.targetType === 'account' ? 'suspend_user' : 'remove_content',
                              reason: decisionReason,
                            });
                            await loadData();
                          } catch (err: unknown) {
                            setActionError(err instanceof Error ? err.message : 'Moderation failed.');
                          } finally {
                            setActionBusyId(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium disabled:opacity-50"
                      >
                        {rep.targetType === 'account'
                          ? 'Suspend Account'
                          : rep.targetType === 'post'
                          ? 'Remove Post'
                          : 'Resolve Report'}
                      </button>
                      <button
                        type="button"
                        disabled={actionBusyId === rep.id}
                        onClick={async () => {
                          setActionBusyId(rep.id);
                          setActionError('');
                          try {
                            await adminPerformModeration({
                              adminId: currentUser.uid,
                              report: rep,
                              targetType: rep.targetType,
                              targetId: rep.targetId,
                              targetUserId: rep.targetOwnerId || rep.targetId,
                              action: 'dismiss',
                              reason: decisionReason,
                            });
                            await loadData();
                          } catch (err: unknown) {
                            setActionError(err instanceof Error ? err.message : 'Dismiss failed.');
                          } finally {
                            setActionBusyId(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#EDE5E5] dark:border-[#362B30] text-xs disabled:opacity-50"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#6E3449]" />
            <input
              type="text"
              role="searchbox"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search users by username or display name..."
              className="flex-1 px-3.5 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
            />
          </div>
          <div className="divide-y divide-[#EDE5E5] dark:divide-[#362B30]">
            {filteredUsers.map((u) => (
              <div key={u.uid} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold">
                    {u.displayName} <span className="text-[#8A7D82] font-normal">@{u.username}</span>
                  </p>
                  <p className="text-[11px] text-[#8A7D82]">
                    Status: <span className="capitalize font-medium">{u.accountStatus}</span> · {u.postsCount} posts
                  </p>
                </div>
                {u.uid !== currentUser.uid && (
                  <button
                    type="button"
                    disabled={actionBusyId === u.uid}
                    onClick={async () => {
                      if (!hasVerifiedAdminAccess) return;
                      setActionBusyId(u.uid);
                      setActionError('');
                      try {
                        await adminPerformModeration({
                          adminId: currentUser.uid,
                          targetType: 'account',
                          targetId: u.uid,
                          targetUserId: u.uid,
                          action: u.accountStatus === 'active' ? 'suspend_user' : 'restore_user',
                          reason: decisionReason,
                        });
                        await loadData();
                      } catch (err: unknown) {
                        setActionError(err instanceof Error ? err.message : 'Unable to update user status.');
                      } finally {
                        setActionBusyId(null);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 ${
                      u.accountStatus === 'active'
                        ? 'border border-rose-300 text-rose-600'
                        : 'bg-[#6E3449] text-white'
                    }`}
                  >
                    {u.accountStatus === 'active' ? (
                      <>
                        <Ban className="w-3.5 h-3.5" />
                        Suspend
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restore
                      </>
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'appeals' && (
        <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl overflow-hidden">
          {appeals.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#8A7D82]">No moderation appeals pending.</div>
          ) : (
            <div className="divide-y divide-[#EDE5E5] dark:divide-[#362B30]">
              {appeals.map((a) => (
                <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold">Appeal #{a.id.slice(0, 8)} · {a.status}</p>
                    <p className="text-xs text-[#8A7D82] mt-0.5">{a.reason}</p>
                  </div>
                  {a.status === 'pending' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={actionBusyId === a.id}
                        onClick={async () => {
                          if (!hasVerifiedAdminAccess) return;
                          setActionBusyId(a.id);
                          setActionError('');
                          try {
                            await adminResolveAppeal(currentUser.uid, a.id, 'approved', decisionReason);
                            await loadData();
                          } catch (err: unknown) {
                            setActionError(err instanceof Error ? err.message : 'Unable to approve appeal.');
                          } finally {
                            setActionBusyId(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#6E3449] text-white text-xs inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={actionBusyId === a.id}
                        onClick={async () => {
                          if (!hasVerifiedAdminAccess) return;
                          setActionBusyId(a.id);
                          setActionError('');
                          try {
                            await adminResolveAppeal(currentUser.uid, a.id, 'rejected', decisionReason);
                            await loadData();
                          } catch (err: unknown) {
                            setActionError(err instanceof Error ? err.message : 'Unable to reject appeal.');
                          } finally {
                            setActionBusyId(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#EDE5E5] text-xs disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'logs' && (
        <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <ClipboardList className="w-4 h-4 text-[#6E3449]" />
            <span>Admin Audit Trail ({auditLogs.length})</span>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#8A7D82]">No moderation actions logged yet.</p>
          ) : (
            <div className="divide-y divide-[#EDE5E5] dark:divide-[#362B30] text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-4">
                  <span>
                    <strong className="font-medium">{log.action}</strong> on {log.targetType} ({log.targetId.slice(0, 8)}) — {log.details}
                  </span>
                  <span className="text-[11px] text-[#8A7D82] tabular-nums shrink-0">
                    {new Date(log.createdAtMs).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
