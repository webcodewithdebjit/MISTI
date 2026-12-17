import React, { useEffect, useMemo, useState } from 'react';
import { Search, TrendingUp, X, Clock, Heart, MessageCircle } from 'lucide-react';
import type { PostItem, UserProfile } from '../types/misti';
import { MediaFrame } from './MediaFrame';

interface ExploreSearchProps {
  mode: 'explore' | 'search';
  posts: PostItem[];
  profiles: UserProfile[];
  blockedIds: Set<string>;
  followingIds: Set<string>;
  requestedIds: Set<string>;
  likedPostIds?: Set<string>;
  recentSearches: string[];
  initialQuery?: string;
  onAddSearchHistory: (term: string) => void;
  onRemoveSearchHistory: (term: string) => void;
  onClearSearchHistory: () => void;
  onOpenAuthor: (uid: string) => void;
  onOpenPost?: (post: PostItem) => void;
  onFollowUser: (target: UserProfile) => void;
  onToggleLike: (post: PostItem) => void;
}

export const ExploreSearchViews: React.FC<ExploreSearchProps> = ({
  mode,
  posts,
  profiles,
  blockedIds,
  followingIds,
  requestedIds,
  likedPostIds,
  recentSearches,
  initialQuery = '',
  onAddSearchHistory,
  onRemoveSearchHistory,
  onClearSearchHistory,
  onOpenAuthor,
  onOpenPost,
  onFollowUser,
  onToggleLike,
}) => {
  const [queryText, setQueryText] = useState(initialQuery);
  const [mediaFilter, setMediaFilter] = useState<'all' | 'image' | 'carousel' | 'video'>('all');
  const [searchScope, setSearchScope] = useState<'all' | 'accounts' | 'hashtags' | 'interests'>('all');
  const [pageLimit, setPageLimit] = useState(9);

  useEffect(() => {
    setQueryText(initialQuery);
  }, [initialQuery]);

  const visibleProfiles = useMemo(
    () => profiles.filter((p) => !blockedIds.has(p.uid) && p.accountStatus === 'active'),
    [profiles, blockedIds]
  );

  const visiblePosts = useMemo(
    () => posts.filter((p) => !blockedIds.has(p.authorId) && !p.isRemoved),
    [posts, blockedIds]
  );

  const trendingHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of visiblePosts) {
      for (const t of p.hashtags) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag, count]) => ({ tag, count }));
  }, [visiblePosts]);

  const normalized = queryText.trim().toLowerCase().replace(/^#/, '').replace(/^@/, '');

  const filteredProfiles = useMemo(() => {
    if (!normalized) return visibleProfiles;
    return visibleProfiles.filter((p) => {
      if (searchScope === 'interests') {
        return [...p.interests, ...p.hobbies].some((i) => i.toLowerCase().includes(normalized));
      }
      return (
        p.username.toLowerCase().includes(normalized) ||
        p.displayName.toLowerCase().includes(normalized) ||
        p.interests.some((i) => i.toLowerCase().includes(normalized)) ||
        p.hobbies.some((h) => h.toLowerCase().includes(normalized))
      );
    });
  }, [visibleProfiles, normalized, searchScope]);

  const filteredPosts = useMemo(() => {
    let list = [...visiblePosts];
    if (mediaFilter !== 'all') {
      list = list.filter((p) => p.mediaType === mediaFilter);
    }
    if (normalized) {
      list = list.filter(
        (p) =>
          p.caption.toLowerCase().includes(normalized) ||
          p.authorUsername.toLowerCase().includes(normalized) ||
          p.authorDisplayName.toLowerCase().includes(normalized) ||
          p.hashtags.some((t) => t.toLowerCase().includes(normalized))
      );
    }
    return list.sort((a, b) => b.likesCount + b.savesCount - (a.likesCount + a.savesCount));
  }, [visiblePosts, mediaFilter, normalized]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (queryText.trim()) {
      onAddSearchHistory(queryText.trim());
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-8">
      {/* Header & Search Bar */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold">
              {mode === 'explore' ? 'Explore MISTI' : 'Search Community'}
            </h1>
            <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] mt-1">
              Discover creators, trending visual essays, hashtags, and shared interests.
            </p>
          </div>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A7D82] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              role="searchbox"
              aria-label="Search usernames, display names, hashtags, or interests"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search @usernames, display names, #hashtags, or interests..."
              className="w-full pl-11 pr-10 py-3 rounded-xl bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E3449]"
            />
            {queryText && (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => setQueryText('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-[#6E3449] text-white text-xs font-medium hover:bg-[#5c2a3c] transition-colors whitespace-nowrap"
          >
            Search
          </button>
        </form>

        {/* Scope & Media Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] overflow-x-auto max-w-full">
            {(['all', 'accounts', 'hashtags', 'interests'] as const).map((scope) => (
              <button
                key={scope}
                type="button"
                onClick={() => setSearchScope(scope)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  searchScope === scope
                    ? 'bg-[#6E3449] text-white'
                    : 'text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]'
                }`}
              >
                {scope}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] overflow-x-auto max-w-full">
            {(['all', 'image', 'carousel', 'video'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMediaFilter(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  mediaFilter === m
                    ? 'bg-[#F3E4E8] dark:bg-[#35232C] text-[#6E3449] dark:text-[#D48DA3]'
                    : 'text-[#8A7D82]'
                }`}
              >
                {m === 'all' ? 'All Media' : m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Searches (Search mode or when populated) */}
      {recentSearches.length > 0 && (
        <section className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Clock className="w-3.5 h-3.5 text-[#A65D73]" />
              <span>Recent Searches</span>
            </div>
            <button
              type="button"
              onClick={onClearSearchHistory}
              className="text-xs text-[#8A7D82] hover:text-[#6E3449]"
            >
              Clear history
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {recentSearches.map((term) => (
              <div
                key={term}
                className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-lg bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30] text-xs"
              >
                <button type="button" onClick={() => setQueryText(term)} className="hover:underline py-0.5">
                  {term}
                </button>
                <button
                  type="button"
                  aria-label={`Remove recent search ${term}`}
                  onClick={() => onRemoveSearchHistory(term)}
                  className="p-1 text-[#8A7D82] hover:text-rose-600 rounded"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Trending Hashtags */}
      {trendingHashtags.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <TrendingUp className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3]" />
            <h2>Trending Hashtags</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {trendingHashtags.map(({ tag, count }) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setQueryText(`#${tag}`);
                  onAddSearchHistory(`#${tag}`);
                }}
                className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] hover:border-[#A65D73] text-xs transition-colors"
              >
                <span className="font-medium text-[#6E3449] dark:text-[#D48DA3]">#{tag}</span>
                <span className="text-[#8A7D82] ml-2 tabular-nums">
                  {count} {count === 1 ? 'post' : 'posts'}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Discovered Accounts */}
      {(searchScope === 'all' || searchScope === 'accounts' || searchScope === 'interests') && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Discover Accounts ({filteredProfiles.length})</h2>
          {filteredProfiles.length === 0 ? (
            <p className="text-xs text-[#8A7D82]">No matching public creators found.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProfiles.slice(0, 6).map((prof) => {
                const isFollowing = followingIds.has(prof.uid);
                const isRequested = requestedIds.has(prof.uid);
                return (
                  <div
                    key={prof.uid}
                    className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <button type="button" onClick={() => onOpenAuthor(prof.uid)} className="shrink-0">
                        <MediaFrame
                          src={prof.avatarUrl}
                          alt={prof.displayName}
                          className="w-12 h-12 rounded-full object-cover border border-[#EDE5E5] dark:border-[#362B30]"
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onOpenAuthor(prof.uid)}
                          className="text-sm font-semibold truncate block hover:underline text-left"
                        >
                          {prof.displayName}
                        </button>
                        <p className="text-xs text-[#8A7D82] truncate">
                          @{prof.username} {prof.city ? `· ${prof.city}` : ''}
                        </p>
                        {prof.bio && (
                          <p className="text-xs text-[#292326]/80 dark:text-[#F7F1F3]/80 mt-1.5 line-clamp-2">
                            {prof.bio}
                          </p>
                        )}
                        {prof.interests.length > 0 && (
                          <p className="text-[11px] text-[#A65D73] dark:text-[#D48DA3] mt-1.5 truncate">
                            {prof.interests.join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#EDE5E5] dark:border-[#362B30]">
                      <span className="text-xs text-[#8A7D82] tabular-nums">
                        {prof.followersCount.toLocaleString()} {prof.followersCount === 1 ? 'follower' : 'followers'} · {prof.postsCount} {prof.postsCount === 1 ? 'post' : 'posts'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onFollowUser(prof)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium ${
                          isFollowing
                            ? 'bg-[#F3E4E8] dark:bg-[#35232C] text-[#6E3449] dark:text-[#D48DA3]'
                            : isRequested
                            ? 'border border-[#EDE5E5] text-[#8A7D82]'
                            : 'bg-[#6E3449] text-white'
                        }`}
                      >
                        {isFollowing ? 'Following' : isRequested ? 'Requested' : prof.isPrivate ? 'Request' : 'Follow'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Trending & Popular Posts Grid */}
      {searchScope !== 'accounts' && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Popular Posts ({filteredPosts.length})</h2>
          {filteredPosts.length === 0 ? (
            <p className="text-xs text-[#8A7D82]">No posts match your filters.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredPosts.slice(0, pageLimit).map((post) => (
                  <div
                    key={post.id}
                    className="group bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenPost?.(post)}
                      aria-label={`Open post by @${post.authorUsername}`}
                      className="text-left flex-1 flex flex-col"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#FAF7F3] dark:bg-[#171215]">
                        <MediaFrame
                          src={post.mediaUrls[0] || ''}
                          alt={post.caption || `Post by @${post.authorUsername}`}
                          mediaType={post.mediaType === 'video' ? 'video' : 'image'}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                        />
                      </div>
                      <div className="px-4 pt-4 pb-2 flex-1">
                        <p className="text-xs line-clamp-2 text-[#292326] dark:text-[#F7F1F3]">
                          {post.caption || 'Visual story'}
                        </p>
                      </div>
                    </button>
                    <div className="px-4 pb-4 flex flex-col justify-between gap-2">
                      <div className="flex items-center justify-between text-xs text-[#8A7D82] pt-2 border-t border-[#EDE5E5] dark:border-[#362B30]">
                        <button
                          type="button"
                          onClick={() => onOpenAuthor(post.authorId)}
                          className="font-medium hover:underline truncate"
                        >
                          @{post.authorUsername}
                        </button>
                        <div className="flex items-center gap-3 tabular-nums">
                          <button
                            type="button"
                            aria-label={`Like post by @${post.authorUsername}`}
                            onClick={() => onToggleLike(post)}
                            className={`inline-flex items-center gap-1 ${
                              likedPostIds?.has(post.id) ? 'text-[#6E3449] dark:text-[#D48DA3]' : 'hover:text-[#6E3449]'
                            }`}
                          >
                            <Heart className={`w-3.5 h-3.5 ${likedPostIds?.has(post.id) ? 'fill-current' : ''}`} />
                            {post.likesCount}
                          </button>
                          <span className="inline-flex items-center gap-1">
                            <MessageCircle className="w-3.5 h-3.5" />
                            {post.commentsCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {filteredPosts.length > pageLimit && (
                <div className="flex justify-center pt-4">
                  <button
                    type="button"
                    onClick={() => setPageLimit((n) => n + 9)}
                    className="px-6 py-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-white dark:bg-[#211A1E] text-xs font-medium hover:bg-[#F3E4E8]/40"
                  >
                    Show more posts
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
};
