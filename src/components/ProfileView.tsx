import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  Link as LinkIcon,
  Lock,
  Globe,
  BadgeCheck,
  MessageCircle,
  Share2,
  Ban,
  Flag,
  Edit3,
  X,
  Upload,
} from 'lucide-react';
import type { PostComment, PostItem, StoryItem, UserProfile } from '../types/misti';
import { MediaFrame } from './MediaFrame';
import { PostCard } from './PostCard';
import { canViewProfileContent, isSafeMediaOrLinkUrl, sanitizeText } from '../utils/validation';
import { fetchProfileConnectionIds, uploadMediaFile } from '../services/mistiService';

interface ProfileViewProps {
  profile: UserProfile | null;
  currentUser: UserProfile | null;
  allProfiles: UserProfile[];
  userPosts: PostItem[];
  savedPosts: PostItem[];
  userHighlights: StoryItem[];
  isFollowing: boolean;
  isRequested: boolean;
  isBlocked: boolean;
  likedPostIds: Set<string>;
  savedPostIds: Set<string>;
  onFollowToggle: (target: UserProfile) => void;
  onCancelRequest: (target: UserProfile) => void;
  onMessageUser: (target: UserProfile) => void;
  onBlockUser: (target: UserProfile) => void;
  onReportUser: (target: UserProfile) => void;
  onUpdateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onToggleLike: (post: PostItem) => void;
  onToggleSave: (post: PostItem) => void;
  onAddComment: (post: PostItem, content: string, parentId?: string) => Promise<PostComment | null>;
  onDeletePost: (post: PostItem) => void;
  onEditPost: (post: PostItem, newCaption: string) => Promise<void>;
  onReportPost: (post: PostItem) => void;
  onOpenStory: (story: StoryItem) => void;
  onOpenAuthor: (uid: string) => void;
  onSelectHashtag: (tag: string) => void;
  onRequireAuth: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  currentUser,
  allProfiles,
  userPosts,
  savedPosts,
  userHighlights,
  isFollowing,
  isRequested,
  isBlocked,
  likedPostIds,
  savedPostIds,
  onFollowToggle,
  onCancelRequest,
  onMessageUser,
  onBlockUser,
  onReportUser,
  onUpdateProfile,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onDeletePost,
  onEditPost,
  onReportPost,
  onOpenStory,
  onOpenAuthor,
  onSelectHashtag,
  onRequireAuth,
}) => {
  const [tab, setTab] = useState<'posts' | 'saved' | 'highlights'>('posts');
  const [editOpen, setEditOpen] = useState(false);
  const [followModal, setFollowModal] = useState<'followers' | 'following' | null>(null);
  const [copied, setCopied] = useState(false);

  // Edit state
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [city, setCity] = useState(profile?.city || '');
  const [website, setWebsite] = useState(profile?.website || '');
  const [interestsStr, setInterestsStr] = useState(profile?.interests.join(', ') || '');
  const [hobbiesStr, setHobbiesStr] = useState(profile?.hobbies.join(', ') || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [coverUrl, setCoverUrl] = useState(profile?.coverUrl || '');
  const [isPrivate, setIsPrivate] = useState(Boolean(profile?.isPrivate));
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [connectionIds, setConnectionIds] = useState<string[] | null>(null);
  const [loadingConnections, setLoadingConnections] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!followModal && !editOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFollowModal(null);
        setEditOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [followModal, editOpen]);

  useEffect(() => {
    if (!followModal || !profile) {
      setConnectionIds(null);
      return;
    }
    if (!currentUser) {
      setConnectionIds(null);
      return;
    }
    let active = true;
    setLoadingConnections(true);
    fetchProfileConnectionIds(profile.uid, followModal)
      .then((ids) => {
        if (active) setConnectionIds(ids);
      })
      .finally(() => {
        if (active) setLoadingConnections(false);
      });
    return () => {
      active = false;
    };
  }, [followModal, profile?.uid, currentUser?.uid]);

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">Sign in to view your MISTI profile</h1>
        <p className="text-xs text-[#8A7D82]">Customize your portfolio, bio, interests, and privacy settings.</p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-6 py-2.5 rounded-xl bg-[#6E3449] text-white text-xs font-medium"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  const isOwnProfile = Boolean(currentUser && currentUser.uid === profile.uid);
  const canViewPrivateContent = canViewProfileContent({
    isOwnProfile,
    isPrivate: profile.isPrivate,
    isFollowing,
  });

  const openEditor = () => {
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setBio(profile.bio);
    setCity(profile.city);
    setWebsite(profile.website);
    setInterestsStr(profile.interests.join(', '));
    setHobbiesStr(profile.hobbies.join(', '));
    setAvatarUrl(profile.avatarUrl);
    setCoverUrl(profile.coverUrl);
    setIsPrivate(profile.isPrivate);
    setEditError('');
    setEditOpen(true);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'avatar' | 'cover') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !currentUser) return;
    try {
      const url = await uploadMediaFile(currentUser.uid, file);
      if (target === 'avatar') setAvatarUrl(url);
      else setCoverUrl(url);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : 'Image upload failed.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,30}$/.test(cleanUsername)) {
      setEditError('Username must be 3–30 chars (lowercase letters, numbers, _ or .).');
      return;
    }
    if (website.trim() && !isSafeMediaOrLinkUrl(website)) {
      setEditError('Website must be a valid https:// or http:// link.');
      return;
    }
    setSaving(true);
    setEditError('');
    try {
      await onUpdateProfile({
        displayName: sanitizeText(displayName, 60) || profile.displayName,
        username: cleanUsername,
        bio: sanitizeText(bio, 300),
        city: sanitizeText(city, 80),
        website: website.trim().slice(0, 200),
        interests: interestsStr
          .split(',')
          .map((s) => sanitizeText(s, 30))
          .filter(Boolean)
          .slice(0, 12),
        hobbies: hobbiesStr
          .split(',')
          .map((s) => sanitizeText(s, 30))
          .filter(Boolean)
          .slice(0, 12),
        avatarUrl: avatarUrl || profile.avatarUrl,
        coverUrl: coverUrl || profile.coverUrl,
        isPrivate,
      });
      setEditOpen(false);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleShareProfile = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/?user=${profile.username}`).catch(() => undefined);
    setCopied(true);
    if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Profile Header Card */}
      <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl overflow-hidden">
        <div className="h-44 sm:h-56 bg-[#F3E4E8] dark:bg-[#35232C] relative">
          <MediaFrame src={profile.coverUrl} alt={`${profile.displayName} cover`} className="w-full h-full object-cover" />
        </div>

        <div className="px-4 sm:px-6 pb-6">
          <div className="flex flex-wrap items-end justify-between gap-4 -mt-12 relative z-10">
            <MediaFrame
              src={profile.avatarUrl}
              alt={profile.displayName}
              className="w-24 h-24 rounded-full object-cover border-4 border-white dark:border-[#211A1E] shadow-sm"
            />

            <div className="flex flex-wrap items-center gap-2 pt-3">
              {isOwnProfile ? (
                <button
                  type="button"
                  onClick={openEditor}
                  className="px-4 py-2 rounded-xl bg-[#6E3449] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#5c2a3c]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Profile
                </button>
              ) : (
                <>
                  {isRequested ? (
                    <button
                      type="button"
                      onClick={() => onCancelRequest(profile)}
                      className="px-4 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] text-xs font-medium"
                    >
                      Cancel Request
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onFollowToggle(profile)}
                      className={`px-5 py-2 rounded-xl text-xs font-medium ${
                        isFollowing
                          ? 'bg-[#F3E4E8] dark:bg-[#35232C] text-[#6E3449] dark:text-[#D48DA3]'
                          : 'bg-[#6E3449] text-white hover:bg-[#5c2a3c]'
                      }`}
                    >
                      {isFollowing ? 'Following' : profile.isPrivate ? 'Request Follow' : 'Follow'}
                    </button>
                  )}

                  {profile.whoCanMessage !== 'nobody' && !isBlocked && (
                    <button
                      type="button"
                      onClick={() => onMessageUser(profile)}
                      className="px-4 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#FAF7F3] dark:hover:bg-[#171215]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Message
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label={isBlocked ? 'Unblock user' : 'Block user'}
                    onClick={() => onBlockUser(profile)}
                    className={`px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1 ${
                      isBlocked
                        ? 'border-rose-300 text-rose-600 bg-rose-50 dark:bg-rose-950/30'
                        : 'border-[#EDE5E5] dark:border-[#362B30] text-[#8A7D82] hover:text-rose-600'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    {isBlocked ? 'Blocked' : 'Block'}
                  </button>

                  <button
                    type="button"
                    aria-label="Report profile"
                    onClick={() => onReportUser(profile)}
                    className="p-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] text-[#8A7D82] hover:text-[#6E3449]"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleShareProfile}
                className="px-3.5 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                {copied ? 'Link Copied' : 'Share'}
              </button>
            </div>
          </div>

          {/* Identity & Metadata */}
          <div className="mt-4 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-semibold">{profile.displayName}</h1>
              {profile.isVerified && <BadgeCheck className="w-5 h-5 text-[#6E3449] dark:text-[#D48DA3]" />}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#8A7D82] dark:text-[#B2A3A9]">
              <span>@{profile.username}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                {profile.isPrivate ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                {profile.isPrivate ? 'Private account' : 'Public account'}
              </span>
              {profile.city && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {profile.city}
                  </span>
                </>
              )}
              {profile.website && isSafeMediaOrLinkUrl(profile.website) && (
                <>
                  <span aria-hidden="true">·</span>
                  <a
                    href={profile.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#6E3449] dark:text-[#D48DA3] hover:underline"
                  >
                    <LinkIcon className="w-3 h-3" />
                    Website
                  </a>
                </>
              )}
            </div>

            {profile.bio && (
              <p className="text-sm leading-relaxed max-w-2xl text-[#292326] dark:text-[#F7F1F3] pt-1">
                {profile.bio}
              </p>
            )}

            {(profile.interests.length > 0 || profile.hobbies.length > 0) && (
              <div className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] space-y-1 pt-1">
                {profile.interests.length > 0 && (
                  <p>
                    <span className="font-medium text-[#292326] dark:text-[#F7F1F3]">Interests:</span>{' '}
                    {profile.interests.join(' · ')}
                  </p>
                )}
                {profile.hobbies.length > 0 && (
                  <p>
                    <span className="font-medium text-[#292326] dark:text-[#F7F1F3]">Hobbies:</span>{' '}
                    {profile.hobbies.join(' · ')}
                  </p>
                )}
              </div>
            )}

            {/* Stats Row */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-sm tabular-nums">
              <span>
                <strong className="font-semibold">
                  {Math.max(userPosts.length, profile.postsCount)}
                </strong>{' '}
                <span className="text-[#8A7D82]">
                  {Math.max(userPosts.length, profile.postsCount) === 1 ? 'post' : 'posts'}
                </span>
              </span>
              <button type="button" onClick={() => setFollowModal('followers')} className="hover:underline">
                <strong className="font-semibold">{profile.followersCount}</strong>{' '}
                <span className="text-[#8A7D82]">{profile.followersCount === 1 ? 'follower' : 'followers'}</span>
              </button>
              <button type="button" onClick={() => setFollowModal('following')} className="hover:underline">
                <strong className="font-semibold">{profile.followingCount}</strong>{' '}
                <span className="text-[#8A7D82]">following</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Private gate or Tabs */}
      {!canViewPrivateContent ? (
        <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-10 text-center space-y-2">
          <Lock className="w-7 h-7 text-[#A65D73] mx-auto" />
          <h2 className="font-display text-2xl font-semibold">This account is private</h2>
          <p className="text-xs text-[#8A7D82]">
            Send a follow request to see @{profile.username}’s posts and highlights.
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] w-fit max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => setTab('posts')}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
                tab === 'posts' ? 'bg-[#6E3449] text-white' : 'text-[#8A7D82]'
              }`}
            >
              Posts
            </button>
            {isOwnProfile && (
              <button
                type="button"
                onClick={() => setTab('saved')}
                className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
                  tab === 'saved' ? 'bg-[#6E3449] text-white' : 'text-[#8A7D82]'
                }`}
              >
                Saved ({savedPosts.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('highlights')}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
                tab === 'highlights' ? 'bg-[#6E3449] text-white' : 'text-[#8A7D82]'
              }`}
            >
              Highlights ({userHighlights.length})
            </button>
          </div>

          {tab === 'highlights' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {userHighlights.length === 0 ? (
                <p className="text-xs text-[#8A7D82] col-span-full">No story highlights yet.</p>
              ) : (
                userHighlights.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onOpenStory(h)}
                    className="relative aspect-[4/5] rounded-2xl overflow-hidden border border-[#EDE5E5] dark:border-[#362B30] text-left"
                  >
                    <MediaFrame src={h.mediaUrl} alt={h.highlightTitle || 'Highlight'} className="w-full h-full object-cover" />
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 to-transparent text-white text-xs font-medium">
                      {h.highlightTitle || 'Highlight'}
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-6 max-w-2xl">
              {(tab === 'posts' ? userPosts : savedPosts).length === 0 ? (
                <p className="text-xs text-[#8A7D82]">
                  {tab === 'posts' ? 'No posts published yet.' : 'No saved posts bookmarked yet.'}
                </p>
              ) : (
                (tab === 'posts' ? userPosts : savedPosts).map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    currentUser={currentUser}
                    authorIsVerified={Boolean(allProfiles.find((p) => p.uid === post.authorId)?.isVerified)}
                    isLiked={likedPostIds.has(post.id)}
                    isSaved={savedPostIds.has(post.id)}
                    onToggleLike={onToggleLike}
                    onToggleSave={onToggleSave}
                    onAddComment={onAddComment}
                    onDeletePost={onDeletePost}
                    onEditPost={onEditPost}
                    onReportPost={onReportPost}
                    onOpenAuthor={onOpenAuthor}
                    onSelectHashtag={onSelectHashtag}
                  />
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Followers / Following Modal */}
      {followModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setFollowModal(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold capitalize">{followModal}</h3>
              <button
                type="button"
                onClick={() => setFollowModal(null)}
                aria-label="Close list"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#FAF7F3] dark:hover:bg-[#171215]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {loadingConnections ? (
                <p className="text-xs text-[#8A7D82] py-4 text-center">Loading connections...</p>
              ) : !currentUser ? (
                <p className="text-xs text-[#8A7D82] py-4 text-center">
                  Sign in to view member follower and following directories.
                </p>
              ) : !connectionIds || connectionIds.length === 0 ? (
                <p className="text-xs text-[#8A7D82] py-4 text-center">
                  No {followModal} yet.
                </p>
              ) : (
                allProfiles
                  .filter((p) => connectionIds.includes(p.uid))
                  .map((p) => (
                    <button
                      key={p.uid}
                      type="button"
                      onClick={() => {
                        setFollowModal(null);
                        onOpenAuthor(p.uid);
                      }}
                      className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-[#FAF7F3] dark:hover:bg-[#171215] text-left"
                    >
                      <MediaFrame src={p.avatarUrl} alt={p.displayName} className="w-9 h-9 rounded-full object-cover" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{p.displayName}</p>
                        <p className="text-[11px] text-[#8A7D82] truncate">@{p.username}</p>
                      </div>
                    </button>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {editOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setEditOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[88vh] overflow-y-auto bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Close edit profile"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#FAF7F3] dark:hover:bg-[#171215]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && <p className="text-xs text-rose-600">{editError}</p>}

            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="flex flex-wrap gap-3">
                <label className="cursor-pointer px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] text-xs inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  Change Avatar
                  <input type="file" accept="image/*" onChange={(e) => handleAvatarUpload(e, 'avatar')} className="sr-only" />
                </label>
                <label className="cursor-pointer px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] text-xs inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  Change Cover
                  <input type="file" accept="image/*" onChange={(e) => handleAvatarUpload(e, 'cover')} className="sr-only" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-display-name" className="block text-xs font-medium mb-1">Display name</label>
                  <input
                    id="edit-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="edit-username" className="block text-xs font-medium mb-1">Username</label>
                  <input
                    id="edit-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="edit-bio" className="block text-xs font-medium mb-1">Bio</label>
                <textarea
                  id="edit-bio"
                  rows={3}
                  maxLength={300}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-city" className="block text-xs font-medium mb-1">City (optional)</label>
                  <input
                    id="edit-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="edit-website" className="block text-xs font-medium mb-1">Website (optional)</label>
                  <input
                    id="edit-website"
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="edit-interests" className="block text-xs font-medium mb-1">Interests (comma-separated)</label>
                <input
                  id="edit-interests"
                  type="text"
                  value={interestsStr}
                  onChange={(e) => setInterestsStr(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                />
              </div>

              <div>
                <label htmlFor="edit-hobbies" className="block text-xs font-medium mb-1">Hobbies (comma-separated)</label>
                <input
                  id="edit-hobbies"
                  type="text"
                  value={hobbiesStr}
                  onChange={(e) => setHobbiesStr(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                />
              </div>

              <label className="flex items-center gap-2 text-xs cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  className="accent-[#6E3449]"
                />
                <span>Private account (approve followers manually)</span>
              </label>

              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setEditOpen(false)} className="px-4 py-2 text-xs text-[#8A7D82]">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#6E3449] text-white text-xs font-medium"
                >
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
