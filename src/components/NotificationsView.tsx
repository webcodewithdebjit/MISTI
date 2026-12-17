import React from 'react';
import { Bell, Check, Trash2, UserCheck, UserX, Settings } from 'lucide-react';
import type { FollowRequestItem, NotificationItem, UserProfile } from '../types/misti';
import { MediaFrame } from './MediaFrame';

interface NotificationsViewProps {
  currentUser: UserProfile | null;
  notifications: NotificationItem[];
  followRequests: FollowRequestItem[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDeleteNotification: (id: string) => void;
  onRespondFollowRequest: (req: FollowRequestItem, decision: 'accepted' | 'rejected') => void;
  onOpenSettings: () => void;
  onRequireAuth: () => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  currentUser,
  notifications,
  followRequests,
  onMarkRead,
  onMarkAllRead,
  onDeleteNotification,
  onRespondFollowRequest,
  onOpenSettings,
  onRequireAuth,
}) => {
  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">Notifications</h1>
        <p className="text-xs text-[#8A7D82]">Sign in to track follows, likes, replies, story reactions, and security alerts.</p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-6 py-2.5 rounded-xl bg-[#6E3449] text-white text-xs font-medium"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">Notifications</h1>
          <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] mt-1">
            Stay informed about activity, follow requests, and security events.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {notifications.some((n) => !n.isRead) && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="px-3.5 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-white dark:bg-[#211A1E] text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-3.5 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-white dark:bg-[#211A1E] text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Settings className="w-3.5 h-3.5" />
            Preferences
          </button>
        </div>
      </div>

      {/* Follow Requests */}
      {followRequests.length > 0 && (
        <section className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">Pending Follow Requests ({followRequests.length})</h2>
          <div className="divide-y divide-[#EDE5E5] dark:divide-[#362B30]">
            {followRequests.map((req) => (
              <div key={req.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <MediaFrame src={req.requesterAvatarUrl} alt={req.requesterUsername} className="w-10 h-10 rounded-full object-cover" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">@{req.requesterUsername}</p>
                    <p className="text-[11px] text-[#8A7D82]">Requested to follow your private profile</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRespondFollowRequest(req, 'accepted')}
                    className="px-3 py-1.5 rounded-lg bg-[#6E3449] text-white text-xs font-medium inline-flex items-center gap-1"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => onRespondFollowRequest(req, 'rejected')}
                    className="px-3 py-1.5 rounded-lg border border-[#EDE5E5] dark:border-[#362B30] text-xs inline-flex items-center gap-1"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Activity Feed */}
      <section className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-7 h-7 text-[#A65D73] mx-auto" />
            <p className="text-sm font-medium">All caught up</p>
            <p className="text-xs text-[#8A7D82]">New likes, comments, follows, and security notices appear here.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#EDE5E5] dark:divide-[#362B30]">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-center justify-between gap-4 ${
                  !n.isRead ? 'bg-[#F3E4E8]/35 dark:bg-[#35232C]/50' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MediaFrame src={n.actorAvatarUrl} alt={n.actorUsername} className="w-10 h-10 rounded-full object-cover shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-[#292326] dark:text-[#F7F1F3]">{n.message}</p>
                    <p className="text-[11px] text-[#8A7D82] mt-0.5 capitalize">
                      {n.type.replace('_', ' ')} {!n.isRead ? '· Unread' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {!n.isRead && (
                    <button
                      type="button"
                      aria-label="Mark notification as read"
                      onClick={() => onMarkRead(n.id)}
                      className="p-2 rounded-lg text-[#6E3449] dark:text-[#D48DA3] hover:bg-[#F3E4E8]/60"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Delete notification"
                    onClick={() => onDeleteNotification(n.id)}
                    className="p-2 rounded-lg text-[#8A7D82] hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
