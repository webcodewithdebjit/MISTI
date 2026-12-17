import React, { memo, useEffect, useRef, useState } from 'react';
import {
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  Flag,
  Trash2,
  Edit3,
  BadgeCheck,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { PostComment, PostItem, UserProfile } from '../types/misti';
import { MediaFrame } from './MediaFrame';
import { fetchPostComments } from '../services/mistiService';
import { clampSlideIndex, formatRelativeTime } from '../utils/validation';

interface PostCardProps {
  post: PostItem;
  currentUser: UserProfile | null;
  authorIsVerified?: boolean;
  isLiked: boolean;
  isSaved: boolean;
  onToggleLike: (post: PostItem) => void;
  onToggleSave: (post: PostItem) => void;
  onAddComment: (post: PostItem, content: string, parentId?: string) => Promise<PostComment | null>;
  onDeletePost: (post: PostItem) => void;
  onEditPost: (post: PostItem, newCaption: string) => Promise<void>;
  onReportPost: (post: PostItem) => void;
  onOpenAuthor: (uid: string) => void;
  onSelectHashtag: (tag: string) => void;
}

export const PostCard: React.FC<PostCardProps> = memo(({
  post,
  currentUser,
  authorIsVerified = false,
  isLiked,
  isSaved,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onDeletePost,
  onEditPost,
  onReportPost,
  onOpenAuthor,
  onSelectHashtag,
}) => {
  const [slideIndex, setSlideIndex] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentsError, setCommentsError] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [replyingTo, setReplyingTo] = useState<PostComment | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editCaption, setEditCaption] = useState(post.caption);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const isOwner = Boolean(currentUser && currentUser.uid === post.authorId);
  const safeSlideIndex = clampSlideIndex(slideIndex, post.mediaUrls.length);

  useEffect(() => {
    setEditCaption(post.caption);
  }, [post.caption]);

  useEffect(() => {
    setSlideIndex((prev) => clampSlideIndex(prev, post.mediaUrls.length));
  }, [post.mediaUrls.length]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const loadCommentsList = async () => {
    setLoadingComments(true);
    setCommentsError('');
    try {
      const list = await fetchPostComments(post.id);
      setComments(list);
    } catch {
      setCommentsError('Unable to load comments right now.');
    } finally {
      setLoadingComments(false);
    }
  };

  const handleToggleComments = async () => {
    const next = !showComments;
    setShowComments(next);
    if (next && (comments.length === 0 || commentsError)) {
      await loadCommentsList();
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim() || postingComment) return;
    setPostingComment(true);
    try {
      const created = await onAddComment(post, commentInput.trim(), replyingTo?.id);
      if (created) {
        setComments((prev) => [...prev, created]);
        setCommentInput('');
        setReplyingTo(null);
      }
    } finally {
      setPostingComment(false);
    }
  };

  const handleShare = () => {
    const url = `${window.location.origin}/?post=${post.id}`;
    navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopiedNotice(true);
    if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => setCopiedNotice(false), 2000);
  };

  const handleSaveEdit = async () => {
    const trimmed = editCaption.trim();
    if (!trimmed && post.mediaUrls.length === 0) {
      setEditError('Text posts require a caption.');
      return;
    }
    setEditError('');
    setSavingEdit(true);
    try {
      await onEditPost(post, editCaption);
      setEditing(false);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : 'Unable to save post changes.');
    } finally {
      setSavingEdit(false);
    }
  };

  const relativeTime = formatRelativeTime(post.createdAtMs);

  return (
    <motion.article
      id={`post-${post.id}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 sm:px-5 py-4 gap-2">
        <button
          type="button"
          onClick={() => onOpenAuthor(post.authorId)}
          className="flex items-center gap-3 text-left min-w-0 rounded-xl"
        >
          <MediaFrame
            src={post.authorAvatarUrl}
            alt={post.authorDisplayName}
            className="w-10 h-10 rounded-full object-cover border border-[#EDE5E5] dark:border-[#362B30] shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold truncate">{post.authorDisplayName}</span>
              {authorIsVerified && (
                <BadgeCheck
                  aria-label="Verified creator"
                  className="w-3.5 h-3.5 text-[#6E3449] dark:text-[#D48DA3] shrink-0"
                />
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#8A7D82] dark:text-[#B2A3A9]">
              <span className="truncate">@{post.authorUsername}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums shrink-0">{relativeTime}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize shrink-0">{post.visibility}</span>
            </div>
          </div>
        </button>

        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            aria-label={`More options for post by ${post.authorUsername}`}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#8A7D82] hover:bg-[#FAF7F3] dark:hover:bg-[#171215]"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-xl shadow-lg py-1.5 z-20">
              {isOwner && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditError('');
                      setEditing(true);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs flex items-center gap-2 hover:bg-[#FAF7F3] dark:hover:bg-[#171215]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit post
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDeletePost(post);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-rose-600 flex items-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete post
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onReportPost(post);
                }}
                className="w-full px-3.5 py-2 text-left text-xs text-[#6E3449] dark:text-[#D48DA3] flex items-center gap-2 hover:bg-[#FAF7F3] dark:hover:bg-[#171215]"
              >
                <Flag className="w-3.5 h-3.5" />
                Report post
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Media Carousel */}
      {post.mediaUrls.length > 0 && (
        <div className="relative bg-[#FAF7F3] dark:bg-[#171215] aspect-[4/3] overflow-hidden">
          <MediaFrame
            src={post.mediaUrls[safeSlideIndex]}
            alt={post.caption || `Post by ${post.authorDisplayName}`}
            mediaType={post.mediaType === 'video' ? 'video' : 'image'}
            className="w-full h-full object-cover"
          />
          {post.mediaUrls.length > 1 && (
            <>
              {safeSlideIndex > 0 && (
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() => setSlideIndex((i) => clampSlideIndex(i - 1, post.mediaUrls.length))}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black/75"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}
              {safeSlideIndex < post.mediaUrls.length - 1 && (
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => setSlideIndex((i) => clampSlideIndex(i + 1, post.mediaUrls.length))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black/75"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 px-2.5 py-1 rounded-full bg-black/45">
                {post.mediaUrls.map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 h-1.5 rounded-full ${idx === safeSlideIndex ? 'bg-white' : 'bg-white/45'}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Actions & Caption */}
      <div className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              aria-label={isLiked ? `Unlike post by ${post.authorUsername}` : `Like post by ${post.authorUsername}`}
              onClick={() => onToggleLike(post)}
              className={`inline-flex items-center gap-1.5 py-1 text-xs font-medium transition-colors ${
                isLiked ? 'text-[#6E3449] dark:text-[#D48DA3]' : 'text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]'
              }`}
            >
              <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
              <span className="tabular-nums">{post.likesCount}</span>
            </button>

            <button
              type="button"
              aria-label={`Comments on post by ${post.authorUsername}`}
              aria-expanded={showComments}
              onClick={handleToggleComments}
              className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]"
            >
              <MessageCircle className="w-5 h-5" />
              <span className="tabular-nums">{post.commentsCount}</span>
            </button>

            <button
              type="button"
              aria-label={`Share post by ${post.authorUsername}`}
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]"
            >
              <Share2 className="w-4 h-4" />
              {copiedNotice && <span className="text-[#6E3449] dark:text-[#D48DA3]">Copied</span>}
            </button>
          </div>

          <button
            type="button"
            aria-label={isSaved ? 'Remove bookmark' : 'Save post'}
            onClick={() => onToggleSave(post)}
            className={`inline-flex items-center gap-1 p-1 text-xs font-medium ${
              isSaved ? 'text-[#6E3449] dark:text-[#D48DA3]' : 'text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]'
            }`}
          >
            <Bookmark className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>

        {editing ? (
          <div className="space-y-2">
            {editError && <p className="text-xs text-rose-600">{editError}</p>}
            <textarea
              aria-label="Edit post caption"
              rows={3}
              maxLength={2200}
              value={editCaption}
              onChange={(e) => setEditCaption(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => {
                  setEditCaption(post.caption);
                  setEditError('');
                  setEditing(false);
                }}
                className="px-3 py-1.5 text-xs text-[#8A7D82]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={handleSaveEdit}
                className="px-4 py-1.5 rounded-lg bg-[#6E3449] text-white text-xs font-medium disabled:opacity-60"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        ) : (
          post.caption && (
            <p className="text-sm leading-relaxed text-[#292326] dark:text-[#F7F1F3] break-words">
              <span className="font-semibold mr-2">@{post.authorUsername}</span>
              {post.caption}
            </p>
          )
        )}

        {post.hashtags.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#A65D73] dark:text-[#D48DA3]">
            {post.hashtags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onSelectHashtag(tag)}
                className="hover:underline"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        {/* Comments drawer */}
        {showComments && (
          <div className="pt-3 border-t border-[#EDE5E5] dark:border-[#362B30] space-y-3">
            {loadingComments ? (
              <p className="text-xs text-[#8A7D82]">Loading comments...</p>
            ) : commentsError ? (
              <div className="flex items-center justify-between text-xs text-rose-600">
                <span>{commentsError}</span>
                <button type="button" onClick={loadCommentsList} className="underline">
                  Retry
                </button>
              </div>
            ) : comments.length === 0 ? (
              <p className="text-xs text-[#8A7D82]">No comments yet. Start the conversation.</p>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className={`text-xs space-y-0.5 ${c.parentCommentId ? 'pl-4 border-l border-[#EDE5E5] dark:border-[#362B30]' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 break-words">
                        <span className="font-semibold mr-1.5">@{c.authorUsername}</span>
                        <span className="text-[#292326] dark:text-[#F7F1F3]">{c.content}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReplyingTo(c)}
                        className="px-2 py-1 text-[11px] text-[#8A7D82] hover:text-[#6E3449] shrink-0"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleCommentSubmit} className="space-y-1.5">
              {replyingTo && (
                <div className="flex items-center justify-between text-[11px] text-[#8A7D82]">
                  <span>Replying to @{replyingTo.authorUsername}</span>
                  <button type="button" onClick={() => setReplyingTo(null)} className="underline">
                    Cancel
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label="Write a comment"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Write a thoughtful comment..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs focus:outline-none focus:ring-1 focus:ring-[#6E3449]"
                />
                <button
                  type="submit"
                  disabled={postingComment || !commentInput.trim()}
                  className="px-4 py-2 rounded-xl bg-[#6E3449] text-white text-xs font-medium hover:bg-[#5c2a3c] disabled:opacity-50 shrink-0"
                >
                  {postingComment ? '...' : 'Post'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </motion.article>
  );
});

