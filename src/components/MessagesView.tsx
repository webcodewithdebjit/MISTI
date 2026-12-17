import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Image as ImageIcon,
  Reply,
  Undo2,
  Flag,
  CheckCheck,
  Smile,
  ShieldBan,
  X,
  ArrowLeft,
} from 'lucide-react';
import type { ChatMessage, ConversationItem, UserProfile } from '../types/misti';
import { MediaFrame } from './MediaFrame';
import {
  collection,
  db,
  query,
  orderBy,
  limit,
  onSnapshot,
  handleFirestoreError,
  OperationType,
} from '../lib/firebaseCompat';
import {
  sendMessage,
  unsendMessage,
  reactToMessage,
  acceptMessageRequest,
  uploadMediaFile,
  startOrGetConversation,
  markConversationMessagesRead,
} from '../services/mistiService';
import { canMessageTarget, formatRelativeTime } from '../utils/validation';

interface MessagesViewProps {
  currentUser: UserProfile | null;
  conversations: ConversationItem[];
  profiles: UserProfile[];
  blockedIds: Set<string>;
  followingIds: Set<string>;
  activeConversationId: string | null;
  onSelectConversation: (convId: string | null) => void;
  onReportMessage: (msg: ChatMessage) => void;
  onRequireAuth: () => void;
}

const EMOJI_CHOICES = ['❤️', '✨', '😊', '🙏', '👏', '🌹'];

export const MessagesView: React.FC<MessagesViewProps> = ({
  currentUser,
  conversations,
  profiles,
  blockedIds,
  followingIds,
  activeConversationId,
  onSelectConversation,
  onReportMessage,
  onRequireAuth,
}) => {
  const [boxTab, setBoxTab] = useState<'inbox' | 'requests'>('inbox');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [showEmojiBar, setShowEmojiBar] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const markedReadIdsRef = useRef<Set<string>>(new Set());
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeConv = conversations.find((c) => c.id === activeConversationId) || null;

  useEffect(() => {
    setError('');
    setReplyTo(null);
    markedReadIdsRef.current.clear();
  }, [activeConversationId]);

  useEffect(() => {
    if (!activeConv || !currentUser) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'conversations', activeConv.id, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(80)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ChatMessage[] = snap.docs.map((d) => ({
          id: d.id,
          conversationId: d.data().conversationId,
          senderId: d.data().senderId,
          text: d.data().text || '',
          mediaUrl: d.data().mediaUrl,
          replyToId: d.data().replyToId,
          replyPreview: d.data().replyPreview,
          reactionEmoji: d.data().reactionEmoji,
          isUnsent: Boolean(d.data().isUnsent),
          readBy: Array.isArray(d.data().readBy) ? d.data().readBy : [],
          createdAtMs: d.data().createdAt?.toMillis?.() || Date.now(),
        }));
        setMessages(list);

        if (currentUser.showReadReceipts) {
          const unreadIds = list
            .filter(
              (m) =>
                m.senderId !== currentUser.uid &&
                !m.readBy.includes(currentUser.uid) &&
                !markedReadIdsRef.current.has(m.id)
            )
            .map((m) => m.id);
          if (unreadIds.length > 0) {
            unreadIds.forEach((id) => markedReadIdsRef.current.add(id));
            markConversationMessagesRead(activeConv.id, currentUser.uid, unreadIds);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `conversations/${activeConv.id}/messages`)
    );
    return unsub;
  }, [activeConv?.id, currentUser?.uid, currentUser?.showReadReceipts]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, activeConv?.id]);

  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">Direct Messages</h1>
        <p className="text-xs text-[#8A7D82]">
          Sign in to access private, real-time 1-to-1 conversations and message requests.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-6 py-2.5 rounded-xl bg-[#6E3449] text-white text-xs font-medium"
        >
          Sign In to Message
        </button>
      </div>
    );
  }

  const getOtherMember = (conv: ConversationItem): UserProfile | undefined => {
    const otherId = conv.memberIds.find((id) => id !== currentUser.uid);
    return profiles.find((p) => p.uid === otherId);
  };

  const filteredConversations = conversations.filter((c) => {
    const otherId = c.memberIds.find((id) => id !== currentUser.uid) || '';
    if (blockedIds.has(otherId)) return false;
    return boxTab === 'requests' ? c.isRequest && c.initiatorId !== currentUser.uid : !c.isRequest || c.initiatorId === currentUser.uid;
  });

  const activeOther = activeConv ? getOtherMember(activeConv) : undefined;
  const activeBlocked = activeOther ? blockedIds.has(activeOther.uid) : false;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !activeOther || !text.trim() || sending) return;
    if (activeBlocked) {
      setError('Cannot send messages to a blocked account.');
      return;
    }
    setError('');
    setSending(true);
    try {
      await sendMessage({
        conversationId: activeConv.id,
        sender: currentUser,
        recipientId: activeOther.uid,
        text,
        replyTo: replyTo || undefined,
      });
      setText('');
      setReplyTo(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Message failed.');
    } finally {
      setSending(false);
    }
  };

  const handleImageSend = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeConv || !activeOther) return;
    setError('');
    setUploading(true);
    try {
      const url = await uploadMediaFile(currentUser.uid, file);
      await sendMessage({
        conversationId: activeConv.id,
        sender: currentUser,
        recipientId: activeOther.uid,
        text: '',
        mediaUrl: url,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleStartNewChat = async (target: UserProfile) => {
    const check = canMessageTarget({
      whoCanMessage: target.whoCanMessage,
      isFollower: followingIds.has(target.uid),
      isBlocked: blockedIds.has(target.uid),
      isSelf: target.uid === currentUser.uid,
    });
    if (!check.allowed) {
      setError(check.reason || 'Messaging unavailable.');
      return;
    }
    setError('');
    try {
      const conv = await startOrGetConversation(currentUser, target.uid, check.asRequest);
      onSelectConversation(conv.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to start conversation.');
    }
  };

  const handleAcceptRequest = async (convId: string) => {
    setError('');
    try {
      await acceptMessageRequest(convId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to accept message request.');
    }
  };

  const handleReactMessage = async (convId: string, msgId: string) => {
    try {
      await reactToMessage(convId, msgId, '❤️');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add reaction.');
    }
  };

  const handleUnsendMessage = async (convId: string, msgId: string) => {
    try {
      await unsendMessage(convId, msgId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to unsend message.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
      <div className="bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[320px_1fr] h-[calc(100dvh-10rem)] md:h-[calc(100vh-8rem)] min-h-[500px]">
        {/* Left Conversation List (hidden on small mobile when a thread is open) */}
        <div className={`${activeConv ? 'hidden md:flex' : 'flex'} border-r border-[#EDE5E5] dark:border-[#362B30] flex-col min-h-0`}>
          <div className="p-4 border-b border-[#EDE5E5] dark:border-[#362B30] space-y-3">
            <h1 className="font-display text-2xl font-semibold">Messages</h1>
            <div className="flex gap-1 p-1 rounded-xl bg-[#FAF7F3] dark:bg-[#171215]">
              <button
                type="button"
                onClick={() => setBoxTab('inbox')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium ${
                  boxTab === 'inbox' ? 'bg-white dark:bg-[#211A1E] text-[#6E3449] dark:text-[#D48DA3] shadow-sm' : 'text-[#8A7D82]'
                }`}
              >
                Inbox
              </button>
              <button
                type="button"
                onClick={() => setBoxTab('requests')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium ${
                  boxTab === 'requests' ? 'bg-white dark:bg-[#211A1E] text-[#6E3449] dark:text-[#D48DA3] shadow-sm' : 'text-[#8A7D82]'
                }`}
              >
                Requests
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#EDE5E5] dark:divide-[#362B30]">
            {filteredConversations.length === 0 ? (
              <div className="p-5 space-y-4">
                <p className="text-xs text-[#8A7D82]">
                  {boxTab === 'requests' ? 'No pending message requests.' : 'Start a conversation with a creator:'}
                </p>
                {boxTab === 'inbox' && (
                  <div className="space-y-2">
                    {profiles
                      .filter((p) => p.uid !== currentUser.uid && !blockedIds.has(p.uid))
                      .slice(0, 5)
                      .map((p) => (
                        <button
                          key={p.uid}
                          type="button"
                          onClick={() => handleStartNewChat(p)}
                          className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#FAF7F3] dark:hover:bg-[#171215] text-left"
                        >
                          <MediaFrame src={p.avatarUrl} alt={p.displayName} className="w-8 h-8 rounded-full object-cover" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium truncate">{p.displayName}</p>
                            <p className="text-[11px] text-[#8A7D82] truncate">@{p.username}</p>
                          </div>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const other = getOtherMember(conv);
                const selected = conv.id === activeConv?.id;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => onSelectConversation(conv.id)}
                    className={`w-full p-4 flex items-center gap-3 text-left transition-colors ${
                      selected ? 'bg-[#F3E4E8]/60 dark:bg-[#35232C]' : 'hover:bg-[#FAF7F3] dark:hover:bg-[#171215]'
                    }`}
                  >
                    <MediaFrame
                      src={other?.avatarUrl || ''}
                      alt={other?.displayName || 'Conversation'}
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold truncate">{other?.displayName || 'Member'}</p>
                      <p className="text-[11px] text-[#8A7D82] truncate">{conv.lastMessageText || 'Say hello'}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Chat Thread */}
        <div className={`${activeConv ? 'flex' : 'hidden md:flex'} flex-col min-w-0 min-h-0`}>
          {!activeConv ? (
            <div className="flex-1 flex items-center justify-center p-8 text-center">
              <div className="space-y-2 max-w-xs">
                <h2 className="font-display text-2xl font-semibold">Select a conversation</h2>
                <p className="text-xs text-[#8A7D82]">
                  Messages update in real time and respect online status, read receipts, and block controls.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#EDE5E5] dark:border-[#362B30] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    aria-label="Back to conversations"
                    onClick={() => onSelectConversation(null)}
                    className="md:hidden p-2 -ml-1.5 rounded-xl text-[#8A7D82] hover:bg-[#FAF7F3] dark:hover:bg-[#171215]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <MediaFrame
                    src={activeOther?.avatarUrl || ''}
                    alt={activeOther?.displayName || 'Member'}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{activeOther?.displayName || 'Member'}</p>
                    <p className="text-[11px] text-[#8A7D82]">
                      {activeOther?.showOnlineStatus ? 'Active' : 'Status hidden'}
                    </p>
                  </div>
                </div>

                {activeConv.isRequest && activeConv.initiatorId !== currentUser.uid && (
                  <button
                    type="button"
                    onClick={() => handleAcceptRequest(activeConv.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#6E3449] text-white text-xs font-medium shrink-0"
                  >
                    Accept Request
                  </button>
                )}
              </div>

              {error && (
                <div className="mx-4 mt-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700">
                  {error}
                </div>
              )}

              {/* Messages List */}
              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {activeBlocked && (
                  <div className="p-3 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30] text-xs flex items-center gap-2 text-[#8A7D82]">
                    <ShieldBan className="w-4 h-4" />
                    Messaging is paused because one of the accounts is blocked.
                  </div>
                )}

                {messages.map((m) => {
                  const mine = m.senderId === currentUser.uid;
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      {m.replyPreview && (
                        <div className="text-[11px] text-[#8A7D82] mb-1 px-2">
                          Replying to: “{m.replyPreview}”
                        </div>
                      )}
                      <div
                        className={`group max-w-[78%] rounded-2xl px-4 py-2.5 text-sm space-y-1.5 ${
                          mine
                            ? 'bg-[#6E3449] text-white'
                            : 'bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30]'
                        }`}
                      >
                        {m.mediaUrl && !m.isUnsent && (
                          <MediaFrame src={m.mediaUrl} alt="Shared attachment" className="rounded-xl max-h-56 object-cover" />
                        )}
                        <p className={m.isUnsent ? 'italic opacity-75 text-xs' : ''}>{m.text}</p>
                        {m.reactionEmoji && <span className="inline-block text-xs">{m.reactionEmoji}</span>}
                      </div>

                      <div className="flex items-center gap-1 mt-1 px-1 text-[11px] text-[#8A7D82]">
                        <span className="tabular-nums mr-1">{formatRelativeTime(m.createdAtMs)}</span>
                        {mine && currentUser.showReadReceipts && (
                          <CheckCheck
                            className={`w-3 h-3 mr-1 ${
                              activeOther && m.readBy.includes(activeOther.uid) ? 'text-[#6E3449] dark:text-[#D48DA3]' : 'text-[#A65D73]/60'
                            }`}
                          />
                        )}
                        <button type="button" onClick={() => setReplyTo(m)} className="p-1.5 rounded-md hover:text-[#6E3449]" aria-label="Reply">
                          <Reply className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReactMessage(activeConv.id, m.id)}
                          className="p-1.5 rounded-md hover:text-[#6E3449]"
                          aria-label="React to message"
                        >
                          <Smile className="w-3.5 h-3.5" />
                        </button>
                        {mine && !m.isUnsent && (
                          <button
                            type="button"
                            onClick={() => handleUnsendMessage(activeConv.id, m.id)}
                            className="p-1.5 rounded-md hover:text-rose-600"
                            aria-label="Unsend message"
                          >
                            <Undo2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {!mine && (
                          <button
                            type="button"
                            onClick={() => onReportMessage(m)}
                            className="p-1.5 rounded-md hover:text-rose-600"
                            aria-label="Report message"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              {!activeBlocked && (
                <form onSubmit={handleSend} className="p-4 border-t border-[#EDE5E5] dark:border-[#362B30] space-y-2">
                  {replyTo && (
                    <div className="flex items-center justify-between text-xs text-[#8A7D82] px-2">
                      <span className="truncate">Replying to: {replyTo.text || 'Shared an image'}</span>
                      <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {showEmojiBar && (
                    <div className="flex items-center gap-2 px-1">
                      {EMOJI_CHOICES.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setText((prev) => `${prev}${em}`)}
                          className="w-8 h-8 rounded-lg hover:bg-[#F3E4E8] dark:hover:bg-[#35232C] text-base"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Toggle emoji picker"
                      onClick={() => setShowEmojiBar((v) => !v)}
                      className="p-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] text-[#8A7D82] hover:text-[#6E3449]"
                    >
                      <Smile className="w-4 h-4" />
                    </button>

                    <label className="cursor-pointer p-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] text-[#8A7D82] hover:text-[#6E3449]">
                      <ImageIcon className="w-4 h-4" />
                      <input type="file" accept="image/*" onChange={handleImageSend} className="sr-only" disabled={uploading} />
                    </label>

                    <input
                      type="text"
                      aria-label="Write a message"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Write a message..."
                      className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-sm focus:outline-none focus:ring-1 focus:ring-[#6E3449]"
                    />

                    <button
                      type="submit"
                      disabled={sending || !text.trim()}
                      aria-label="Send message"
                      className="p-2.5 rounded-xl bg-[#6E3449] text-white hover:bg-[#5c2a3c] disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
