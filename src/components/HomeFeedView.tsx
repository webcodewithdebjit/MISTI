import React from 'react';
import { Plus, Sparkles, UserPlus } from 'lucide-react';
import type { PostComment, PostItem, StoryItem, UserProfile } from '../types/misti';
import { MediaFrame } from './MediaFrame';
import { PostCard } from './PostCard';

interface HomeFeedViewProps {
  currentUser: UserProfile | null;
  posts: PostItem[];
  stories: StoryItem[];
  suggestedProfiles: UserProfile[];
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  likedPostIds: Set<string>;
  savedPostIds: Set<string>;
  followingIds: Set<string>;
  requestedIds: Set<string>;
  verifiedAuthorIds?: Set<string>;
  feedFilter: 'all' | 'following';
  onChangeFeedFilter: (filter: 'all' | 'following') => void;
  onLoadMore: () => void;
  onOpenStory: (story: StoryItem) => void;
  onOpenCreateStory: () => void;
  onOpenCreatePost: () => void;
  onToggleLike: (post: PostItem) => void;
  onToggleSave: (post: PostItem) => void;
  onAddComment: (post: PostItem, content: string, parentId?: string) => Promise<PostComment | null>;
  onDeletePost: (post: PostItem) => void;
  onEditPost: (post: PostItem, newCaption: string) => Promise<void>;
  onReportPost: (post: PostItem) => void;
  onOpenAuthor: (uid: string) => void;
  onSelectHashtag: (tag: string) => void;
  onFollowUser: (target: UserProfile) => void;
}

export const HomeFeedView: React.FC<HomeFeedViewProps> = ({
  currentUser,
  posts,
  stories,
  suggestedProfiles,
  loading,
  hasMore,
  loadingMore,
  likedPostIds,
  savedPostIds,
  followingIds,
  requestedIds,
  verifiedAuthorIds,
  feedFilter,
  onChangeFeedFilter,
  onLoadMore,
  onOpenStory,
  onOpenCreateStory,
  onOpenCreatePost,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onDeletePost,
  onEditPost,
  onReportPost,
  onOpenAuthor,
  onSelectHashtag,
  onFollowUser,
}) => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 xl:grid-cols-[minmax(0,680px)_340px] gap-8 justify-center">
      {/* Main Feed Column */}
      <div className="space-y-6">
        {/* Stories Strip */}
        <section
          aria-label="Stories"
          className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-4"
        >
          <div className="flex items-center gap-4 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={onOpenCreateStory}
              className="flex flex-col items-center gap-1.5 shrink-0 group"
            >
              <div className="w-16 h-16 rounded-full border-2 border-dashed border-[#A65D73] flex items-center justify-center bg-[#F3E4E8]/50 dark:bg-[#35232C] text-[#6E3449] dark:text-[#D48DA3] group-hover:scale-105 transition-transform">
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-medium text-[#292326] dark:text-[#F7F1F3] max-w-[68px] truncate">
                Your Story
              </span>
            </button>

            {stories.map((story) => (
              <button
                key={story.id}
                type="button"
                onClick={() => onOpenStory(story)}
                className="flex flex-col items-center gap-1.5 shrink-0 group"
              >
                <div className="p-[2.5px] rounded-full story-ring group-hover:scale-105 transition-transform">
                  <div className="p-[2px] rounded-full bg-white dark:bg-[#211A1E]">
                    <MediaFrame
                      src={story.authorAvatarUrl}
                      alt={story.authorUsername}
                      className="w-14 h-14 rounded-full object-cover"
                    />
                  </div>
                </div>
                <span className="text-[11px] text-[#8A7D82] dark:text-[#B2A3A9] max-w-[68px] truncate">
                  {story.authorUsername}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Mobile & Tablet Suggested Creators Strip */}
        {suggestedProfiles.length > 0 && (
          <section
            aria-label="Suggested creators"
            className="xl:hidden bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold">Suggested Creators</h2>
              <span className="text-[11px] text-[#8A7D82]">Community</span>
            </div>
            <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
              {suggestedProfiles.map((prof) => {
                const isFollowing = followingIds.has(prof.uid);
                const isRequested = requestedIds.has(prof.uid);
                return (
                  <div
                    key={prof.uid}
                    className="w-44 shrink-0 p-3 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30] flex flex-col justify-between gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenAuthor(prof.uid)}
                      className="flex items-center gap-2 text-left min-w-0"
                    >
                      <MediaFrame
                        src={prof.avatarUrl}
                        alt={prof.displayName}
                        className="w-9 h-9 rounded-full object-cover border border-[#EDE5E5] dark:border-[#362B30] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{prof.displayName}</p>
                        <p className="text-[11px] text-[#8A7D82] truncate">@{prof.username}</p>
                        <p className="text-[10px] text-[#8A7D82]/90 tabular-nums">
                          {prof.followersCount.toLocaleString()} {prof.followersCount === 1 ? 'follower' : 'followers'}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onFollowUser(prof)}
                      className={`w-full py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                        isFollowing
                          ? 'bg-[#F3E4E8] dark:bg-[#35232C] text-[#6E3449] dark:text-[#D48DA3]'
                          : isRequested
                          ? 'border border-[#EDE5E5] dark:border-[#362B30] text-[#8A7D82]'
                          : 'bg-[#6E3449] text-white hover:bg-[#5c2a3c]'
                      }`}
                    >
                      {isFollowing ? 'Following' : isRequested ? 'Requested' : prof.isPrivate ? 'Request' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Feed Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30]">
            <button
              type="button"
              onClick={() => onChangeFeedFilter('all')}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                feedFilter === 'all'
                  ? 'bg-[#6E3449] text-white'
                  : 'text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]'
              }`}
            >
              Discover Feed
            </button>
            <button
              type="button"
              onClick={() => onChangeFeedFilter('following')}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                feedFilter === 'following'
                  ? 'bg-[#6E3449] text-white'
                  : 'text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]'
              }`}
            >
              Following
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCreatePost}
            className="px-4 py-2 rounded-xl bg-[#6E3449] hover:bg-[#5c2a3c] text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            New Post
          </button>
        </div>

        {/* Feed Posts */}
        {loading ? (
          <div className="space-y-6" aria-label="Loading posts">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 space-y-4 animate-pulse"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#EDE5E5] dark:bg-[#362B30]" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3 w-32 bg-[#EDE5E5] dark:bg-[#362B30] rounded" />
                    <div className="h-2.5 w-20 bg-[#EDE5E5] dark:bg-[#362B30] rounded" />
                  </div>
                </div>
                <div className="aspect-[4/3] rounded-xl bg-[#FAF7F3] dark:bg-[#171215]" />
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-10 text-center space-y-3">
            <Sparkles className="w-8 h-8 text-[#A65D73] mx-auto" />
            <h3 className="font-display text-2xl font-semibold">
              {feedFilter === 'following' ? 'Follow creators to curate your feed' : 'No posts match this view yet'}
            </h3>
            <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] max-w-sm mx-auto">
              Publish your first visual note or follow creators from Discover to fill this feed.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onOpenCreatePost}
                className="px-5 py-2.5 rounded-xl bg-[#6E3449] text-white text-xs font-medium"
              >
                Create First Post
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUser={currentUser}
                authorIsVerified={verifiedAuthorIds?.has(post.authorId) ?? false}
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
            ))}

            {hasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={loadingMore}
                  className="px-6 py-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-white dark:bg-[#211A1E] text-xs font-medium hover:bg-[#F3E4E8]/50 transition-colors"
                >
                  {loadingMore ? 'Loading more...' : 'Load older posts'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Rail (Desktop) */}
      <aside className="hidden xl:block space-y-6">
        <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Suggested Creators</h2>
            <span className="text-xs text-[#8A7D82]">Community</span>
          </div>

          {suggestedProfiles.length === 0 ? (
            <p className="text-xs text-[#8A7D82] leading-relaxed">
              No other registered creators to suggest yet.
            </p>
          ) : (
            <div className="space-y-3.5">
              {suggestedProfiles.map((prof) => {
                const isFollowing = followingIds.has(prof.uid);
                const isRequested = requestedIds.has(prof.uid);
                return (
                  <div key={prof.uid} className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenAuthor(prof.uid)}
                      className="flex items-center gap-2.5 min-w-0 text-left"
                    >
                      <MediaFrame
                        src={prof.avatarUrl}
                        alt={prof.displayName}
                        className="w-10 h-10 rounded-full object-cover border border-[#EDE5E5] dark:border-[#362B30] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{prof.displayName}</p>
                        <p className="text-[11px] text-[#8A7D82] truncate">@{prof.username}</p>
                        <p className="text-[10px] text-[#8A7D82]/90 tabular-nums">
                          {prof.followersCount.toLocaleString()} {prof.followersCount === 1 ? 'follower' : 'followers'}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onFollowUser(prof)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                        isFollowing
                          ? 'bg-[#F3E4E8] dark:bg-[#35232C] text-[#6E3449] dark:text-[#D48DA3]'
                          : isRequested
                          ? 'border border-[#EDE5E5] dark:border-[#362B30] text-[#8A7D82]'
                          : 'bg-[#6E3449] text-white hover:bg-[#5c2a3c]'
                      }`}
                    >
                      {isFollowing ? 'Following' : isRequested ? 'Requested' : prof.isPrivate ? 'Request' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[#F3E4E8]/55 dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6E3449] dark:text-[#D48DA3]">
            <UserPlus className="w-4 h-4" />
            <span>MISTI Community Promise</span>
          </div>
          <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] leading-relaxed">
            Chronological discovery, blocked accounts hidden across search, and transparent moderation appeals.
          </p>
        </div>
      </aside>
    </div>
  );
};
