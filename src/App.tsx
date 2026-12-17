import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  deleteDoc,
  type QueryDocumentSnapshot,
  type DocumentData,
} from 'firebase/firestore';
import { Bell, MailCheck, ShieldAlert, X } from 'lucide-react';
import {
  auth,
  db,
  logOutFirebase,
  deleteCurrentFirebaseUser,
  resendVerificationEmail,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  ensureUserAccountProvisioned,
  fetchPublicProfiles,
  fetchPublicPostsPaginated,
  fetchPostById,
  fetchLikedPostIdsForUser,
  fetchPrivacyAndPrefs,
  savePrivacySettings,
  saveUserPreferences,
  updateProfileDetails,
  publishPost,
  updateOwnPost,
  deleteOwnPost,
  togglePostLike,
  toggleSavePost,
  addPostComment,
  publishStory,
  recordStoryView,
  reactToStory,
  deleteStory,
  toggleStoryHighlight,
  followOrRequestUser,
  unfollowUser,
  respondFollowRequest,
  startOrGetConversation,
  markNotificationRead,
  deleteNotification,
  blockUser,
  unblockUser,
  submitReport,
  saveSearchTerm,
  deleteSearchHistoryTerm,
  clearUserSearchHistory,
  mapDocToPost,
  mapDocToStory,
  mapDocToProfile,
} from './services/mistiService';
import {
  canAccessAdminDashboard,
  canMessageTarget,
  filterNotificationsByPrefs,
  isDesignatedAdminEmail,
  mergeUniqueByIdSorted,
  parseInitialRouteIntent,
  parseShareQueryParams,
} from './utils/validation';
import type {
  AppRoute,
  ConversationItem,
  FollowRequestItem,
  ModerationActionItem,
  NotificationItem,
  PostComment,
  PostItem,
  PrivacySetting,
  ReportReason,
  ReportTargetType,
  StoryItem,
  UserPreference,
  UserProfile,
} from './types/misti';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthView } from './components/AuthView';
import { SidebarNav } from './components/SidebarNav';
import { HomeFeedView } from './components/HomeFeedView';
import { ExploreSearchViews } from './components/ExploreSearchViews';
import { StoriesView, CreatePostView } from './components/StoriesCreateViews';
import { ProfileView } from './components/ProfileView';
import { MessagesView } from './components/MessagesView';
import { NotificationsView } from './components/NotificationsView';
import { SettingsPrivacyView } from './components/SettingsPrivacyView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ReportModal } from './components/ReportModal';
import { StoryViewerModal } from './components/StoryViewerModal';
import { PostCard } from './components/PostCard';
import { LegalPoliciesModal, MISTI_COPYRIGHT_TEXT, type LegalTab } from './components/LegalPoliciesModal';

const DEFAULT_PRIVACY: PrivacySetting = {
  uid: '',
  isPrivate: false,
  whoCanFollow: 'everyone',
  whoCanMessage: 'everyone',
  showOnlineStatus: true,
  showReadReceipts: true,
  allowTagging: 'everyone',
  accountVisibility: 'discoverable',
  hideStoriesFrom: [],
};

const DEFAULT_PREFS: UserPreference = {
  uid: '',
  theme: 'light',
  notifyFollows: true,
  notifyLikes: true,
  notifyComments: true,
  notifyMessages: true,
  notifyStories: true,
  notifySecurity: true,
  hideSensitiveContent: false,
};

const PENDING_ONBOARDING_KEY = 'misti_pending_onboarding';

type OnboardingMeta = {
  username: string;
  displayName: string;
  dob: string;
  ageGroup: 'teen_13_17' | 'adult_18_plus';
  isAdultVerified: boolean;
};

function readStoredOnboarding(): OnboardingMeta | null {
  try {
    const raw = sessionStorage.getItem(PENDING_ONBOARDING_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OnboardingMeta;
  } catch {
    return null;
  }
}

function MistiAppInner() {
  const initialShareParams = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseShareQueryParams(window.location.search)
        : { autostart: false, postId: null, username: null },
    []
  );
  const initialRouteIntent = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseInitialRouteIntent(window.location.pathname, window.location.search, window.location.hash)
        : { requestedAdminRoute: false },
    []
  );

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailVerifiedFlag, setEmailVerifiedFlag] = useState(false);
  const [visitorMode, setVisitorMode] = useState<boolean>(
    Boolean(initialShareParams.autostart || initialShareParams.postId || initialShareParams.username)
  );
  const pendingOnboardingRef = useRef<OnboardingMeta | null>(
    typeof window !== 'undefined' ? readStoredOnboarding() : null
  );

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeRoute, setActiveRoute] = useState<AppRoute>('home');
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [deepLinkedPost, setDeepLinkedPost] = useState<PostItem | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [privacy, setPrivacy] = useState<PrivacySetting>(DEFAULT_PRIVACY);
  const [prefs, setPrefs] = useState<UserPreference>(DEFAULT_PREFS);

  // Live collections
  const [livePosts, setLivePosts] = useState<PostItem[]>([]);
  const [paginatedPosts, setPaginatedPosts] = useState<PostItem[]>([]);
  const [ownPosts, setOwnPosts] = useState<PostItem[]>([]);
  const [liveProfiles, setLiveProfiles] = useState<UserProfile[]>([]);
  const [liveStories, setLiveStories] = useState<StoryItem[]>([]);
  const [ownStories, setOwnStories] = useState<StoryItem[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [lastPostDoc, setLastPostDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [loadingMorePosts, setLoadingMorePosts] = useState(false);
  const [feedFilter, setFeedFilter] = useState<'all' | 'following'>('all');

  // Relational & interaction states
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(new Set());
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [requestedIds, setRequestedIds] = useState<Set<string>>(new Set());
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());
  const [followRequests, setFollowRequests] = useState<FollowRequestItem[]>([]);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [moderationActions, setModerationActions] = useState<ModerationActionItem[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [searchSeedQuery, setSearchSeedQuery] = useState('');

  // Overlays & feedback
  const [activeStory, setActiveStory] = useState<StoryItem | null>(null);
  const [selectedExplorePostId, setSelectedExplorePostId] = useState<string | null>(null);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab | null>(null);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [reportTarget, setReportTarget] = useState<{
    type: ReportTargetType;
    id: string;
    ownerId?: string;
    label: string;
  } | null>(null);

  const notifDropdownRef = useRef<HTMLDivElement>(null);
  const checkedLikeIdsRef = useRef<Set<string>>(new Set());
  const pendingActionsRef = useRef<Set<string>>(new Set());
  const handledShareLinkRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 3200);
  };

  const setPendingOnboarding = (meta: OnboardingMeta | null) => {
    pendingOnboardingRef.current = meta;
    try {
      if (meta) sessionStorage.setItem(PENDING_ONBOARDING_KEY, JSON.stringify(meta));
      else sessionStorage.removeItem(PENDING_ONBOARDING_KEY);
    } catch {
      // Ignore storage failures
    }
  };

  const hydrateVerifiedAccount = async (user: User) => {
    const onboarding = pendingOnboardingRef.current || readStoredOnboarding() || undefined;
    const prof = await ensureUserAccountProvisioned(user, onboarding);
    setCurrentUser(prof);
    setPendingOnboarding(null);
    setVisitorMode(true);

    const { privacy: pSet, prefs: uPref } = await fetchPrivacyAndPrefs(user.uid);
    setPrivacy(pSet);
    setPrefs(uPref);
    setTheme(uPref.theme);

    const adminDoc = await getDoc(doc(db, 'admins', user.uid)).catch(() => null);
    const bootstrapped = isDesignatedAdminEmail(user.email) && user.emailVerified;
    setIsAdmin(prof.accountStatus !== 'suspended' && Boolean(adminDoc?.exists() || bootstrapped));
  };

  // Sync theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Close notification dropdown on outside click or Escape
  useEffect(() => {
    if (!notifDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(e.target as Node)) {
        setNotifDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [notifDropdownOpen]);

  // Close Explore post detail modal on Escape
  useEffect(() => {
    if (!selectedExplorePostId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedExplorePostId(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedExplorePostId]);

  // Reset scroll to top on auth transition or view change so sticky headers never clip content
  useEffect(() => {
    if (initialShareParams.postId && activeRoute === 'home') return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [visitorMode, firebaseUser?.uid, emailVerifiedFlag, activeRoute, viewingProfileId, initialShareParams.postId]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setEmailVerifiedFlag(Boolean(user?.emailVerified));
      checkedLikeIdsRef.current.clear();
      if (user && user.emailVerified) {
        try {
          await hydrateVerifiedAccount(user);
        } catch (err) {
          console.error('Profile sync error:', err);
        }
      } else {
        setCurrentUser(null);
        setIsAdmin(false);
        setPrivacy(DEFAULT_PRIVACY);
        setPrefs(DEFAULT_PREFS);
        setLikedPostIds(new Set());
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load initial public posts, stories, and profiles
  useEffect(() => {
    let active = true;
    (async () => {
      setLoadingFeed(true);
      try {
        const [postsRes, profilesRes] = await Promise.all([
          fetchPublicPostsPaginated(10).catch(() => ({ posts: [], lastDoc: null })),
          fetchPublicProfiles().catch(() => []),
        ]);
        if (!active) return;
        setLivePosts(postsRes.posts);
        setLastPostDoc(postsRes.lastDoc);
        setHasMorePosts(postsRes.posts.length >= 10);
        setLiveProfiles(profilesRes);
      } finally {
        if (active) setLoadingFeed(false);
      }
    })();

    const postQ = query(
      collection(db, 'posts'),
      where('visibility', '==', 'public'),
      where('isRemoved', '==', false),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const unsubPosts = onSnapshot(
      postQ,
      (snap) => {
        setLivePosts(snap.docs.map((d) => mapDocToPost(d.id, d.data())));
      },
      () => undefined
    );

    const storyQ = query(
      collection(db, 'stories'),
      where('visibility', '==', 'public'),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const unsubStories = onSnapshot(
      storyQ,
      (snap) => {
        const now = Date.now();
        setLiveStories(
          snap.docs
            .map((d) => mapDocToStory(d.id, d.data()))
            .filter((s) => s.isHighlight || s.expiresAtMs > now)
        );
      },
      () => undefined
    );

    const profQ = query(
      collection(db, 'profiles'),
      where('accountStatus', '==', 'active'),
      limit(40)
    );
    const unsubProfiles = onSnapshot(
      profQ,
      (snap) => {
        setLiveProfiles(snap.docs.map((d) => mapDocToProfile(d.id, d.data())));
      },
      () => undefined
    );

    return () => {
      active = false;
      unsubPosts();
      unsubStories();
      unsubProfiles();
    };
  }, []);

  // Signed-in verified user realtime subscriptions
  useEffect(() => {
    if (!authReady || !firebaseUser || !emailVerifiedFlag) {
      setOwnPosts([]);
      setOwnStories([]);
      setFollowingIds(new Set());
      setRequestedIds(new Set());
      setBlockedIds(new Set());
      setSavedPostIds(new Set());
      setFollowRequests([]);
      setConversations([]);
      setNotifications([]);
      setModerationActions([]);
      return;
    }
    const uid = firebaseUser.uid;

    const unsubOwnPosts = onSnapshot(
      query(collection(db, 'posts'), where('authorId', '==', uid), limit(30)),
      (snap) => {
        setOwnPosts(
          snap.docs
            .map((d) => mapDocToPost(d.id, d.data()))
            .filter((p) => !p.isRemoved)
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
    );

    const unsubOwnStories = onSnapshot(
      query(collection(db, 'stories'), where('authorId', '==', uid), limit(30)),
      (snap) => {
        const now = Date.now();
        setOwnStories(
          snap.docs
            .map((d) => mapDocToStory(d.id, d.data()))
            .filter((s) => s.isHighlight || s.expiresAtMs > now)
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'stories')
    );

    const unsubFollows = onSnapshot(
      query(collection(db, 'follows'), where('followerId', '==', uid), limit(100)),
      (snap) => setFollowingIds(new Set(snap.docs.map((d) => d.data().followingId))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'follows')
    );

    const unsubOutgoingReq = onSnapshot(
      query(collection(db, 'follow_requests'), where('requesterId', '==', uid), limit(50)),
      (snap) => {
        const pending = snap.docs
          .filter((d) => d.data().status === 'pending')
          .map((d) => d.data().targetId);
        setRequestedIds(new Set(pending));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'follow_requests')
    );

    const unsubIncomingReq = onSnapshot(
      query(collection(db, 'follow_requests'), where('targetId', '==', uid), limit(50)),
      (snap) => {
        setFollowRequests(
          snap.docs
            .filter((d) => d.data().status === 'pending')
            .map((d) => ({
              id: d.id,
              requesterId: d.data().requesterId,
              requesterUsername: d.data().requesterUsername || 'member',
              requesterAvatarUrl: d.data().requesterAvatarUrl || '',
              targetId: d.data().targetId,
              status: d.data().status,
              createdAtMs: d.data().createdAt?.toMillis?.() || Date.now(),
            }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'follow_requests')
    );

    const unsubBlocks = onSnapshot(
      query(collection(db, 'blocks'), where('blockerId', '==', uid), limit(100)),
      (snap) => setBlockedIds(new Set(snap.docs.map((d) => d.data().blockedId))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'blocks')
    );

    const unsubSaved = onSnapshot(
      query(collection(db, 'users', uid, 'saved_posts'), limit(100)),
      (snap) => setSavedPostIds(new Set(snap.docs.map((d) => d.data().postId))),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/saved_posts`)
    );

    const unsubConvs = onSnapshot(
      query(collection(db, 'conversations'), where('memberIds', 'array-contains', uid), limit(40)),
      (snap) => {
        setConversations(
          snap.docs.map((d) => ({
            id: d.id,
            memberIds: d.data().memberIds,
            initiatorId: d.data().initiatorId,
            isRequest: Boolean(d.data().isRequest),
            lastMessageText: d.data().lastMessageText || '',
            lastMessageAtMs: d.data().lastMessageAt?.toMillis?.() || Date.now(),
            updatedAtMs: d.data().updatedAt?.toMillis?.() || Date.now(),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
    );

    const unsubNotifs = onSnapshot(
      query(
        collection(db, 'notifications'),
        where('recipientId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(40)
      ),
      (snap) => {
        setNotifications(
          snap.docs.map((d) => ({
            id: d.id,
            recipientId: d.data().recipientId,
            actorId: d.data().actorId,
            actorUsername: d.data().actorUsername || 'member',
            actorAvatarUrl: d.data().actorAvatarUrl || '',
            type: d.data().type,
            targetId: d.data().targetId,
            message: d.data().message,
            isRead: Boolean(d.data().isRead),
            createdAtMs: d.data().createdAt?.toMillis?.() || Date.now(),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    getDocs(query(collection(db, 'moderation_actions'), where('targetUserId', '==', uid), limit(20)))
      .then((snap) => {
        setModerationActions(
          snap.docs.map((d) => ({
            id: d.id,
            adminId: d.data().adminId,
            reportId: d.data().reportId,
            targetType: d.data().targetType,
            targetId: d.data().targetId,
            targetUserId: d.data().targetUserId,
            action: d.data().action,
            reason: d.data().reason,
            createdAtMs: d.data().createdAt?.toMillis?.() || Date.now(),
          }))
        );
      })
      .catch(() => undefined);

    getDocs(query(collection(db, 'search_history'), where('userId', '==', uid), orderBy('createdAt', 'desc'), limit(12)))
      .then((snap) => {
        const terms = snap.docs.map((d) => String(d.data().query));
        if (terms.length > 0) setRecentSearches([...new Set(terms)]);
      })
      .catch(() => undefined);

    return () => {
      unsubOwnPosts();
      unsubOwnStories();
      unsubFollows();
      unsubOutgoingReq();
      unsubIncomingReq();
      unsubBlocks();
      unsubSaved();
      unsubConvs();
      unsubNotifs();
    };
  }, [authReady, firebaseUser?.uid, emailVerifiedFlag]);

  // Keep currentUser stats synchronized with live Firestore profile updates
  const syncedCurrentUser = useMemo(() => {
    if (!currentUser) return null;
    return liveProfiles.find((p) => p.uid === currentUser.uid) || currentUser;
  }, [liveProfiles, currentUser]);

  // Real registered profiles, posts, and stories from Firestore
  const allProfiles = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const p of liveProfiles) map.set(p.uid, p);
    if (syncedCurrentUser && !liveProfiles.some((p) => p.uid === syncedCurrentUser.uid)) {
      map.set(syncedCurrentUser.uid, syncedCurrentUser);
    }
    return Array.from(map.values());
  }, [liveProfiles, syncedCurrentUser]);

  const verifiedAuthorIds = useMemo(
    () => new Set(allProfiles.filter((p) => p.isVerified).map((p) => p.uid)),
    [allProfiles]
  );

  const allPosts = useMemo(() => {
    const merged = mergeUniqueByIdSorted(
      paginatedPosts,
      deepLinkedPost ? [deepLinkedPost] : [],
      livePosts,
      ownPosts
    );
    return merged.filter((p) => {
      if (p.isRemoved || blockedIds.has(p.authorId)) return false;
      if (p.isSensitive && (!syncedCurrentUser?.isAdultVerified || prefs.hideSensitiveContent)) {
        return false;
      }
      return true;
    });
  }, [
    paginatedPosts,
    deepLinkedPost,
    livePosts,
    ownPosts,
    blockedIds,
    syncedCurrentUser?.isAdultVerified,
    prefs.hideSensitiveContent,
  ]);

  // Hydrate likedPostIds for loaded posts once verified user & posts are ready
  useEffect(() => {
    if (!firebaseUser || !emailVerifiedFlag || allPosts.length === 0) return;
    const uncheckedIds = allPosts
      .map((p) => p.id)
      .filter((id) => !checkedLikeIdsRef.current.has(id));
    if (uncheckedIds.length === 0) return;
    uncheckedIds.forEach((id) => checkedLikeIdsRef.current.add(id));
    fetchLikedPostIdsForUser(uncheckedIds, firebaseUser.uid).then((likedIds) => {
      if (likedIds.length === 0) return;
      setLikedPostIds((prev) => {
        const next = new Set(prev);
        likedIds.forEach((id) => next.add(id));
        return next;
      });
    });
  }, [firebaseUser?.uid, emailVerifiedFlag, allPosts]);

  // Deep-link resolution for /?user= and /?post=
  useEffect(() => {
    if (handledShareLinkRef.current) return;
    if (initialShareParams.username) {
      const target = allProfiles.find(
        (p) => p.username.toLowerCase() === initialShareParams.username
      );
      if (target) {
        handledShareLinkRef.current = true;
        setViewingProfileId(target.uid);
        setActiveRoute('profile');
      }
      return;
    }
    if (initialShareParams.postId) {
      const targetId = initialShareParams.postId;
      const existing = allPosts.find((p) => p.id === targetId);
      if (existing) {
        handledShareLinkRef.current = true;
        setActiveRoute('home');
        window.setTimeout(() => {
          document.getElementById(`post-${targetId}`)?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }, 120);
        return;
      }
      if (!loadingFeed) {
        handledShareLinkRef.current = true;
        fetchPostById(targetId).then((fetched) => {
          if (fetched) {
            setDeepLinkedPost(fetched);
            setActiveRoute('home');
            window.setTimeout(() => {
              document.getElementById(`post-${targetId}`)?.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
              });
            }, 160);
          } else {
            showToast('Shared post could not be found.');
          }
        });
      }
    }
  }, [initialShareParams, allProfiles, allPosts, loadingFeed]);

  const feedPosts = useMemo(() => {
    if (feedFilter === 'following' && syncedCurrentUser) {
      return allPosts.filter((p) => followingIds.has(p.authorId) || p.authorId === syncedCurrentUser.uid);
    }
    return allPosts;
  }, [allPosts, feedFilter, followingIds, syncedCurrentUser]);

  const allStories = useMemo(() => {
    const now = Date.now();
    return mergeUniqueByIdSorted(liveStories, ownStories).filter(
      (s) => !blockedIds.has(s.authorId) && (s.isHighlight || s.expiresAtMs > now)
    );
  }, [liveStories, ownStories, blockedIds]);

  const suggestedProfiles = useMemo(
    () =>
      allProfiles
        .filter((p) => p.uid !== syncedCurrentUser?.uid && !blockedIds.has(p.uid))
        .slice(0, 5),
    [allProfiles, syncedCurrentUser?.uid, blockedIds]
  );

  const visibleNotifications = useMemo(
    () => filterNotificationsByPrefs(notifications, prefs),
    [notifications, prefs]
  );

  const requireVerifiedUser = (): UserProfile | null => {
    if (!firebaseUser || !emailVerifiedFlag || !syncedCurrentUser) {
      if (firebaseUser && !emailVerifiedFlag) {
        showToast('Please verify your email address to interact and publish.');
      } else {
        showToast('Please sign in to interact and save to your account.');
      }
      setVisitorMode(false);
      return null;
    }
    if (syncedCurrentUser.accountStatus === 'suspended') {
      showToast('Your account is currently suspended. Submit an appeal in Settings.');
      return null;
    }
    return syncedCurrentUser;
  };

  // Handlers
  const handleToggleLike = async (post: PostItem) => {
    const actor = requireVerifiedUser();
    if (!actor) return;
    const lockKey = `like:${post.id}`;
    if (pendingActionsRef.current.has(lockKey)) return;
    pendingActionsRef.current.add(lockKey);
    try {
      const nowLiked = await togglePostLike(post, actor);
      setLikedPostIds((prev) => {
        const next = new Set(prev);
        if (nowLiked) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to update like.');
    } finally {
      pendingActionsRef.current.delete(lockKey);
    }
  };

  const handleToggleSave = async (post: PostItem) => {
    const actor = requireVerifiedUser();
    if (!actor) return;
    const lockKey = `save:${post.id}`;
    if (pendingActionsRef.current.has(lockKey)) return;
    pendingActionsRef.current.add(lockKey);
    try {
      const nowSaved = await toggleSavePost(post, actor.uid);
      setSavedPostIds((prev) => {
        const next = new Set(prev);
        if (nowSaved) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to save post.');
    } finally {
      pendingActionsRef.current.delete(lockKey);
    }
  };

  const handleAddComment = async (
    post: PostItem,
    content: string,
    parentId?: string
  ): Promise<PostComment | null> => {
    const actor = requireVerifiedUser();
    if (!actor) return null;
    try {
      return await addPostComment(post, actor, content, parentId);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to post comment.');
      return null;
    }
  };

  const handleFollowUser = async (target: UserProfile) => {
    const actor = requireVerifiedUser();
    if (!actor) return;
    const lockKey = `follow:${target.uid}`;
    if (pendingActionsRef.current.has(lockKey)) return;
    pendingActionsRef.current.add(lockKey);
    try {
      if (followingIds.has(target.uid)) {
        await unfollowUser(actor, target);
      } else {
        const res = await followOrRequestUser(actor, target);
        showToast(res === 'requested' ? `Follow request sent to @${target.username}` : `Following @${target.username}`);
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to update follow status.');
    } finally {
      pendingActionsRef.current.delete(lockKey);
    }
  };

  const handleCancelRequest = async (target: UserProfile) => {
    const actor = requireVerifiedUser();
    if (!actor) return;
    try {
      await deleteDoc(doc(db, 'follow_requests', `${actor.uid}_${target.uid}`));
      showToast('Follow request cancelled.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel follow request.');
    }
  };

  const handleOpenProfile = (uid: string) => {
    setSelectedExplorePostId(null);
    setViewingProfileId(uid);
    setActiveRoute('profile');
  };

  const handleToggleTheme = async () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    if (syncedCurrentUser) {
      const { uid: _u, ...rest } = prefs;
      setPrefs((p) => ({ ...p, theme: next }));
      await saveUserPreferences(syncedCurrentUser.uid, { ...rest, theme: next }).catch(() => undefined);
    }
  };

  const handleLoadMorePosts = async () => {
    if (!lastPostDoc || loadingMorePosts) return;
    setLoadingMorePosts(true);
    try {
      const res = await fetchPublicPostsPaginated(10, lastPostDoc);
      setPaginatedPosts((prev) => mergeUniqueByIdSorted(prev, res.posts));
      setLastPostDoc(res.lastDoc);
      setHasMorePosts(res.posts.length >= 10);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to load older posts.');
    } finally {
      setLoadingMorePosts(false);
    }
  };

  const canAccessAdmin = canAccessAdminDashboard({
    isAuthenticated: Boolean(firebaseUser && syncedCurrentUser),
    emailVerified: emailVerifiedFlag,
    isAdmin,
    accountStatus: syncedCurrentUser?.accountStatus,
  });

  // Enforce admin-only routing on initial URL intent (/admin, ?route=admin, #admin)
  const handledAdminIntentRef = useRef(false);
  useEffect(() => {
    if (!authReady || handledAdminIntentRef.current) return;
    if (!initialRouteIntent.requestedAdminRoute) {
      handledAdminIntentRef.current = true;
      return;
    }

    const isSignedInVerified = Boolean(firebaseUser && emailVerifiedFlag);
    if (isSignedInVerified && !syncedCurrentUser) return;
    if (!isSignedInVerified && !visitorMode) return;

    handledAdminIntentRef.current = true;
    if (canAccessAdmin) {
      setActiveRoute('admin');
    } else {
      setActiveRoute('home');
      if (typeof window !== 'undefined') {
        const nextUrl = initialShareParams.autostart ? '/?autostart=1' : '/';
        window.history.replaceState({}, '', nextUrl);
      }
      showToast('Access denied: Admin privileges required.');
    }
  }, [
    authReady,
    firebaseUser,
    emailVerifiedFlag,
    syncedCurrentUser,
    visitorMode,
    canAccessAdmin,
    initialRouteIntent.requestedAdminRoute,
    initialShareParams.autostart,
  ]);

  // Never allow admin route to remain active for non-admin or signed-out users
  useEffect(() => {
    if (activeRoute === 'admin' && !canAccessAdmin) {
      setActiveRoute('home');
    }
  }, [activeRoute, canAccessAdmin]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF7F3] dark:bg-[#171215] flex items-center justify-center">
        <div className="text-center space-y-2">
          <span className="font-display text-4xl font-semibold text-[#6E3449]">MISTI</span>
          <p className="text-xs text-[#8A7D82]">Preparing your studio...</p>
        </div>
      </div>
    );
  }

  const needsVerificationScreen = Boolean(firebaseUser && !emailVerifiedFlag);

  if ((!firebaseUser || needsVerificationScreen) && !visitorMode) {
    return (
      <AuthView
        onContinueAsVisitor={() => setVisitorMode(true)}
        onRegistrationValidated={(meta) => setPendingOnboarding(meta)}
        unverifiedUser={
          needsVerificationScreen && firebaseUser
            ? {
                email: firebaseUser.email,
                onReloadCheck: async () => {
                  await firebaseUser.reload();
                  const verified = Boolean(firebaseUser.emailVerified);
                  setEmailVerifiedFlag(verified);
                  if (verified) {
                    await hydrateVerifiedAccount(firebaseUser);
                  }
                  return verified;
                },
                onResendVerification: async () => {
                  await resendVerificationEmail(firebaseUser);
                },
                onSignOut: async () => {
                  setPendingOnboarding(null);
                  await logOutFirebase();
                },
              }
            : null
        }
      />
    );
  }

  const profileToView =
    activeRoute === 'profile'
      ? allProfiles.find((p) => p.uid === (viewingProfileId || syncedCurrentUser?.uid)) || syncedCurrentUser
      : syncedCurrentUser;

  const unreadNotifications = visibleNotifications.filter((n) => !n.isRead).length;
  const unreadMessages = conversations.filter((c) => c.isRequest && c.initiatorId !== syncedCurrentUser?.uid).length;

  return (
    <div className="min-h-screen bg-[#FAF7F3] dark:bg-[#171215] text-[#292326] dark:text-[#F7F1F3] flex flex-col lg:flex-row pb-16 lg:pb-0">
      <SidebarNav
        activeRoute={activeRoute}
        onNavigate={(route) => {
          if (route === 'admin' && !canAccessAdmin) {
            showToast('Access denied: Admin privileges required.');
            setActiveRoute('home');
            return;
          }
          if (route === 'profile') setViewingProfileId(syncedCurrentUser?.uid || null);
          if (route === 'explore' || route === 'search') setSearchSeedQuery('');
          setActiveRoute(route);
        }}
        currentUser={syncedCurrentUser}
        unreadNotifications={unreadNotifications}
        unreadMessages={unreadMessages}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        isAdmin={canAccessAdmin}
        onSignOut={async () => {
          setPendingOnboarding(null);
          await logOutFirebase();
          setVisitorMode(false);
        }}
        onOpenAuth={() => setVisitorMode(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Subtle Desktop Utility Header */}
        <div className="hidden lg:flex items-center justify-between px-8 py-3.5 bg-white/80 dark:bg-[#211A1E]/80 backdrop-blur-md border-b border-[#EDE5E5] dark:border-[#362B30] sticky top-0 z-20">
          <div className="text-xs text-[#8A7D82] dark:text-[#B2A3A9]">
            Connect. Share. Discover.
            {!syncedCurrentUser && ' · Browsing public community feed'}
          </div>

          <div ref={notifDropdownRef} className="flex items-center gap-3 relative">
            <button
              type="button"
              aria-label="Notifications dropdown"
              onClick={() => setNotifDropdownOpen((v) => !v)}
              className="relative w-9 h-9 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] flex items-center justify-center hover:bg-[#FAF7F3] dark:hover:bg-[#171215]"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 rounded-full bg-[#6E3449] text-white text-[10px] font-mono-tabular">
                  {unreadNotifications}
                </span>
              )}
            </button>

            {notifDropdownOpen && (
              <div className="absolute right-0 top-12 w-80 bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl shadow-xl p-4 space-y-3 z-30">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Recent Activity</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifDropdownOpen(false);
                      setActiveRoute('notifications');
                    }}
                    className="text-xs text-[#6E3449] dark:text-[#D48DA3] hover:underline"
                  >
                    View all
                  </button>
                </div>
                {visibleNotifications.length === 0 ? (
                  <p className="text-xs text-[#8A7D82] py-3">No recent notifications.</p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {visibleNotifications.slice(0, 5).map((n) => (
                      <div key={n.id} className="text-xs p-2 rounded-xl bg-[#FAF7F3] dark:bg-[#171215]">
                        {n.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Unverified Email Notice when browsing public feed */}
        {needsVerificationScreen && (
          <div className="mx-4 sm:mx-8 mt-4 p-4 rounded-2xl bg-[#F3E4E8] dark:bg-[#3A1E29] border border-[#EDE5E5] dark:border-[#5E3243] flex flex-wrap items-center justify-between gap-3 text-xs text-[#292326] dark:text-[#F7F1F3]">
            <div className="flex items-center gap-2">
              <MailCheck className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3] shrink-0" />
              <span>Verify your email ({firebaseUser?.email}) to activate publishing, likes, and messaging.</span>
            </div>
            <button
              type="button"
              onClick={() => setVisitorMode(false)}
              className="px-3 py-1.5 rounded-lg bg-[#6E3449] text-white font-medium shrink-0"
            >
              Verify Email
            </button>
          </div>
        )}

        {/* Suspended Account Notice */}
        {syncedCurrentUser?.accountStatus === 'suspended' && (
          <div className="mx-4 sm:mx-8 mt-4 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center justify-between gap-4 text-xs text-rose-800 dark:text-rose-200">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Your account is suspended from publishing. Review notices and submit an appeal in Settings.</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveRoute('settings')}
              className="px-3 py-1.5 rounded-lg bg-rose-700 text-white font-medium shrink-0"
            >
              Appeal
            </button>
          </div>
        )}

        {/* Toast Feedback */}
        {toastMsg && (
          <div
            role="status"
            className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-40 px-4 py-2.5 rounded-xl bg-[#292326] text-white text-xs shadow-lg text-center sm:text-left"
          >
            {toastMsg}
          </div>
        )}

        <main className="flex-1">
          {activeRoute === 'home' && (
            <HomeFeedView
              currentUser={syncedCurrentUser}
              posts={feedPosts}
              stories={allStories}
              suggestedProfiles={suggestedProfiles}
              loading={loadingFeed}
              hasMore={hasMorePosts}
              loadingMore={loadingMorePosts}
              likedPostIds={likedPostIds}
              savedPostIds={savedPostIds}
              followingIds={followingIds}
              requestedIds={requestedIds}
              verifiedAuthorIds={verifiedAuthorIds}
              feedFilter={feedFilter}
              onChangeFeedFilter={setFeedFilter}
              onLoadMore={handleLoadMorePosts}
              onOpenStory={(story) => {
                setActiveStory(story);
                if (syncedCurrentUser) recordStoryView(story, syncedCurrentUser);
              }}
              onOpenCreateStory={() => setActiveRoute('stories')}
              onOpenCreatePost={() => setActiveRoute('create')}
              onToggleLike={handleToggleLike}
              onToggleSave={handleToggleSave}
              onAddComment={handleAddComment}
              onDeletePost={async (post) => {
                if (!syncedCurrentUser) return;
                try {
                  await deleteOwnPost(post.id, syncedCurrentUser);
                  setPaginatedPosts((prev) => prev.filter((p) => p.id !== post.id));
                  if (selectedExplorePostId === post.id) setSelectedExplorePostId(null);
                  showToast('Post deleted.');
                } catch (err: unknown) {
                  showToast(err instanceof Error ? err.message : 'Unable to delete post.');
                }
              }}
              onEditPost={async (post, newCaption) => {
                await updateOwnPost(post.id, newCaption, post.visibility);
                showToast('Post updated.');
              }}
              onReportPost={(post) =>
                setReportTarget({
                  type: 'post',
                  id: post.id,
                  ownerId: post.authorId,
                  label: `post by @${post.authorUsername}`,
                })
              }
              onOpenAuthor={handleOpenProfile}
              onSelectHashtag={(tag) => {
                setSearchSeedQuery(`#${tag}`);
                setActiveRoute('search');
              }}
              onFollowUser={handleFollowUser}
            />
          )}

          {(activeRoute === 'explore' || activeRoute === 'search') && (
            <ExploreSearchViews
              mode={activeRoute}
              posts={allPosts}
              profiles={allProfiles}
              blockedIds={blockedIds}
              followingIds={followingIds}
              requestedIds={requestedIds}
              likedPostIds={likedPostIds}
              recentSearches={recentSearches}
              initialQuery={searchSeedQuery}
              onAddSearchHistory={(term) => {
                setRecentSearches((prev) => [term, ...prev.filter((t) => t !== term)].slice(0, 10));
                if (syncedCurrentUser) saveSearchTerm(syncedCurrentUser.uid, term);
              }}
              onRemoveSearchHistory={(term) => {
                setRecentSearches((prev) => prev.filter((t) => t !== term));
                if (syncedCurrentUser) deleteSearchHistoryTerm(syncedCurrentUser.uid, term);
              }}
              onClearSearchHistory={() => {
                setRecentSearches([]);
                if (syncedCurrentUser) clearUserSearchHistory(syncedCurrentUser.uid);
              }}
              onOpenAuthor={handleOpenProfile}
              onOpenPost={(post) => setSelectedExplorePostId(post.id)}
              onFollowUser={handleFollowUser}
              onToggleLike={handleToggleLike}
            />
          )}

          {activeRoute === 'stories' && (
            <StoriesView
              currentUser={syncedCurrentUser}
              stories={allStories}
              onOpenStory={(story) => {
                setActiveStory(story);
                if (syncedCurrentUser) recordStoryView(story, syncedCurrentUser);
              }}
              onPublishStory={async (payload) => {
                const actor = requireVerifiedUser();
                if (!actor) return;
                await publishStory({ author: actor, ...payload });
                showToast('Story published for 24 hours.');
              }}
              onRequireAuth={() => setVisitorMode(false)}
            />
          )}

          {activeRoute === 'create' && (
            <CreatePostView
              currentUser={syncedCurrentUser}
              onPublishPost={async (payload) => {
                const actor = requireVerifiedUser();
                if (!actor) return;
                await publishPost({ author: actor, ...payload });
                showToast('Post published to MISTI.');
                setActiveRoute('home');
              }}
              onRequireAuth={() => setVisitorMode(false)}
            />
          )}

          {activeRoute === 'messages' && (
            <MessagesView
              currentUser={syncedCurrentUser}
              conversations={conversations}
              profiles={allProfiles}
              blockedIds={blockedIds}
              followingIds={followingIds}
              activeConversationId={activeConversationId}
              onSelectConversation={setActiveConversationId}
              onReportMessage={(msg) =>
                setReportTarget({
                  type: 'message',
                  id: msg.id,
                  ownerId: msg.senderId,
                  label: 'direct message',
                })
              }
              onRequireAuth={() => setVisitorMode(false)}
            />
          )}

          {activeRoute === 'notifications' && (
            <NotificationsView
              currentUser={syncedCurrentUser}
              notifications={visibleNotifications}
              followRequests={followRequests}
              onMarkRead={async (id) => {
                try {
                  await markNotificationRead(id);
                } catch (err: unknown) {
                  showToast(err instanceof Error ? err.message : 'Unable to mark notification read.');
                }
              }}
              onMarkAllRead={async () => {
                try {
                  await Promise.all(
                    visibleNotifications.filter((n) => !n.isRead).map((n) => markNotificationRead(n.id))
                  );
                } catch (err: unknown) {
                  showToast(err instanceof Error ? err.message : 'Unable to mark notifications read.');
                }
              }}
              onDeleteNotification={async (id) => {
                try {
                  await deleteNotification(id);
                } catch (err: unknown) {
                  showToast(err instanceof Error ? err.message : 'Unable to delete notification.');
                }
              }}
              onRespondFollowRequest={async (req, decision) => {
                if (!syncedCurrentUser) return;
                try {
                  await respondFollowRequest(req, decision, syncedCurrentUser);
                  showToast(decision === 'accepted' ? 'Follow request accepted.' : 'Follow request declined.');
                } catch (err: unknown) {
                  showToast(err instanceof Error ? err.message : 'Unable to update follow request.');
                }
              }}
              onOpenSettings={() => setActiveRoute('settings')}
              onRequireAuth={() => setVisitorMode(false)}
            />
          )}

          {activeRoute === 'profile' && (
            <ProfileView
              profile={profileToView}
              currentUser={syncedCurrentUser}
              allProfiles={allProfiles}
              userPosts={allPosts.filter((p) => p.authorId === profileToView?.uid)}
              savedPosts={allPosts.filter((p) => savedPostIds.has(p.id))}
              userHighlights={allStories.filter(
                (s) => s.authorId === profileToView?.uid && s.isHighlight
              )}
              isFollowing={Boolean(profileToView && followingIds.has(profileToView.uid))}
              isRequested={Boolean(profileToView && requestedIds.has(profileToView.uid))}
              isBlocked={Boolean(profileToView && blockedIds.has(profileToView.uid))}
              likedPostIds={likedPostIds}
              savedPostIds={savedPostIds}
              onFollowToggle={handleFollowUser}
              onCancelRequest={handleCancelRequest}
              onMessageUser={async (target) => {
                const actor = requireVerifiedUser();
                if (!actor) return;
                const msgCheck = canMessageTarget({
                  whoCanMessage: target.whoCanMessage,
                  isFollower: followingIds.has(target.uid),
                  isBlocked: blockedIds.has(target.uid),
                  isSelf: target.uid === actor.uid,
                });
                if (!msgCheck.allowed) {
                  showToast(msgCheck.reason || 'Messaging unavailable for this user.');
                  return;
                }
                try {
                  const conv = await startOrGetConversation(actor, target.uid, msgCheck.asRequest);
                  setActiveConversationId(conv.id);
                  setActiveRoute('messages');
                } catch (err: unknown) {
                  showToast(err instanceof Error ? err.message : 'Unable to start conversation.');
                }
              }}
              onBlockUser={async (target) => {
                const actor = requireVerifiedUser();
                if (!actor) return;
                try {
                  if (blockedIds.has(target.uid)) {
                    await unblockUser(actor.uid, target.uid);
                    showToast(`Unblocked @${target.username}`);
                  } else {
                    await blockUser(actor.uid, target.uid);
                    showToast(`Blocked @${target.username}`);
                  }
                } catch (err: unknown) {
                  showToast(err instanceof Error ? err.message : 'Unable to update block status.');
                }
              }}
              onReportUser={(target) =>
                setReportTarget({
                  type: 'account',
                  id: target.uid,
                  ownerId: target.uid,
                  label: `@${target.username}`,
                })
              }
              onUpdateProfile={async (updates) => {
                if (!syncedCurrentUser) return;
                await updateProfileDetails(syncedCurrentUser.uid, updates);
                setCurrentUser((prev) => (prev ? { ...prev, ...updates } : prev));
                showToast('Profile saved.');
              }}
              onToggleLike={handleToggleLike}
              onToggleSave={handleToggleSave}
              onAddComment={handleAddComment}
              onDeletePost={async (post) => {
                if (!syncedCurrentUser) return;
                try {
                  await deleteOwnPost(post.id, syncedCurrentUser);
                  setPaginatedPosts((prev) => prev.filter((p) => p.id !== post.id));
                  if (selectedExplorePostId === post.id) setSelectedExplorePostId(null);
                  showToast('Post deleted.');
                } catch (err: unknown) {
                  showToast(err instanceof Error ? err.message : 'Unable to delete post.');
                }
              }}
              onEditPost={async (post, newCaption) => {
                await updateOwnPost(post.id, newCaption, post.visibility);
                showToast('Post updated.');
              }}
              onReportPost={(post) =>
                setReportTarget({
                  type: 'post',
                  id: post.id,
                  ownerId: post.authorId,
                  label: `post by @${post.authorUsername}`,
                })
              }
              onOpenStory={(story) => setActiveStory(story)}
              onOpenAuthor={handleOpenProfile}
              onSelectHashtag={(tag) => {
                setSearchSeedQuery(`#${tag}`);
                setActiveRoute('search');
              }}
              onRequireAuth={() => setVisitorMode(false)}
            />
          )}

          {activeRoute === 'settings' && (
            <SettingsPrivacyView
              currentUser={syncedCurrentUser}
              privacy={privacy}
              prefs={prefs}
              blockedProfiles={allProfiles.filter((p) => blockedIds.has(p.uid))}
              moderationActions={moderationActions}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onSavePrivacy={async (next) => {
                if (!syncedCurrentUser) return;
                await savePrivacySettings(syncedCurrentUser.uid, next);
                setPrivacy({ uid: syncedCurrentUser.uid, ...next });
              }}
              onSavePrefs={async (next) => {
                if (!syncedCurrentUser) return;
                await saveUserPreferences(syncedCurrentUser.uid, next);
                setPrefs({ uid: syncedCurrentUser.uid, ...next });
              }}
              onUnblockUser={async (uid) => {
                if (!syncedCurrentUser) return;
                await unblockUser(syncedCurrentUser.uid, uid);
              }}
              onDeleteAccount={async () => {
                if (!syncedCurrentUser || !firebaseUser) return;
                const lastSignInMs = firebaseUser.metadata?.lastSignInTime
                  ? Date.parse(firebaseUser.metadata.lastSignInTime)
                  : 0;
                if (lastSignInMs && Date.now() - lastSignInMs > 4 * 60 * 1000) {
                  throw new Error('auth/requires-recent-login');
                }
                await deleteDoc(doc(db, 'profiles', syncedCurrentUser.uid, 'private', 'info')).catch(() => undefined);
                await deleteDoc(doc(db, 'profiles', syncedCurrentUser.uid)).catch(() => undefined);
                await deleteCurrentFirebaseUser(firebaseUser);
                setPendingOnboarding(null);
                setVisitorMode(false);
              }}
              onRequireAuth={() => setVisitorMode(false)}
            />
          )}

          {activeRoute === 'admin' && canAccessAdmin && (
            <AdminDashboardView
              currentUser={syncedCurrentUser}
              isAdmin={canAccessAdmin}
              onBackHome={() => setActiveRoute('home')}
            />
          )}
        </main>

        {activeRoute !== 'messages' && (
          <footer className="border-t border-[#EDE5E5] dark:border-[#362B30] px-4 sm:px-8 py-4 text-[11px] text-[#8A7D82] dark:text-[#B2A3A9] flex flex-wrap items-center justify-between gap-3">
            <span>{MISTI_COPYRIGHT_TEXT} · Connect. Share. Discover.</span>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setLegalModalTab('privacy')}
                className="hover:text-[#6E3449] dark:hover:text-[#D48DA3] underline"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setLegalModalTab('terms')}
                className="hover:text-[#6E3449] dark:hover:text-[#D48DA3] underline"
              >
                Terms & Safety
              </button>
              <button
                type="button"
                onClick={() => setLegalModalTab('copyright')}
                className="hover:text-[#6E3449] dark:hover:text-[#D48DA3] underline"
              >
                Copyright & IP
              </button>
            </div>
          </footer>
        )}
      </div>

      {/* Modals */}
      {(() => {
        const selectedExplorePost = selectedExplorePostId
          ? allPosts.find((p) => p.id === selectedExplorePostId) || null
          : null;
        if (!selectedExplorePost) return null;
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Post by @${selectedExplorePost.authorUsername}`}
            onClick={() => setSelectedExplorePostId(null)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[90vh] overflow-y-auto relative rounded-2xl bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] shadow-xl"
            >
              <div className="sticky top-0 z-30 flex items-center justify-between px-4 py-2.5 bg-white/95 dark:bg-[#211A1E]/95 backdrop-blur border-b border-[#EDE5E5] dark:border-[#362B30]">
                <span className="text-xs font-semibold text-[#8A7D82] dark:text-[#B2A3A9] truncate">
                  Post by @{selectedExplorePost.authorUsername}
                </span>
                <button
                  type="button"
                  aria-label="Close post view"
                  onClick={() => setSelectedExplorePostId(null)}
                  className="w-9 h-9 rounded-full hover:bg-[#F3E4E8] dark:hover:bg-[#35232C] flex items-center justify-center text-[#292326] dark:text-[#F7F1F3] transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <PostCard
                post={selectedExplorePost}
                currentUser={syncedCurrentUser}
                authorIsVerified={verifiedAuthorIds.has(selectedExplorePost.authorId)}
                isLiked={likedPostIds.has(selectedExplorePost.id)}
                isSaved={savedPostIds.has(selectedExplorePost.id)}
                onToggleLike={handleToggleLike}
                onToggleSave={handleToggleSave}
                onAddComment={handleAddComment}
                onDeletePost={async (post) => {
                  if (!syncedCurrentUser) return;
                  try {
                    await deleteOwnPost(post.id, syncedCurrentUser);
                    setPaginatedPosts((prev) => prev.filter((p) => p.id !== post.id));
                    setSelectedExplorePostId(null);
                    showToast('Post deleted.');
                  } catch (err: unknown) {
                    showToast(err instanceof Error ? err.message : 'Unable to delete post.');
                  }
                }}
                onEditPost={async (post, newCaption) => {
                  await updateOwnPost(post.id, newCaption, post.visibility);
                  showToast('Post updated.');
                }}
                onReportPost={(post) =>
                  setReportTarget({
                    type: 'post',
                    id: post.id,
                    ownerId: post.authorId,
                    label: `post by @${post.authorUsername}`,
                  })
                }
                onOpenAuthor={handleOpenProfile}
                onSelectHashtag={(tag) => {
                  setSelectedExplorePostId(null);
                  setSearchSeedQuery(`#${tag}`);
                  setActiveRoute('search');
                }}
              />
            </div>
          </div>
        );
      })()}

      <StoryViewerModal
        story={activeStory}
        currentUser={syncedCurrentUser}
        onClose={() => setActiveStory(null)}
        onReact={async (story, emoji) => {
          const actor = requireVerifiedUser();
          if (!actor) {
            setActiveStory(null);
            return;
          }
          try {
            await reactToStory(story, actor, emoji);
          } catch (err: unknown) {
            showToast(err instanceof Error ? err.message : 'Unable to react to story.');
          }
        }}
        onReply={async (story, text) => {
          const actor = requireVerifiedUser();
          if (!actor) {
            setActiveStory(null);
            return;
          }
          const conv = await startOrGetConversation(actor, story.authorId, false);
          const { sendMessage } = await import('./services/mistiService');
          await sendMessage({
            conversationId: conv.id,
            sender: actor,
            recipientId: story.authorId,
            text: `Replied to your story: ${text}`,
          });
          showToast(`Reply sent to @${story.authorUsername}`);
          setActiveConversationId(conv.id);
        }}
        onDelete={async (story) => {
          await deleteStory(story.id);
          setActiveStory(null);
          showToast('Story deleted.');
        }}
        onToggleHighlight={async (story) => {
          await toggleStoryHighlight(story.id, !story.isHighlight, 'Highlights');
          setActiveStory((s) => (s ? { ...s, isHighlight: !s.isHighlight } : s));
        }}
      />

      <ReportModal
        isOpen={Boolean(reportTarget)}
        targetType={reportTarget?.type || 'post'}
        targetId={reportTarget?.id || ''}
        targetLabel={reportTarget?.label || ''}
        onClose={() => setReportTarget(null)}
        onSubmit={async (reason: ReportReason, explanation: string) => {
          const actor = requireVerifiedUser();
          if (!actor || !reportTarget) {
            throw new Error('Sign in to submit a safety report.');
          }
          await submitReport({
            reporterId: actor.uid,
            targetType: reportTarget.type,
            targetId: reportTarget.id,
            targetOwnerId: reportTarget.ownerId,
            reason,
            explanation,
          });
        }}
      />

      <LegalPoliciesModal
        isOpen={Boolean(legalModalTab)}
        initialTab={legalModalTab || 'privacy'}
        onClose={() => setLegalModalTab(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MistiAppInner />
    </ErrorBoundary>
  );
}
