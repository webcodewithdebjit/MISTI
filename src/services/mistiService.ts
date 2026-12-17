import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  writeBatch,
  increment,
  arrayUnion,
  type QueryDocumentSnapshot,
  type DocumentData,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import type { User } from 'firebase/auth';
import { auth, db, storage, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeText, extractHashtags, isDesignatedAdminEmail } from '../utils/validation';
import type {
  UserProfile,
  UserPreference,
  PrivacySetting,
  PostItem,
  PostComment,
  StoryItem,
  StoryViewer,
  FollowRequestItem,
  ConversationItem,
  ChatMessage,
  NotificationItem,
  ReportItem,
  ReportReason,
  ReportTargetType,
  ModerationActionItem,
  AppealItem,
  UserSessionItem,
  AuditLogItem,
} from '../types/misti';

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export function mapDocToProfile(id: string, data: DocumentData): UserProfile {
  return {
    uid: data.uid || id,
    username: data.username || 'misti_member',
    displayName: data.displayName || 'MISTI Member',
    bio: data.bio || '',
    avatarUrl: data.avatarUrl || '',
    coverUrl: data.coverUrl || '',
    interests: Array.isArray(data.interests) ? data.interests : [],
    hobbies: Array.isArray(data.hobbies) ? data.hobbies : [],
    city: data.city || '',
    website: data.website || '',
    isPrivate: Boolean(data.isPrivate),
    isVerified: Boolean(data.isVerified),
    whoCanFollow: data.whoCanFollow === 'approved' ? 'approved' : 'everyone',
    whoCanMessage: data.whoCanMessage || 'everyone',
    showOnlineStatus: data.showOnlineStatus !== false,
    showReadReceipts: data.showReadReceipts !== false,
    accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
    followersCount: Number(data.followersCount || 0),
    followingCount: Number(data.followingCount || 0),
    postsCount: Number(data.postsCount || 0),
    isAdultVerified: Boolean(data.isAdultVerified),
    createdAtMs: tsToMs(data.createdAt),
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

export function mapDocToPost(id: string, data: DocumentData): PostItem {
  return {
    id,
    authorId: data.authorId,
    authorUsername: data.authorUsername || 'creator',
    authorDisplayName: data.authorDisplayName || 'Creator',
    authorAvatarUrl: data.authorAvatarUrl || '',
    caption: data.caption || '',
    hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
    mediaUrls: Array.isArray(data.mediaUrls) ? data.mediaUrls : [],
    mediaType: data.mediaType || 'image',
    visibility: data.visibility || 'public',
    isSensitive: Boolean(data.isSensitive),
    likesCount: Number(data.likesCount || 0),
    commentsCount: Number(data.commentsCount || 0),
    savesCount: Number(data.savesCount || 0),
    isRemoved: Boolean(data.isRemoved),
    createdAtMs: tsToMs(data.createdAt),
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

export function mapDocToStory(id: string, data: DocumentData): StoryItem {
  return {
    id,
    authorId: data.authorId,
    authorUsername: data.authorUsername || 'creator',
    authorAvatarUrl: data.authorAvatarUrl || '',
    mediaUrl: data.mediaUrl || '',
    mediaType: data.mediaType === 'video' ? 'video' : 'image',
    caption: data.caption || '',
    visibility: data.visibility === 'followers' ? 'followers' : 'public',
    isHighlight: Boolean(data.isHighlight),
    highlightTitle: data.highlightTitle || '',
    viewsCount: Number(data.viewsCount || 0),
    expiresAtMs: tsToMs(data.expiresAt),
    createdAtMs: tsToMs(data.createdAt),
  };
}

export async function ensureUserAccountProvisioned(
  user: User,
  onboarding?: {
    username?: string;
    displayName?: string;
    dob?: string;
    ageGroup?: 'teen_13_17' | 'adult_18_plus';
    isAdultVerified?: boolean;
  }
): Promise<UserProfile> {
  const profileRef = doc(db, 'profiles', user.uid);
  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      await touchUserSession(user.uid);
      return mapDocToProfile(snap.id, snap.data());
    }

    const baseUsername = (
      onboarding?.username ||
      (user.email ? user.email.split('@')[0] : 'member')
    )
      .toLowerCase()
      .replace(/[^a-z0-9_.]/g, '')
      .slice(0, 22);
    const uniqueUsername = `${baseUsername.length >= 3 ? baseUsername : 'misti'}_${user.uid.slice(0, 4).toLowerCase()}`.slice(0, 30);

    const displayName = sanitizeText(onboarding?.displayName || user.displayName || 'MISTI Member', 60) || 'MISTI Member';
    const isAdultVerified = onboarding?.isAdultVerified ?? true;
    const dob = onboarding?.dob || '1998-01-01';
    const ageGroup = onboarding?.ageGroup || (isAdultVerified ? 'adult_18_plus' : 'teen_13_17');

    const newProfilePayload = {
      uid: user.uid,
      username: onboarding?.username ? onboarding.username.toLowerCase().slice(0, 30) : uniqueUsername,
      displayName,
      bio: '',
      avatarUrl: user.photoURL || '',
      coverUrl: '',
      interests: [],
      hobbies: [],
      city: '',
      website: '',
      isPrivate: false,
      isVerified: false,
      whoCanFollow: 'everyone',
      whoCanMessage: 'everyone',
      showOnlineStatus: true,
      showReadReceipts: true,
      accountStatus: 'active',
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
      isAdultVerified,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(profileRef, newProfilePayload);
    batch.set(doc(db, 'profiles', user.uid, 'private', 'info'), {
      uid: user.uid,
      email: user.email || `${user.uid}@misti.local`,
      dob,
      ageGroup,
      dobLocked: true,
      termsAcceptedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'user_preferences', user.uid), {
      uid: user.uid,
      theme: 'light',
      notifyFollows: true,
      notifyLikes: true,
      notifyComments: true,
      notifyMessages: true,
      notifyStories: true,
      notifySecurity: true,
      hideSensitiveContent: !isAdultVerified,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'privacy_settings', user.uid), {
      uid: user.uid,
      isPrivate: false,
      whoCanFollow: 'everyone',
      whoCanMessage: 'everyone',
      showOnlineStatus: true,
      showReadReceipts: true,
      allowTagging: 'everyone',
      accountVisibility: 'discoverable',
      hideStoriesFrom: [],
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await touchUserSession(user.uid);
    const createdSnap = await getDoc(profileRef);
    return mapDocToProfile(user.uid, createdSnap.data() || newProfilePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `profiles/${user.uid}`);
  }
}

export async function touchUserSession(uid: string): Promise<void> {
  try {
    const sessionId = `web_${uid.slice(0, 12)}`;
    const sessionRef = doc(db, 'user_sessions', sessionId);
    const existing = await getDoc(sessionRef);
    const label = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 90) : 'Web Browser';
    if (existing.exists()) {
      await updateDoc(sessionRef, {
        isActive: true,
        lastActiveAt: serverTimestamp(),
      });
    } else {
      await setDoc(sessionRef, {
        userId: uid,
        deviceLabel: label,
        isActive: true,
        lastActiveAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn('Session touch skipped:', error);
  }
}

export async function fetchUserSessions(uid: string): Promise<UserSessionItem[]> {
  try {
    const q = query(collection(db, 'user_sessions'), where('userId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      userId: d.data().userId,
      deviceLabel: d.data().deviceLabel,
      isActive: Boolean(d.data().isActive),
      lastActiveAtMs: tsToMs(d.data().lastActiveAt),
      createdAtMs: tsToMs(d.data().createdAt),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'user_sessions');
  }
}

export async function revokeUserSession(sessionId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'user_sessions', sessionId), {
      isActive: false,
      lastActiveAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `user_sessions/${sessionId}`);
  }
}

export async function updateProfileDetails(
  uid: string,
  updates: Partial<Pick<UserProfile, 'username' | 'displayName' | 'bio' | 'avatarUrl' | 'coverUrl' | 'interests' | 'hobbies' | 'city' | 'website' | 'isPrivate'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
  }
}

export async function fetchPrivacyAndPrefs(uid: string): Promise<{
  privacy: PrivacySetting;
  prefs: UserPreference;
}> {
  try {
    const [privSnap, prefSnap] = await Promise.all([
      getDoc(doc(db, 'privacy_settings', uid)),
      getDoc(doc(db, 'user_preferences', uid)),
    ]);
    const privData = privSnap.data() || {};
    const prefData = prefSnap.data() || {};
    return {
      privacy: {
        uid,
        isPrivate: Boolean(privData.isPrivate),
        whoCanFollow: privData.whoCanFollow === 'approved' ? 'approved' : 'everyone',
        whoCanMessage: privData.whoCanMessage || 'everyone',
        showOnlineStatus: privData.showOnlineStatus !== false,
        showReadReceipts: privData.showReadReceipts !== false,
        allowTagging: privData.allowTagging || 'everyone',
        accountVisibility: privData.accountVisibility || 'discoverable',
        hideStoriesFrom: Array.isArray(privData.hideStoriesFrom) ? privData.hideStoriesFrom : [],
      },
      prefs: {
        uid,
        theme: prefData.theme === 'dark' ? 'dark' : 'light',
        notifyFollows: prefData.notifyFollows !== false,
        notifyLikes: prefData.notifyLikes !== false,
        notifyComments: prefData.notifyComments !== false,
        notifyMessages: prefData.notifyMessages !== false,
        notifyStories: prefData.notifyStories !== false,
        notifySecurity: prefData.notifySecurity !== false,
        hideSensitiveContent: Boolean(prefData.hideSensitiveContent),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `privacy_settings/${uid}`);
  }
}

export async function savePrivacySettings(uid: string, settings: Omit<PrivacySetting, 'uid'>): Promise<void> {
  try {
    await updateDoc(doc(db, 'privacy_settings', uid), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'profiles', uid), {
      isPrivate: settings.isPrivate,
      whoCanFollow: settings.whoCanFollow,
      whoCanMessage: settings.whoCanMessage,
      showOnlineStatus: settings.showOnlineStatus,
      showReadReceipts: settings.showReadReceipts,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `privacy_settings/${uid}`);
  }
}

export async function saveUserPreferences(uid: string, prefs: Omit<UserPreference, 'uid'>): Promise<void> {
  try {
    await updateDoc(doc(db, 'user_preferences', uid), {
      ...prefs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `user_preferences/${uid}`);
  }
}

export async function fetchPublicProfiles(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'profiles'), where('accountStatus', '==', 'active'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToProfile(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profiles');
  }
}

export async function fetchPublicPostsPaginated(
  pageSize = 10,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<{ posts: PostItem[]; lastDoc: QueryDocumentSnapshot<DocumentData> | null }> {
  try {
    const baseQuery = cursor
      ? query(
          collection(db, 'posts'),
          where('visibility', '==', 'public'),
          where('isRemoved', '==', false),
          orderBy('createdAt', 'desc'),
          startAfter(cursor),
          limit(pageSize)
        )
      : query(
          collection(db, 'posts'),
          where('visibility', '==', 'public'),
          where('isRemoved', '==', false),
          orderBy('createdAt', 'desc'),
          limit(pageSize)
        );
    const snap = await getDocs(baseQuery);
    return {
      posts: snap.docs.map((d) => mapDocToPost(d.id, d.data())),
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'posts');
  }
}

export async function fetchPostById(postId: string): Promise<PostItem | null> {
  try {
    const snap = await getDoc(doc(db, 'posts', postId));
    if (!snap.exists()) return null;
    return mapDocToPost(snap.id, snap.data());
  } catch {
    return null;
  }
}

export async function fetchLikedPostIdsForUser(postIds: string[], uid: string): Promise<string[]> {
  if (postIds.length === 0) return [];
  const checks = await Promise.all(
    postIds.slice(0, 30).map(async (postId) => {
      try {
        const snap = await getDoc(doc(db, 'posts', postId, 'likes', uid));
        return snap.exists() ? postId : null;
      } catch {
        return null;
      }
    })
  );
  return checks.filter((id): id is string => Boolean(id));
}

export async function fetchProfileConnectionIds(
  uid: string,
  kind: 'followers' | 'following'
): Promise<string[]> {
  try {
    const field = kind === 'followers' ? 'followingId' : 'followerId';
    const q = query(collection(db, 'follows'), where(field, '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      String(kind === 'followers' ? d.data().followerId : d.data().followingId)
    );
  } catch {
    return [];
  }
}

export function subscribePublicPosts(
  onUpdate: (posts: PostItem[]) => void
): () => void {
  const q = query(
    collection(db, 'posts'),
    where('visibility', '==', 'public'),
    where('isRemoved', '==', false),
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => mapDocToPost(d.id, d.data())));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'posts')
  );
}

export async function uploadMediaFile(uid: string, file: File): Promise<string> {
  const validateRes = await fetch('/api/uploads/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mimeType: file.type, sizeBytes: file.size }),
  });
  if (!validateRes.ok) {
    const err = await validateRes.json().catch(() => ({}));
    throw new Error(err.error || 'Media validation failed.');
  }

  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageRef = ref(storage, `uploads/${uid}/${Date.now()}_${safeName}`);
    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  } catch {
    // Fallback to safe base64 data URL if Storage bucket is not provisioned yet for images <= 700KB
    if (file.type.startsWith('image/') && file.size <= 700_000) {
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });
    }
    throw new Error('Could not upload media file. Try a smaller image or an image URL.');
  }
}

export async function publishPost(params: {
  author: UserProfile;
  caption: string;
  mediaUrls: string[];
  mediaType: 'image' | 'video' | 'carousel' | 'text';
  visibility: 'public' | 'followers' | 'private';
  isSensitive: boolean;
}): Promise<string> {
  const cleanCaption = sanitizeText(params.caption, 2200);
  const hashtags = extractHashtags(cleanCaption);
  try {
    const postRef = doc(collection(db, 'posts'));
    const batch = writeBatch(db);
    batch.set(postRef, {
      authorId: params.author.uid,
      authorUsername: params.author.username,
      authorDisplayName: params.author.displayName,
      authorAvatarUrl: params.author.avatarUrl,
      caption: cleanCaption,
      hashtags,
      mediaUrls: params.mediaUrls.slice(0, 10),
      mediaType: params.mediaType,
      visibility: params.visibility,
      isSensitive: params.isSensitive,
      likesCount: 0,
      commentsCount: 0,
      savesCount: 0,
      isRemoved: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'profiles', params.author.uid), {
      postsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return postRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'posts');
  }
}

export async function updateOwnPost(
  postId: string,
  caption: string,
  visibility: 'public' | 'followers' | 'private'
): Promise<void> {
  const cleanCaption = sanitizeText(caption, 2200);
  const hashtags = extractHashtags(cleanCaption);
  try {
    await updateDoc(doc(db, 'posts', postId), {
      caption: cleanCaption,
      hashtags,
      visibility,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function deleteOwnPost(postId: string, author: UserProfile): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'posts', postId));
    if (author.postsCount > 0) {
      batch.update(doc(db, 'profiles', author.uid), {
        postsCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${postId}`);
  }
}

export async function togglePostLike(post: PostItem, actor: UserProfile): Promise<boolean> {
  const likeRef = doc(db, 'posts', post.id, 'likes', actor.uid);
  const postRef = doc(db, 'posts', post.id);
  try {
    const snap = await getDoc(likeRef);
    const batch = writeBatch(db);
    if (snap.exists()) {
      batch.delete(likeRef);
      batch.update(postRef, {
        likesCount: post.likesCount > 0 ? increment(-1) : 0,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(likeRef, {
        postId: post.id,
        userId: actor.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      if (post.authorId !== actor.uid) {
        await createNotification({
          recipientId: post.authorId,
          actor,
          type: 'like',
          targetId: post.id,
          message: `@${actor.username} liked your post.`,
        });
      }
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/likes/${actor.uid}`);
  }
}

export async function toggleSavePost(post: PostItem, uid: string): Promise<boolean> {
  const saveRef = doc(db, 'users', uid, 'saved_posts', post.id);
  const postRef = doc(db, 'posts', post.id);
  try {
    const snap = await getDoc(saveRef);
    const batch = writeBatch(db);
    if (snap.exists()) {
      batch.delete(saveRef);
      batch.update(postRef, {
        savesCount: post.savesCount > 0 ? increment(-1) : 0,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(saveRef, {
        userId: uid,
        postId: post.id,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        savesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/saved_posts/${post.id}`);
  }
}

export async function fetchPostComments(postId: string): Promise<PostComment[]> {
  try {
    const q = query(
      collection(db, 'posts', postId, 'comments'),
      where('isRemoved', '==', false),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      postId: d.data().postId,
      authorId: d.data().authorId,
      authorUsername: d.data().authorUsername,
      authorAvatarUrl: d.data().authorAvatarUrl || '',
      parentCommentId: d.data().parentCommentId || undefined,
      content: d.data().content,
      likesCount: Number(d.data().likesCount || 0),
      isRemoved: Boolean(d.data().isRemoved),
      createdAtMs: tsToMs(d.data().createdAt),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `posts/${postId}/comments`);
  }
}

export async function addPostComment(
  post: PostItem,
  actor: UserProfile,
  content: string,
  parentCommentId?: string
): Promise<PostComment> {
  const cleanContent = sanitizeText(content, 1000);
  try {
    const commentRef = doc(collection(db, 'posts', post.id, 'comments'));
    const batch = writeBatch(db);
    batch.set(commentRef, {
      postId: post.id,
      authorId: actor.uid,
      authorUsername: actor.username,
      authorAvatarUrl: actor.avatarUrl,
      ...(parentCommentId ? { parentCommentId } : {}),
      content: cleanContent,
      likesCount: 0,
      isRemoved: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'posts', post.id), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    const docRef = commentRef;
    if (post.authorId !== actor.uid) {
      await createNotification({
        recipientId: post.authorId,
        actor,
        type: parentCommentId ? 'reply' : 'comment',
        targetId: post.id,
        message: `@${actor.username} ${parentCommentId ? 'replied to a comment' : 'commented'}: "${cleanContent.slice(0, 60)}"`,
      });
    }
    return {
      id: docRef.id,
      postId: post.id,
      authorId: actor.uid,
      authorUsername: actor.username,
      authorAvatarUrl: actor.avatarUrl,
      parentCommentId,
      content: cleanContent,
      likesCount: 0,
      isRemoved: false,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${post.id}/comments`);
  }
}

export async function publishStory(params: {
  author: UserProfile;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  visibility: 'public' | 'followers';
  isHighlight?: boolean;
  highlightTitle?: string;
}): Promise<string> {
  const expiresAtDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
  try {
    const docRef = await addDoc(collection(db, 'stories'), {
      authorId: params.author.uid,
      authorUsername: params.author.username,
      authorAvatarUrl: params.author.avatarUrl,
      mediaUrl: params.mediaUrl,
      mediaType: params.mediaType,
      caption: sanitizeText(params.caption, 240),
      visibility: params.visibility,
      isHighlight: Boolean(params.isHighlight),
      highlightTitle: sanitizeText(params.highlightTitle || '', 40),
      viewsCount: 0,
      expiresAt: Timestamp.fromDate(expiresAtDate),
      createdAt: serverTimestamp(),
    });
    fetch('/api/stories/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: docRef.id, expiresAt: expiresAtDate.getTime() }),
    }).catch(() => undefined);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'stories');
  }
}

export function subscribeActiveStories(onUpdate: (stories: StoryItem[]) => void): () => void {
  const q = query(
    collection(db, 'stories'),
    where('visibility', '==', 'public'),
    orderBy('createdAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const active = snap.docs
        .map((d) => mapDocToStory(d.id, d.data()))
        .filter((s) => s.isHighlight || s.expiresAtMs > now);
      onUpdate(active);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'stories')
  );
}

export async function recordStoryView(story: StoryItem, viewer: UserProfile): Promise<void> {
  if (story.authorId === viewer.uid) return;
  const viewRef = doc(db, 'stories', story.id, 'views', viewer.uid);
  try {
    const snap = await getDoc(viewRef);
    if (!snap.exists()) {
      await setDoc(viewRef, {
        storyId: story.id,
        viewerId: viewer.uid,
        viewerUsername: viewer.username,
        viewerAvatarUrl: viewer.avatarUrl,
        viewedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'stories', story.id), {
        viewsCount: story.viewsCount + 1,
      });
    }
  } catch (error) {
    console.warn('Story view recording skipped:', error);
  }
}

export async function fetchStoryViewers(storyId: string): Promise<StoryViewer[]> {
  try {
    const snap = await getDocs(query(collection(db, 'stories', storyId, 'views'), limit(50)));
    return snap.docs.map((d) => ({
      viewerId: d.data().viewerId,
      viewerUsername: d.data().viewerUsername,
      viewerAvatarUrl: d.data().viewerAvatarUrl || '',
      viewedAtMs: tsToMs(d.data().viewedAt),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `stories/${storyId}/views`);
  }
}

export async function reactToStory(story: StoryItem, actor: UserProfile, emoji: string): Promise<void> {
  try {
    await setDoc(doc(db, 'stories', story.id, 'reactions', actor.uid), {
      storyId: story.id,
      userId: actor.uid,
      emoji: emoji.slice(0, 16),
      createdAt: serverTimestamp(),
    });
    if (story.authorId !== actor.uid) {
      await createNotification({
        recipientId: story.authorId,
        actor,
        type: 'story_reaction',
        targetId: story.id,
        message: `@${actor.username} reacted ${emoji} to your story.`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stories/${story.id}/reactions/${actor.uid}`);
  }
}

export async function deleteStory(storyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `stories/${storyId}`);
  }
}

export async function toggleStoryHighlight(storyId: string, isHighlight: boolean, highlightTitle = 'Featured'): Promise<void> {
  try {
    await updateDoc(doc(db, 'stories', storyId), {
      isHighlight,
      highlightTitle: sanitizeText(highlightTitle, 40),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `stories/${storyId}`);
  }
}

export async function followOrRequestUser(actor: UserProfile, target: UserProfile): Promise<'following' | 'requested'> {
  if (actor.uid === target.uid) throw new Error('Cannot follow yourself.');
  try {
    if (target.isPrivate || target.whoCanFollow === 'approved') {
      const reqId = `${actor.uid}_${target.uid}`;
      await setDoc(doc(db, 'follow_requests', reqId), {
        requesterId: actor.uid,
        requesterUsername: actor.username,
        requesterAvatarUrl: actor.avatarUrl,
        targetId: target.uid,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await createNotification({
        recipientId: target.uid,
        actor,
        type: 'follow_request',
        targetId: reqId,
        message: `@${actor.username} requested to follow you.`,
      });
      return 'requested';
    } else {
      const followId = `${actor.uid}_${target.uid}`;
      const batch = writeBatch(db);
      batch.set(doc(db, 'follows', followId), {
        followerId: actor.uid,
        followingId: target.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'profiles', target.uid), {
        followersCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'profiles', actor.uid), {
        followingCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await createNotification({
        recipientId: target.uid,
        actor,
        type: 'follow',
        targetId: actor.uid,
        message: `@${actor.username} started following you.`,
      });
      return 'following';
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'follows');
  }
}

export async function unfollowUser(actor: UserProfile, target: UserProfile): Promise<void> {
  const followId = `${actor.uid}_${target.uid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'follows', followId));
    if (target.followersCount > 0) {
      batch.update(doc(db, 'profiles', target.uid), {
        followersCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    }
    if (actor.followingCount > 0) {
      batch.update(doc(db, 'profiles', actor.uid), {
        followingCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `follows/${followId}`);
  }
}

export async function respondFollowRequest(
  req: FollowRequestItem,
  decision: 'accepted' | 'rejected',
  targetProfile: UserProfile
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'follow_requests', req.id), {
      status: decision,
      updatedAt: serverTimestamp(),
    });
    if (decision === 'accepted') {
      const followId = `${req.requesterId}_${targetProfile.uid}`;
      batch.set(doc(db, 'follows', followId), {
        followerId: req.requesterId,
        followingId: targetProfile.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'profiles', targetProfile.uid), {
        followersCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `follow_requests/${req.id}`);
  }
}

export async function startOrGetConversation(
  actor: UserProfile,
  targetUid: string,
  asRequest = false
): Promise<ConversationItem> {
  if (actor.uid === targetUid) throw new Error('Cannot message yourself.');
  const sorted = [actor.uid, targetUid].sort();
  const convId = `${sorted[0]}__${sorted[1]}`;
  const convRef = doc(db, 'conversations', convId);
  try {
    const snap = await getDoc(convRef);
    if (snap.exists()) {
      const d = snap.data();
      return {
        id: snap.id,
        memberIds: d.memberIds,
        initiatorId: d.initiatorId,
        isRequest: Boolean(d.isRequest),
        lastMessageText: d.lastMessageText || '',
        lastMessageAtMs: tsToMs(d.lastMessageAt),
        updatedAtMs: tsToMs(d.updatedAt),
      };
    }
    await setDoc(convRef, {
      memberIds: sorted,
      initiatorId: actor.uid,
      isRequest: asRequest,
      lastMessageText: '',
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: convId,
      memberIds: sorted,
      initiatorId: actor.uid,
      isRequest: asRequest,
      lastMessageText: '',
      lastMessageAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function sendMessage(params: {
  conversationId: string;
  sender: UserProfile;
  recipientId: string;
  text: string;
  mediaUrl?: string;
  replyTo?: ChatMessage;
}): Promise<void> {
  const cleanText = sanitizeText(params.text, 2000);
  try {
    await addDoc(collection(db, 'conversations', params.conversationId, 'messages'), {
      conversationId: params.conversationId,
      senderId: params.sender.uid,
      text: cleanText,
      ...(params.mediaUrl ? { mediaUrl: params.mediaUrl } : {}),
      ...(params.replyTo ? { replyToId: params.replyTo.id, replyPreview: params.replyTo.text.slice(0, 120) } : {}),
      isUnsent: false,
      readBy: [params.sender.uid],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'conversations', params.conversationId), {
      lastMessageText: cleanText || 'Shared an image',
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientId: params.recipientId,
      actor: params.sender,
      type: 'message',
      targetId: params.conversationId,
      message: `@${params.sender.username} sent you a message.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `conversations/${params.conversationId}/messages`);
  }
}

export async function unsendMessage(conversationId: string, messageId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', conversationId, 'messages', messageId), {
      isUnsent: true,
      text: 'This message was unsent.',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `conversations/${conversationId}/messages/${messageId}`);
  }
}

export async function reactToMessage(conversationId: string, messageId: string, emoji: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', conversationId, 'messages', messageId), {
      reactionEmoji: emoji.slice(0, 16),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `conversations/${conversationId}/messages/${messageId}`);
  }
}

export async function acceptMessageRequest(conversationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      isRequest: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `conversations/${conversationId}`);
  }
}

export async function markConversationMessagesRead(
  conversationId: string,
  readerId: string,
  messageIds: string[]
): Promise<void> {
  if (messageIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const msgId of messageIds.slice(0, 20)) {
      batch.update(doc(db, 'conversations', conversationId, 'messages', msgId), {
        readBy: arrayUnion(readerId),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    console.warn('Read receipt update skipped:', error);
  }
}

export async function createNotification(params: {
  recipientId: string;
  actor: UserProfile;
  type: NotificationItem['type'];
  targetId?: string;
  message: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      recipientId: params.recipientId,
      actorId: params.actor.uid,
      actorUsername: params.actor.username,
      actorAvatarUrl: params.actor.avatarUrl,
      type: params.type,
      ...(params.targetId ? { targetId: params.targetId } : {}),
      message: sanitizeText(params.message, 300),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Notification creation skipped:', error);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function deleteNotification(notificationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notifications/${notificationId}`);
  }
}

export async function blockUser(blockerId: string, blockedId: string): Promise<void> {
  const blockId = `${blockerId}_${blockedId}`;
  try {
    await setDoc(doc(db, 'blocks', blockId), {
      blockerId,
      blockedId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `blocks/${blockId}`);
  }
}

export async function unblockUser(blockerId: string, blockedId: string): Promise<void> {
  const blockId = `${blockerId}_${blockedId}`;
  try {
    await deleteDoc(doc(db, 'blocks', blockId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `blocks/${blockId}`);
  }
}

export async function submitReport(params: {
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  targetOwnerId?: string;
  reason: ReportReason;
  explanation: string;
}): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, 'reports'), {
      reporterId: params.reporterId,
      targetType: params.targetType,
      targetId: params.targetId,
      ...(params.targetOwnerId ? { targetOwnerId: params.targetOwnerId } : {}),
      reason: params.reason,
      explanation: sanitizeText(params.explanation, 1000),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'reports');
  }
}

export async function submitAppeal(userId: string, moderationActionId: string, reason: string): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, 'appeals'), {
      userId,
      moderationActionId,
      reason: sanitizeText(reason, 1000),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'appeals');
  }
}

export async function saveSearchTerm(userId: string, term: string): Promise<void> {
  const clean = sanitizeText(term, 100);
  if (!clean) return;
  try {
    await addDoc(collection(db, 'search_history'), {
      userId,
      query: clean,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Search history save skipped:', error);
  }
}

export async function deleteSearchHistoryTerm(userId: string, term: string): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'search_history'), where('userId', '==', userId), limit(50))
    );
    const matching = snap.docs.filter((d) => String(d.data().query) === term);
    if (matching.length === 0) return;
    const batch = writeBatch(db);
    for (const d of matching) {
      batch.delete(d.ref);
    }
    await batch.commit();
  } catch (error) {
    console.warn('Search term delete skipped:', error);
  }
}

export async function clearUserSearchHistory(userId: string): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'search_history'), where('userId', '==', userId), limit(50))
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
  } catch (error) {
    console.warn('Search history clear skipped:', error);
  }
}

async function assertAdminSession(): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Restricted: Verified administrator authentication is required.');
  }
  if (!isDesignatedAdminEmail(user.email)) {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid)).catch(() => null);
    if (!adminSnap?.exists()) {
      throw new Error('Restricted: Administrator privileges are required.');
    }
  }
  return user.uid;
}

export async function adminFetchDashboardData(): Promise<{
  profiles: UserProfile[];
  reports: ReportItem[];
  appeals: AppealItem[];
  auditLogs: AuditLogItem[];
  posts: PostItem[];
}> {
  try {
    await assertAdminSession();
    const [profSnap, repSnap, appSnap, logSnap, postSnap] = await Promise.all([
      getDocs(query(collection(db, 'profiles'), limit(50))),
      getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'appeals'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(50))),
    ]);

    return {
      profiles: profSnap.docs.map((d) => mapDocToProfile(d.id, d.data())),
      reports: repSnap.docs.map((d) => ({
        id: d.id,
        reporterId: d.data().reporterId,
        targetType: d.data().targetType,
        targetId: d.data().targetId,
        targetOwnerId: d.data().targetOwnerId,
        reason: d.data().reason,
        explanation: d.data().explanation || '',
        status: d.data().status,
        createdAtMs: tsToMs(d.data().createdAt),
      })),
      appeals: appSnap.docs.map((d) => ({
        id: d.id,
        userId: d.data().userId,
        moderationActionId: d.data().moderationActionId,
        reason: d.data().reason,
        status: d.data().status,
        adminNote: d.data().adminNote || '',
        createdAtMs: tsToMs(d.data().createdAt),
      })),
      auditLogs: logSnap.docs.map((d) => ({
        id: d.id,
        adminId: d.data().adminId,
        action: d.data().action,
        targetType: d.data().targetType,
        targetId: d.data().targetId,
        details: d.data().details || '',
        createdAtMs: tsToMs(d.data().createdAt),
      })),
      posts: postSnap.docs.map((d) => mapDocToPost(d.id, d.data())),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function adminPerformModeration(params: {
  adminId: string;
  report?: ReportItem;
  targetType: ReportTargetType;
  targetId: string;
  targetUserId: string;
  action: ModerationActionItem['action'];
  reason: string;
}): Promise<void> {
  const cleanReason = sanitizeText(params.reason, 500) || 'Policy review';
  try {
    const verifiedAdminId = await assertAdminSession();
    await addDoc(collection(db, 'moderation_actions'), {
      adminId: verifiedAdminId,
      ...(params.report ? { reportId: params.report.id } : {}),
      targetType: params.targetType,
      targetId: params.targetId,
      targetUserId: params.targetUserId,
      action: params.action,
      reason: cleanReason,
      createdAt: serverTimestamp(),
    });

    if (params.report) {
      await updateDoc(doc(db, 'reports', params.report.id), {
        status: params.action === 'dismiss' ? 'dismissed' : 'resolved',
        updatedAt: serverTimestamp(),
      });
    }

    if (params.action === 'suspend_user' || (params.action === 'remove_content' && params.targetType === 'account')) {
      await updateDoc(doc(db, 'profiles', params.targetUserId), {
        accountStatus: 'suspended',
        updatedAt: serverTimestamp(),
      });
    } else if (params.action === 'restore_user') {
      await updateDoc(doc(db, 'profiles', params.targetUserId), {
        accountStatus: 'active',
        updatedAt: serverTimestamp(),
      });
    } else if (params.action === 'remove_content' && params.targetType === 'post') {
      await updateDoc(doc(db, 'posts', params.targetId), {
        isRemoved: true,
        updatedAt: serverTimestamp(),
      });
    }

    await addDoc(collection(db, 'audit_logs'), {
      adminId: verifiedAdminId,
      action: `moderation:${params.action}`,
      targetType: params.targetType,
      targetId: params.targetId,
      details: cleanReason,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'moderation_actions');
  }
}

export async function adminResolveAppeal(
  adminId: string,
  appealId: string,
  status: 'approved' | 'rejected',
  adminNote: string
): Promise<void> {
  try {
    const verifiedAdminId = await assertAdminSession();
    await updateDoc(doc(db, 'appeals', appealId), {
      status,
      adminNote: sanitizeText(adminNote, 500),
      updatedAt: serverTimestamp(),
    });
    await addDoc(collection(db, 'audit_logs'), {
      adminId: verifiedAdminId,
      action: `appeal:${status}`,
      targetType: 'appeal',
      targetId: appealId,
      details: sanitizeText(adminNote, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appeals/${appealId}`);
  }
}

export { onSnapshot, collection, query, where, orderBy, limit, doc };
