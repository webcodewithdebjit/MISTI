import React, { useEffect, useState } from 'react';
import { X, Eye, Trash2, Bookmark, Send } from 'lucide-react';
import type { StoryItem, StoryViewer, UserProfile } from '../types/misti';
import { MediaFrame } from './MediaFrame';
import { fetchStoryViewers } from '../services/mistiService';

interface StoryViewerModalProps {
  story: StoryItem | null;
  currentUser: UserProfile | null;
  onClose: () => void;
  onReact: (story: StoryItem, emoji: string) => void;
  onReply: (story: StoryItem, text: string) => Promise<void>;
  onDelete: (story: StoryItem) => Promise<void>;
  onToggleHighlight: (story: StoryItem) => Promise<void>;
}

const STORY_REACTIONS = ['❤️', '✨', '👏', '🌹', '🔥'];

export const StoryViewerModal: React.FC<StoryViewerModalProps> = ({
  story,
  currentUser,
  onClose,
  onReact,
  onReply,
  onDelete,
  onToggleHighlight,
}) => {
  const [replyText, setReplyText] = useState('');
  const [viewers, setViewers] = useState<StoryViewer[]>([]);
  const [showViewers, setShowViewers] = useState(false);
  const [reactionSent, setReactionSent] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isAuthor = Boolean(story && currentUser && story.authorId === currentUser.uid);

  useEffect(() => {
    setShowViewers(false);
    setViewers([]);
    setReactionSent('');
    setReplyText('');
    setErrorMsg('');
    if (story && isAuthor) {
      fetchStoryViewers(story.id)
        .then(setViewers)
        .catch(() => setViewers([]));
    }
  }, [story?.id, isAuthor]);

  useEffect(() => {
    if (!story) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [story, onClose]);

  if (!story) return null;

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || busyAction) return;
    setBusyAction(true);
    setErrorMsg('');
    try {
      await onReply(story, replyText.trim());
      setReplyText('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAction = async (fn: () => Promise<void>, fallbackErr: string) => {
    if (busyAction) return;
    setBusyAction(true);
    setErrorMsg('');
    try {
      await fn();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : fallbackErr);
    } finally {
      setBusyAction(false);
    }
  };

  const hoursLeft = Math.max(1, Math.round((story.expiresAtMs - Date.now()) / 3600_000));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Story by ${story.authorUsername}`}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md h-[82vh] max-h-[760px] rounded-2xl overflow-hidden bg-[#171215] border border-white/10 flex flex-col"
      >
        {/* Progress bar */}
        <div className="absolute top-3 left-3 right-3 z-20 flex gap-1">
          <div className="h-0.5 flex-1 bg-white/30 rounded-full overflow-hidden">
            <div className="h-full w-full bg-white rounded-full" />
          </div>
        </div>

        {/* Header */}
        <div className="relative z-20 flex items-center justify-between px-4 pt-6 pb-3 bg-gradient-to-b from-black/75 to-transparent text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <MediaFrame
              src={story.authorAvatarUrl}
              alt={story.authorUsername}
              className="w-9 h-9 rounded-full object-cover border border-white/25 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">@{story.authorUsername}</p>
              <p className="text-[11px] text-white/75 tabular-nums">
                {story.isHighlight ? `Highlight · ${story.highlightTitle || 'Saved'}` : `${hoursLeft}h remaining`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isAuthor && (
              <>
                <button
                  type="button"
                  disabled={busyAction}
                  aria-label="Toggle story highlight"
                  onClick={() => handleAction(() => onToggleHighlight(story), 'Unable to update highlight.')}
                  className={`p-2 rounded-full transition-colors disabled:opacity-50 ${
                    story.isHighlight ? 'bg-[#6E3449] text-white' : 'bg-black/40 text-white/80 hover:text-white'
                  }`}
                >
                  <Bookmark className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={busyAction}
                  aria-label="Delete story"
                  onClick={() => handleAction(() => onDelete(story), 'Unable to delete story.')}
                  className="p-2 rounded-full bg-black/40 text-white/80 hover:text-rose-300 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              aria-label="Close story viewer"
              onClick={onClose}
              className="p-2 rounded-full bg-black/40 text-white hover:bg-black/60"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Media */}
        <div className="flex-1 relative overflow-hidden flex items-center justify-center bg-black">
          <MediaFrame
            src={story.mediaUrl}
            alt={story.caption || `Story by ${story.authorUsername}`}
            mediaType={story.mediaType}
            className="w-full h-full object-cover"
          />
          {story.caption && (
            <div className="absolute bottom-4 left-4 right-4 bg-black/60 backdrop-blur-sm text-white text-sm px-4 py-2.5 rounded-xl">
              {story.caption}
            </div>
          )}
        </div>

        {/* Footer Interactions */}
        <div className="relative z-20 p-4 bg-[#171215] border-t border-white/10 text-white space-y-3">
          {errorMsg && <p className="text-xs text-rose-300">{errorMsg}</p>}
          {isAuthor ? (
            <div>
              <button
                type="button"
                onClick={() => setShowViewers((v) => !v)}
                className="flex items-center gap-2 text-xs text-white/85 hover:text-white"
              >
                <Eye className="w-4 h-4" />
                <span className="tabular-nums">{story.viewsCount} views</span>
              </button>
              {showViewers && (
                <div className="mt-2 max-h-28 overflow-y-auto space-y-1.5 text-xs">
                  {viewers.length === 0 ? (
                    <p className="text-white/60">No recorded viewers yet.</p>
                  ) : (
                    viewers.map((v) => (
                      <div key={v.viewerId} className="flex items-center gap-2">
                        <MediaFrame src={v.viewerAvatarUrl} alt={v.viewerUsername} className="w-5 h-5 rounded-full object-cover" />
                        <span>@{v.viewerUsername}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {STORY_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setReactionSent(emoji);
                        onReact(story, emoji);
                      }}
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-base transition-transform hover:scale-110 ${
                        reactionSent === emoji ? 'bg-[#6E3449]' : 'bg-white/10'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                {reactionSent && <span className="text-xs text-[#D48DA3]">Sent {reactionSent}</span>}
              </div>

              <form onSubmit={handleReplySubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="Reply to story"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Send a reply..."
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-white/10 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-1 focus:ring-[#A65D73]"
                />
                <button
                  type="submit"
                  disabled={busyAction || !replyText.trim()}
                  aria-label="Send story reply"
                  className="p-2.5 rounded-xl bg-[#6E3449] text-white hover:bg-[#5c2a3c] disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
