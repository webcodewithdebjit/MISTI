export type AppRoute =
  | 'home'
  | 'explore'
  | 'search'
  | 'stories'
  | 'messages'
  | 'notifications'
  | 'create'
  | 'profile'
  | 'settings'
  | 'admin';

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  coverUrl: string;
  interests: string[];
  hobbies: string[];
  city: string;
  website: string;
  isPrivate: boolean;
  isVerified: boolean;
  whoCanFollow: 'everyone' | 'approved';
  whoCanMessage: 'everyone' | 'followers' | 'nobody';
  showOnlineStatus: boolean;
  showReadReceipts: boolean;
  accountStatus: 'active' | 'suspended';
  followersCount: number;
  followingCount: number;
  postsCount: number;
  isAdultVerified: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PrivateUserInfo {
  uid: string;
  email: string;
  dob: string;
  ageGroup: 'teen_13_17' | 'adult_18_plus';
  dobLocked: boolean;
  termsAcceptedAtMs: number;
}

export interface UserPreference {
  uid: string;
  theme: 'light' | 'dark';
  notifyFollows: boolean;
  notifyLikes: boolean;
  notifyComments: boolean;
  notifyMessages: boolean;
  notifyStories: boolean;
  notifySecurity: boolean;
  hideSensitiveContent: boolean;
}

export interface PrivacySetting {
  uid: string;
  isPrivate: boolean;
  whoCanFollow: 'everyone' | 'approved';
  whoCanMessage: 'everyone' | 'followers' | 'nobody';
  showOnlineStatus: boolean;
  showReadReceipts: boolean;
  allowTagging: 'everyone' | 'followers' | 'nobody';
  accountVisibility: 'discoverable' | 'hidden_from_explore';
  hideStoriesFrom: string[];
}

export interface PostItem {
  id: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  caption: string;
  hashtags: string[];
  mediaUrls: string[];
  mediaType: 'image' | 'video' | 'carousel' | 'text';
  visibility: 'public' | 'followers' | 'private';
  isSensitive: boolean;
  likesCount: number;
  commentsCount: number;
  savesCount: number;
  isRemoved: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorUsername: string;
  authorAvatarUrl: string;
  parentCommentId?: string;
  content: string;
  likesCount: number;
  isRemoved: boolean;
  createdAtMs: number;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorUsername: string;
  authorAvatarUrl: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  visibility: 'public' | 'followers';
  isHighlight: boolean;
  highlightTitle?: string;
  viewsCount: number;
  expiresAtMs: number;
  createdAtMs: number;
}

export interface StoryViewer {
  viewerId: string;
  viewerUsername: string;
  viewerAvatarUrl: string;
  viewedAtMs: number;
}

export interface FollowRequestItem {
  id: string;
  requesterId: string;
  requesterUsername: string;
  requesterAvatarUrl: string;
  targetId: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAtMs: number;
}

export interface ConversationItem {
  id: string;
  memberIds: string[];
  initiatorId: string;
  isRequest: boolean;
  lastMessageText: string;
  lastMessageAtMs: number;
  updatedAtMs: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  mediaUrl?: string;
  replyToId?: string;
  replyPreview?: string;
  reactionEmoji?: string;
  isUnsent: boolean;
  readBy: string[];
  createdAtMs: number;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  actorUsername: string;
  actorAvatarUrl: string;
  type: 'follow' | 'follow_request' | 'like' | 'comment' | 'reply' | 'message' | 'story_reaction' | 'security';
  targetId?: string;
  message: string;
  isRead: boolean;
  createdAtMs: number;
}

export type ReportTargetType = 'account' | 'post' | 'comment' | 'message';
export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'impersonation'
  | 'fake_account'
  | 'bullying'
  | 'harmful_content'
  | 'privacy_violation'
  | 'other';

export interface ReportItem {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  targetOwnerId?: string;
  reason: ReportReason;
  explanation: string;
  status: 'pending' | 'under_review' | 'resolved' | 'dismissed';
  createdAtMs: number;
}

export interface ModerationActionItem {
  id: string;
  adminId: string;
  reportId?: string;
  targetType: ReportTargetType;
  targetId: string;
  targetUserId: string;
  action: 'warn' | 'remove_content' | 'suspend_user' | 'restore_user' | 'dismiss';
  reason: string;
  createdAtMs: number;
}

export interface AppealItem {
  id: string;
  userId: string;
  moderationActionId: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  createdAtMs: number;
}

export interface UserSessionItem {
  id: string;
  userId: string;
  deviceLabel: string;
  isActive: boolean;
  lastActiveAtMs: number;
  createdAtMs: number;
}

export interface AuditLogItem {
  id: string;
  adminId: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAtMs: number;
}
