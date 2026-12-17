import React, { useEffect, useRef, useState } from 'react';
import {
  Shield,
  Lock,
  Bell,
  Monitor,
  Ban,
  Sun,
  Moon,
  Trash2,
  MailCheck,
  Scale,
} from 'lucide-react';
import type {
  ModerationActionItem,
  PrivacySetting,
  UserPreference,
  UserProfile,
  UserSessionItem,
} from '../types/misti';
import { auth, resendVerificationEmail } from '../lib/firebase';
import {
  fetchUserSessions,
  revokeUserSession,
  submitAppeal,
} from '../services/mistiService';
import { formatAuthErrorMessage } from '../utils/validation';
import { LegalPoliciesContent, MISTI_COPYRIGHT_TEXT, type LegalTab } from './LegalPoliciesModal';

interface SettingsPrivacyViewProps {
  currentUser: UserProfile | null;
  privacy: PrivacySetting;
  prefs: UserPreference;
  blockedProfiles: UserProfile[];
  moderationActions: ModerationActionItem[];
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSavePrivacy: (next: Omit<PrivacySetting, 'uid'>) => Promise<void>;
  onSavePrefs: (next: Omit<UserPreference, 'uid'>) => Promise<void>;
  onUnblockUser: (targetUid: string) => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onRequireAuth: () => void;
}

export const SettingsPrivacyView: React.FC<SettingsPrivacyViewProps> = ({
  currentUser,
  privacy,
  prefs,
  blockedProfiles,
  moderationActions,
  theme,
  onToggleTheme,
  onSavePrivacy,
  onSavePrefs,
  onUnblockUser,
  onDeleteAccount,
  onRequireAuth,
}) => {
  const [localPrivacy, setLocalPrivacy] = useState(privacy);
  const [localPrefs, setLocalPrefs] = useState(prefs);
  const [sessions, setSessions] = useState<UserSessionItem[]>([]);
  const [appealActionId, setAppealActionId] = useState('');
  const [appealReason, setAppealReason] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [submittingAppeal, setSubmittingAppeal] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('privacy');
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setLocalPrivacy(privacy);
  }, [privacy]);

  useEffect(() => {
    setLocalPrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    if (currentUser) {
      fetchUserSessions(currentUser.uid)
        .then(setSessions)
        .catch(() => setSessions([]));
    }
  }, [currentUser?.uid]);

  if (!currentUser) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-3xl font-semibold">Privacy & Settings</h1>
          <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9]">
            Sign in to configure privacy controls, active sessions, and notifications.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-6 py-2.5 rounded-xl bg-[#6E3449] text-white text-xs font-medium"
          >
            Sign In
          </button>
        </div>

        <section className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3]" />
              Privacy Policy, Terms & Copyright
            </h2>
            <span className="text-[11px] text-[#8A7D82]">{MISTI_COPYRIGHT_TEXT}</span>
          </div>
          <LegalPoliciesContent activeTab={legalTab} onChangeTab={setLegalTab} />
        </section>
      </div>
    );
  }

  const setTransientStatus = (msg: string) => {
    setStatusMsg(msg);
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => setStatusMsg(''), 2500);
  };

  const handleSaveAllPrivacy = async () => {
    setErrorMsg('');
    setSavingPrivacy(true);
    try {
      const { uid: _u, ...rest } = localPrivacy;
      await onSavePrivacy(rest);
      setTransientStatus('Privacy settings updated.');
    } catch (err: unknown) {
      setErrorMsg(formatAuthErrorMessage(err));
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleSaveAllPrefs = async () => {
    setErrorMsg('');
    setSavingPrefs(true);
    try {
      const { uid: _u, ...rest } = localPrefs;
      await onSavePrefs(rest);
      setTransientStatus('Notification & display preferences saved.');
    } catch (err: unknown) {
      setErrorMsg(formatAuthErrorMessage(err));
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setErrorMsg('');
    try {
      await resendVerificationEmail(auth.currentUser);
      setTransientStatus('Verification email sent.');
    } catch (err: unknown) {
      setErrorMsg(formatAuthErrorMessage(err));
    }
  };

  const handleAppealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealActionId || !appealReason.trim() || submittingAppeal) return;
    setErrorMsg('');
    setSubmittingAppeal(true);
    try {
      await submitAppeal(currentUser.uid, appealActionId, appealReason.trim());
      setAppealReason('');
      setTransientStatus('Moderation appeal submitted for review.');
    } catch (err: unknown) {
      setErrorMsg(formatAuthErrorMessage(err));
    } finally {
      setSubmittingAppeal(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">Privacy Center & Settings</h1>
          <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] mt-1">
            Full control over who discovers your profile, contacts you, and sees your activity.
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="px-4 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-white dark:bg-[#211A1E] text-xs font-medium inline-flex items-center gap-2"
        >
          {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          {theme === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
        </button>
      </div>

      {statusMsg && (
        <div role="status" className="p-3 rounded-xl bg-[#F3E4E8] dark:bg-[#35232C] text-xs text-[#6E3449] dark:text-[#D48DA3]">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Email Verification Status */}
      {auth.currentUser && !auth.currentUser.emailVerified && (
        <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <MailCheck className="w-5 h-5 text-[#6E3449] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold">Email verification pending</p>
              <p className="text-[11px] text-[#8A7D82]">Verify your email address to enable full publishing and messaging.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResendVerification}
            className="px-4 py-2 rounded-xl bg-[#6E3449] text-white text-xs font-medium shrink-0"
          >
            Resend Email
          </button>
        </div>
      )}

      {/* Privacy Controls */}
      <section className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3]" />
            Privacy & Visibility
          </h2>
          <button
            type="button"
            disabled={savingPrivacy}
            onClick={handleSaveAllPrivacy}
            className="px-4 py-2 rounded-xl bg-[#6E3449] text-white text-xs font-medium disabled:opacity-60"
          >
            {savingPrivacy ? 'Saving...' : 'Save Privacy Settings'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30] cursor-pointer">
            <span>Private Account</span>
            <input
              type="checkbox"
              checked={localPrivacy.isPrivate}
              onChange={(e) => setLocalPrivacy((p) => ({ ...p, isPrivate: e.target.checked }))}
              className="accent-[#6E3449]"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30] cursor-pointer">
            <span>Show Online Status</span>
            <input
              type="checkbox"
              checked={localPrivacy.showOnlineStatus}
              onChange={(e) => setLocalPrivacy((p) => ({ ...p, showOnlineStatus: e.target.checked }))}
              className="accent-[#6E3449]"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30] cursor-pointer">
            <span>Show Read Receipts</span>
            <input
              type="checkbox"
              checked={localPrivacy.showReadReceipts}
              onChange={(e) => setLocalPrivacy((p) => ({ ...p, showReadReceipts: e.target.checked }))}
              className="accent-[#6E3449]"
            />
          </label>

          <div className="p-3.5 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30]">
            <label htmlFor="priv-follow" className="block font-medium mb-1">Who can follow you</label>
            <select
              id="priv-follow"
              value={localPrivacy.whoCanFollow}
              onChange={(e) => setLocalPrivacy((p) => ({ ...p, whoCanFollow: e.target.value as 'everyone' | 'approved' }))}
              className="w-full bg-[#FAF7F3] dark:bg-[#171215] text-[#292326] dark:text-[#F7F1F3] text-xs focus:outline-none"
            >
              <option value="everyone">Everyone</option>
              <option value="approved">Approved requests only</option>
            </select>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30]">
            <label htmlFor="priv-msg" className="block font-medium mb-1">Who can message you</label>
            <select
              id="priv-msg"
              value={localPrivacy.whoCanMessage}
              onChange={(e) => setLocalPrivacy((p) => ({ ...p, whoCanMessage: e.target.value as 'everyone' | 'followers' | 'nobody' }))}
              className="w-full bg-[#FAF7F3] dark:bg-[#171215] text-[#292326] dark:text-[#F7F1F3] text-xs focus:outline-none"
            >
              <option value="everyone">Everyone</option>
              <option value="followers">Followers (others go to Requests)</option>
              <option value="nobody">Nobody</option>
            </select>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30]">
            <label htmlFor="priv-tag" className="block font-medium mb-1">Tagged posts permission</label>
            <select
              id="priv-tag"
              value={localPrivacy.allowTagging}
              onChange={(e) => setLocalPrivacy((p) => ({ ...p, allowTagging: e.target.value as 'everyone' | 'followers' | 'nobody' }))}
              className="w-full bg-[#FAF7F3] dark:bg-[#171215] text-[#292326] dark:text-[#F7F1F3] text-xs focus:outline-none"
            >
              <option value="everyone">Everyone</option>
              <option value="followers">Followers only</option>
              <option value="nobody">Nobody</option>
            </select>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30] sm:col-span-2">
            <label htmlFor="priv-vis" className="block font-medium mb-1">Account discovery visibility</label>
            <select
              id="priv-vis"
              value={localPrivacy.accountVisibility}
              onChange={(e) => setLocalPrivacy((p) => ({ ...p, accountVisibility: e.target.value as 'discoverable' | 'hidden_from_explore' }))}
              className="w-full bg-[#FAF7F3] dark:bg-[#171215] text-[#292326] dark:text-[#F7F1F3] text-xs focus:outline-none"
            >
              <option value="discoverable">Discoverable in Explore & Suggestions</option>
              <option value="hidden_from_explore">Hide from Explore & Suggestions</option>
            </select>
          </div>
        </div>
      </section>

      {/* Notification Preferences */}
      <section className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3]" />
            Notification Permissions
          </h2>
          <button
            type="button"
            disabled={savingPrefs}
            onClick={handleSaveAllPrefs}
            className="px-4 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] text-xs font-medium disabled:opacity-60"
          >
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {(
            [
              ['notifyFollows', 'New followers'],
              ['notifyLikes', 'Post likes'],
              ['notifyComments', 'Comments & replies'],
              ['notifyMessages', 'Direct messages'],
              ['notifyStories', 'Story reactions'],
              ['notifySecurity', 'Security alerts'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between p-3 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30] cursor-pointer"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={localPrefs[key]}
                onChange={(e) => setLocalPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                className="accent-[#6E3449]"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Blocked Accounts */}
      <section className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-6 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Ban className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3]" />
          Blocked Accounts ({blockedProfiles.length})
        </h2>
        {blockedProfiles.length === 0 ? (
          <p className="text-xs text-[#8A7D82]">You have not blocked any accounts.</p>
        ) : (
          <div className="divide-y divide-[#EDE5E5] dark:divide-[#362B30]">
            {blockedProfiles.map((b) => (
              <div key={b.uid} className="py-2.5 flex items-center justify-between">
                <span className="text-xs font-medium">@{b.username}</span>
                <button
                  type="button"
                  onClick={() => onUnblockUser(b.uid)}
                  className="px-3 py-1 rounded-lg border border-[#EDE5E5] dark:border-[#362B30] text-xs"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Sessions */}
      <section className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-6 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Monitor className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3]" />
          Active Sessions
        </h2>
        {sessions.length === 0 ? (
          <p className="text-xs text-[#8A7D82]">Current browser session is active.</p>
        ) : (
          <div className="divide-y divide-[#EDE5E5] dark:divide-[#362B30]">
            {sessions.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">{s.deviceLabel}</p>
                  <p className="text-[11px] text-[#8A7D82]">
                    {s.isActive ? 'Active session' : 'Revoked'}
                  </p>
                </div>
                {s.isActive && (
                  <button
                    type="button"
                    disabled={revokingSessionId === s.id}
                    onClick={async () => {
                      setErrorMsg('');
                      setRevokingSessionId(s.id);
                      try {
                        await revokeUserSession(s.id);
                        setSessions((prev) => prev.map((x) => (x.id === s.id ? { ...x, isActive: false } : x)));
                      } catch (err: unknown) {
                        setErrorMsg(formatAuthErrorMessage(err));
                      } finally {
                        setRevokingSessionId(null);
                      }
                    }}
                    className="px-3 py-1 rounded-lg border border-[#EDE5E5] dark:border-[#362B30] text-xs disabled:opacity-60 shrink-0"
                  >
                    {revokingSessionId === s.id ? 'Revoking...' : 'Revoke'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Moderation Appeals */}
      {moderationActions.length > 0 && (
        <section className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 sm:p-6 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#6E3449]" />
            Submit Moderation Appeal
          </h2>
          <form onSubmit={handleAppealSubmit} className="space-y-3">
            <select
              aria-label="Select moderation notice"
              value={appealActionId}
              onChange={(e) => setAppealActionId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
            >
              <option value="">Select moderation notice...</option>
              {moderationActions.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.action} — {a.reason}
                </option>
              ))}
            </select>
            <textarea
              aria-label="Appeal explanation"
              rows={2}
              value={appealReason}
              onChange={(e) => setAppealReason(e.target.value)}
              placeholder="Explain why this decision should be reconsidered..."
              className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
            />
            <button
              type="submit"
              disabled={submittingAppeal || !appealActionId || !appealReason.trim()}
              className="px-4 py-2 rounded-xl bg-[#6E3449] text-white text-xs font-medium disabled:opacity-60"
            >
              {submittingAppeal ? 'Submitting...' : 'Submit Appeal'}
            </button>
          </form>
        </section>
      )}

      {/* Account Deletion */}
      <section className="bg-white dark:bg-[#211A1E] border border-rose-200 dark:border-rose-900/60 rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 text-sm font-semibold">
          <Shield className="w-4 h-4" />
          Account Deletion
        </div>
        <p className="text-xs text-[#8A7D82]">
          Permanently remove your MISTI profile, personal data, and active sessions.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2 rounded-xl border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete My Account
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={deleting}
              onClick={async () => {
                setErrorMsg('');
                setDeleting(true);
                try {
                  await onDeleteAccount();
                } catch (err: unknown) {
                  setErrorMsg(formatAuthErrorMessage(err));
                } finally {
                  setDeleting(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-medium disabled:opacity-60"
            >
              {deleting ? 'Removing account...' : 'Confirm Permanent Deletion'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-2 text-xs text-[#8A7D82]"
            >
              Cancel
            </button>
          </div>
        )}
      </section>

      {/* Privacy Policy, Terms & Copyright */}
      <section className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3]" />
            Privacy Policy, Terms & Copyright
          </h2>
          <span className="text-[11px] text-[#8A7D82] dark:text-[#B2A3A9]">{MISTI_COPYRIGHT_TEXT}</span>
        </div>
        <LegalPoliciesContent activeTab={legalTab} onChangeTab={setLegalTab} />
      </section>
    </div>
  );
};
