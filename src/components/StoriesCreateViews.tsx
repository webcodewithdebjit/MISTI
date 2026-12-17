import React, { useState } from 'react';
import { Upload, Sparkles, Clock, Image as ImageIcon, Video, ShieldCheck, X } from 'lucide-react';
import type { StoryItem, UserProfile } from '../types/misti';
import { MediaFrame } from './MediaFrame';
import { uploadMediaFile } from '../services/mistiService';
import { extractHashtags, isSafeMediaOrLinkUrl } from '../utils/validation';

interface StoriesViewProps {
  currentUser: UserProfile | null;
  stories: StoryItem[];
  onOpenStory: (story: StoryItem) => void;
  onPublishStory: (payload: {
    mediaUrl: string;
    mediaType: 'image' | 'video';
    caption: string;
    visibility: 'public' | 'followers';
    isHighlight: boolean;
    highlightTitle: string;
  }) => Promise<void>;
  onRequireAuth: () => void;
}

export const StoriesView: React.FC<StoriesViewProps> = ({
  currentUser,
  stories,
  onOpenStory,
  onPublishStory,
  onRequireAuth,
}) => {
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'followers'>('public');
  const [isHighlight, setIsHighlight] = useState(false);
  const [highlightTitle, setHighlightTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [cleanupMsg, setCleanupMsg] = useState('');

  const highlights = stories.filter((s) => s.isHighlight);
  const activeStories = stories.filter((s) => s.expiresAtMs > Date.now());

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setError('');
    setUploading(true);
    try {
      const url = await uploadMediaFile(currentUser.uid, file);
      setMediaUrl(url);
      setMediaType(file.type.startsWith('video/') ? 'video' : 'image');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!isSafeMediaOrLinkUrl(mediaUrl)) {
      setError('Please provide a valid media URL or upload an image/video.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onPublishStory({
        mediaUrl: mediaUrl.trim(),
        mediaType,
        caption,
        visibility,
        isHighlight,
        highlightTitle,
      });
      setMediaUrl('');
      setMediaType('image');
      setCaption('');
      setIsHighlight(false);
      setHighlightTitle('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not publish story.');
    } finally {
      setSubmitting(false);
    }
  };

  const runServerCleanup = async () => {
    try {
      const res = await fetch('/api/stories/cleanup', { method: 'POST' });
      const data = await res.json();
      setCleanupMsg(`Expired stories check completed (${data.purged ?? 0} purged).`);
    } catch {
      setCleanupMsg('Cleanup request could not reach server.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">Stories & Highlights</h1>
          <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] mt-1">
            Ephemeral 24-hour visual moments with server-scheduled expiry and curated highlights.
          </p>
        </div>
        <button
          type="button"
          onClick={runServerCleanup}
          className="px-4 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-white dark:bg-[#211A1E] text-xs font-medium inline-flex items-center gap-2 hover:bg-[#F3E4E8]/40"
        >
          <Clock className="w-3.5 h-3.5 text-[#6E3449] dark:text-[#D48DA3]" />
          Run 24h Expiry Sweep
        </button>
      </div>

      {cleanupMsg && (
        <div className="p-3 rounded-xl bg-[#F3E4E8] dark:bg-[#35232C] text-xs text-[#6E3449] dark:text-[#D48DA3]">
          {cleanupMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-8 items-start">
        {/* Publish Story Form */}
        <form
          onSubmit={handlePublish}
          className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3]" />
            Share a Story
          </h2>

          {error && <p className="text-xs text-rose-600">{error}</p>}

          {!currentUser ? (
            <div className="space-y-3 pt-1">
              <p className="text-xs text-[#8A7D82] leading-relaxed">
                Sign in with a verified account to upload 24-hour stories and pin permanent highlights.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="w-full py-2.5 rounded-xl bg-[#6E3449] text-white text-xs font-medium hover:bg-[#5c2a3c]"
              >
                Sign In to Share Story
              </button>
            </div>
          ) : (
            <>
              <div className="aspect-[9/14] max-h-64 rounded-xl overflow-hidden border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215]">
                <MediaFrame src={mediaUrl} alt="Story preview" mediaType={mediaType} className="w-full h-full object-cover" />
              </div>

              <div className="flex items-center gap-2">
                <label className="flex-1 cursor-pointer px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs font-medium flex items-center justify-center gap-2 hover:bg-[#F3E4E8]/50">
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Uploading...' : 'Upload Image / Video'}
                  <input type="file" accept="image/*,video/mp4,video/webm" onChange={handleFileChange} className="sr-only" />
                </label>
              </div>

              <div>
                <label htmlFor="story-media-url" className="block text-xs font-medium mb-1">Or media URL</label>
                <input
                  id="story-media-url"
                  type="text"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                />
              </div>

              <div>
                <label htmlFor="story-caption" className="block text-xs font-medium mb-1">Caption</label>
                <input
                  id="story-caption"
                  type="text"
                  maxLength={240}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Share a moment..."
                  className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="story-vis" className="block text-xs font-medium mb-1">Privacy</label>
                  <select
                    id="story-vis"
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as 'public' | 'followers')}
                    className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                  >
                    <option value="public">Public</option>
                    <option value="followers">Followers only</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="story-type" className="block text-xs font-medium mb-1">Format</label>
                  <select
                    id="story-type"
                    value={mediaType}
                    onChange={(e) => setMediaType(e.target.value as 'image' | 'video')}
                    className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                  >
                    <option value="image">Image</option>
                    <option value="video">Video</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={isHighlight}
                  onChange={(e) => setIsHighlight(e.target.checked)}
                  className="accent-[#6E3449]"
                />
                <span>Save to permanent Story Highlights</span>
              </label>

              {isHighlight && (
                <input
                  type="text"
                  aria-label="Highlight title"
                  maxLength={40}
                  value={highlightTitle}
                  onChange={(e) => setHighlightTitle(e.target.value)}
                  placeholder="Highlight title (e.g. Atelier)"
                  className="w-full px-3 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
                />
              )}

              <button
                type="submit"
                disabled={submitting || uploading}
                className="w-full py-2.5 rounded-xl bg-[#6E3449] text-white text-xs font-medium hover:bg-[#5c2a3c] disabled:opacity-60"
              >
                {submitting ? 'Publishing...' : 'Publish 24h Story'}
              </button>
            </>
          )}
        </form>

        {/* Active Stories & Highlights Grids */}
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="text-sm font-semibold">Active 24-Hour Stories ({activeStories.length})</h2>
            {activeStories.length === 0 ? (
              <p className="text-xs text-[#8A7D82]">No active 24-hour stories yet. Share the first story from the form.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {activeStories.map((story) => (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => onOpenStory(story)}
                    className="group relative aspect-[9/14] rounded-2xl overflow-hidden border border-[#EDE5E5] dark:border-[#362B30] text-left"
                  >
                    <MediaFrame
                      src={story.mediaUrl}
                      alt={story.caption || story.authorUsername}
                      mediaType={story.mediaType}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 p-3 flex flex-col justify-between text-white">
                      <div className="flex items-center gap-2">
                        <MediaFrame src={story.authorAvatarUrl} alt={story.authorUsername} className="w-7 h-7 rounded-full object-cover border border-white/60" />
                        <span className="text-xs font-medium truncate">@{story.authorUsername}</span>
                      </div>
                      <p className="text-[11px] line-clamp-2 text-white/90">{story.caption || 'View story'}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold">Story Highlights ({highlights.length})</h2>
            {highlights.length === 0 ? (
              <p className="text-xs text-[#8A7D82]">No highlights pinned yet.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {highlights.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onOpenStory(h)}
                    className="group relative aspect-[4/5] rounded-2xl overflow-hidden border border-[#EDE5E5] dark:border-[#362B30] text-left"
                  >
                    <MediaFrame src={h.mediaUrl} alt={h.highlightTitle || h.authorUsername} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent p-3 flex flex-col justify-end text-white">
                      <p className="text-xs font-semibold">{h.highlightTitle || 'Highlight'}</p>
                      <p className="text-[11px] text-white/80">@{h.authorUsername}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

interface CreatePostViewProps {
  currentUser: UserProfile | null;
  onPublishPost: (payload: {
    caption: string;
    mediaUrls: string[];
    mediaType: 'image' | 'video' | 'carousel' | 'text';
    visibility: 'public' | 'followers' | 'private';
    isSensitive: boolean;
  }) => Promise<void>;
  onRequireAuth: () => void;
}

export const CreatePostView: React.FC<CreatePostViewProps> = ({
  currentUser,
  onPublishPost,
  onRequireAuth,
}) => {
  const [caption, setCaption] = useState('');
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'carousel' | 'text'>('image');
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'private'>('public');
  const [isSensitive, setIsSensitive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const extractedTags = extractHashtags(caption);

  const handleMultiFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setError('');
    setUploading(true);
    try {
      const uploaded: string[] = [];
      let detectedVideo = false;
      for (const file of files.slice(0, 6)) {
        const url = await uploadMediaFile(currentUser.uid, file);
        uploaded.push(url);
        if (file.type.startsWith('video/')) detectedVideo = true;
      }
      const next = [...mediaUrls, ...uploaded].slice(0, 10);
      setMediaUrls(next);
      setMediaType(detectedVideo ? 'video' : next.length > 1 ? 'carousel' : 'image');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleAddUrl = () => {
    if (!isSafeMediaOrLinkUrl(urlInput)) {
      setError('Enter a valid https:// or asset media URL.');
      return;
    }
    const next = [...mediaUrls, urlInput.trim()].slice(0, 10);
    setMediaUrls(next);
    setMediaType(next.length > 1 ? 'carousel' : 'image');
    setUrlInput('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!caption.trim() && mediaUrls.length === 0) {
      setError('Add a caption or at least one image/video.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onPublishPost({
        caption,
        mediaUrls,
        mediaType: mediaUrls.length === 0 ? 'text' : mediaUrls.length > 1 && mediaType !== 'video' ? 'carousel' : mediaType,
        visibility,
        isSensitive: currentUser.isAdultVerified ? isSensitive : false,
      });
      setCaption('');
      setMediaUrls([]);
      setUrlInput('');
      setMediaType('image');
      setIsSensitive(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">Create Post</h1>
        <p className="text-xs text-[#8A7D82]">
          Sign in with a verified account to publish photos, carousels, and short videos to MISTI.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-6 py-2.5 rounded-xl bg-[#6E3449] text-white text-xs font-medium"
        >
          Sign In to Publish
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">Create Post</h1>
        <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] mt-1">
          Publish single photos, multi-image carousels, or short videos with automatic hashtag indexing.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-6 space-y-5"
      >
        {error && (
          <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}

        {/* Media Preview Strip */}
        {mediaUrls.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {mediaUrls.map((url, idx) => (
              <div key={`${url}_${idx}`} className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#EDE5E5] dark:border-[#362B30]">
                <MediaFrame
                  src={url}
                  alt={`Attachment ${idx + 1}`}
                  mediaType={mediaType === 'video' ? 'video' : 'image'}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  aria-label={`Remove media ${idx + 1}`}
                  onClick={() => {
                    const next = mediaUrls.filter((_, i) => i !== idx);
                    setMediaUrls(next);
                    if (next.length <= 1 && mediaType === 'carousel') setMediaType('image');
                  }}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <label className="cursor-pointer px-4 py-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs font-medium inline-flex items-center gap-2 hover:bg-[#F3E4E8]/50">
            <ImageIcon className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3]" />
            {uploading ? 'Uploading...' : 'Upload Images (Multi)'}
            <input type="file" accept="image/*" multiple onChange={handleMultiFileUpload} className="sr-only" />
          </label>

          <label className="cursor-pointer px-4 py-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs font-medium inline-flex items-center gap-2 hover:bg-[#F3E4E8]/50">
            <Video className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3]" />
            Upload Video (MP4/WebM)
            <input type="file" accept="video/mp4,video/webm" onChange={handleMultiFileUpload} className="sr-only" />
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            aria-label="Add image or video URL"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddUrl();
              }
            }}
            placeholder="Add image or video URL (https://...)"
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
          />
          <button
            type="button"
            onClick={handleAddUrl}
            className="px-4 py-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] text-xs font-medium hover:bg-[#FAF7F3] dark:hover:bg-[#171215] whitespace-nowrap"
          >
            Add Media
          </button>
        </div>

        <div>
          <label htmlFor="post-caption" className="block text-xs font-medium mb-1.5">Caption & Hashtags</label>
          <textarea
            id="post-caption"
            rows={4}
            maxLength={2200}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Share the story behind your frame... Use #hashtags to index in Explore."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-sm"
          />
          {extractedTags.length > 0 && (
            <p className="mt-1.5 text-xs text-[#A65D73] dark:text-[#D48DA3]">
              Indexed tags: {extractedTags.map((t) => `#${t}`).join(' ')}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label htmlFor="post-visibility" className="block text-xs font-medium mb-1">Visibility</label>
            <select
              id="post-visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'public' | 'followers' | 'private')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-xs"
            >
              <option value="public">Public (Discoverable)</option>
              <option value="followers">Followers only</option>
              <option value="private">Only me</option>
            </select>
          </div>

          <div className="pt-4 sm:pt-5">
            {currentUser?.isAdultVerified ? (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSensitive}
                  onChange={(e) => setIsSensitive(e.target.checked)}
                  className="accent-[#6E3449]"
                />
                <span>Mark as 18+ sensitive content</span>
              </label>
            ) : (
              <div className="flex items-center gap-2 text-xs text-[#8A7D82]">
                <ShieldCheck className="w-4 h-4 text-[#6E3449]" />
                <span>Age-safe mode active (18+ flags disabled)</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-[#6E3449] hover:bg-[#5c2a3c] text-white text-sm font-medium transition-colors"
          >
            {submitting ? 'Publishing...' : 'Publish Post'}
          </button>
        </div>
      </form>
    </div>
  );
};
