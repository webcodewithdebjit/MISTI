export type AgeGroup = 'teen_13_17' | 'adult_18_plus';

export interface RegistrationPayload {
  fullName: string;
  username: string;
  email: string;
  password: string;
  dob: string; // YYYY-MM-DD
  termsAccepted: boolean;
}

export interface RegistrationValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  age?: number;
  ageGroup?: AgeGroup;
  isAdultVerified?: boolean;
  normalizedUsername?: string;
}

const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'superadmin',
  'moderator',
  'mod',
  'misti',
  'support',
  'help',
  'system',
  'root',
  'staff',
  'security',
  'official',
]);

export function calculateAge(dobIso: string, referenceDate: Date = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dobIso)) return null;
  const [yearStr, monthStr, dayStr] = dobIso.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const dobDate = new Date(Date.UTC(year, month - 1, day));
  if (
    dobDate.getUTCFullYear() !== year ||
    dobDate.getUTCMonth() !== month - 1 ||
    dobDate.getUTCDate() !== day
  ) {
    return null;
  }

  const refYear = referenceDate.getUTCFullYear();
  const refMonth = referenceDate.getUTCMonth() + 1;
  const refDay = referenceDate.getUTCDate();

  if (year > refYear || (year === refYear && month > refMonth) || (year === refYear && month === refMonth && day > refDay)) {
    return null; // future date
  }

  let age = refYear - year;
  if (refMonth < month || (refMonth === month && refDay < day)) {
    age -= 1;
  }
  if (age < 0 || age > 120) return null;
  return age;
}

export function validateRegistrationInput(
  payload: RegistrationPayload,
  referenceDate: Date = new Date()
): RegistrationValidationResult {
  const errors: Record<string, string> = {};
  const fullName = payload.fullName.trim();
  const normalizedUsername = payload.username.trim().toLowerCase();
  const email = payload.email.trim().toLowerCase();

  if (fullName.length < 2 || fullName.length > 60) {
    errors.fullName = 'Full name must be between 2 and 60 characters.';
  }

  if (!/^[a-z0-9_.]{3,30}$/.test(normalizedUsername)) {
    errors.username = 'Username must be 3–30 characters using lowercase letters, numbers, underscores, or periods.';
  } else if (RESERVED_USERNAMES.has(normalizedUsername)) {
    errors.username = 'This username is reserved and cannot be claimed.';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
    errors.email = 'Please enter a valid email address.';
  }

  if (
    payload.password.length < 8 ||
    !/[A-Z]/.test(payload.password) ||
    !/[a-z]/.test(payload.password) ||
    !/[0-9]/.test(payload.password)
  ) {
    errors.password = 'Password must be at least 8 characters and include uppercase, lowercase, and a number.';
  }

  const age = calculateAge(payload.dob, referenceDate);
  if (age === null) {
    errors.dob = 'Please enter a valid date of birth.';
  } else if (age < 13) {
    errors.dob = 'You must be at least 13 years old to join MISTI.';
  }

  if (!payload.termsAccepted) {
    errors.termsAccepted = 'You must accept the Terms of Service and Privacy Policy.';
  }

  if (Object.keys(errors).length > 0 || age === null) {
    return { valid: false, errors };
  }

  const ageGroup: AgeGroup = age >= 18 ? 'adult_18_plus' : 'teen_13_17';
  return {
    valid: true,
    errors: {},
    age,
    ageGroup,
    isAdultVerified: age >= 18,
    normalizedUsername,
  };
}

export function sanitizeText(input: string, maxLen = 2200): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, maxLen);
}

export function isSafeMediaOrLinkUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return true;
  if (trimmed.startsWith('data:image/')) {
    return /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractHashtags(caption: string): string[] {
  const matches = caption.match(/#([a-zA-Z0-9_]{2,32})/g) ?? [];
  const unique: string[] = [];
  for (const tag of matches) {
    const clean = tag.slice(1).toLowerCase();
    if (!unique.includes(clean)) {
      unique.push(clean);
    }
    if (unique.length >= 15) break;
  }
  return unique;
}

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);

export function validateMediaUpload(params: {
  mimeType: string;
  sizeBytes: number;
}): { valid: boolean; mediaType?: 'image' | 'video'; error?: string } {
  const mime = params.mimeType.toLowerCase().trim();
  if (ALLOWED_IMAGE_MIMES.has(mime)) {
    if (params.sizeBytes <= 0 || params.sizeBytes > 10 * 1024 * 1024) {
      return { valid: false, error: 'Image files must be under 10 MB.' };
    }
    return { valid: true, mediaType: 'image' };
  }
  if (ALLOWED_VIDEO_MIMES.has(mime)) {
    if (params.sizeBytes <= 0 || params.sizeBytes > 50 * 1024 * 1024) {
      return { valid: false, error: 'Video files must be under 50 MB.' };
    }
    return { valid: true, mediaType: 'video' };
  }
  return { valid: false, error: 'Unsupported media format. Allowed: JPEG, PNG, WebP, GIF, MP4, WebM.' };
}

export function canMessageTarget(params: {
  whoCanMessage: 'everyone' | 'followers' | 'nobody';
  isFollower: boolean;
  isBlocked: boolean;
  isSelf: boolean;
}): { allowed: boolean; asRequest: boolean; reason?: string } {
  if (params.isSelf) {
    return { allowed: false, asRequest: false, reason: 'You cannot message yourself.' };
  }
  if (params.isBlocked) {
    return { allowed: false, asRequest: false, reason: 'Messaging is unavailable due to a block between accounts.' };
  }
  if (params.whoCanMessage === 'nobody') {
    return { allowed: false, asRequest: false, reason: 'This user has disabled direct messages.' };
  }
  if (params.whoCanMessage === 'followers' && !params.isFollower) {
    return { allowed: true, asRequest: true };
  }
  return { allowed: true, asRequest: false };
}

export function isStoryStillActive(expiresAtMs: number, nowMs: number = Date.now()): boolean {
  return expiresAtMs > nowMs;
}

export function formatRelativeTime(createdAtMs: number, nowMs: number = Date.now()): string {
  const diffMs = Math.max(0, nowMs - createdAtMs);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d`;
  return new Date(createdAtMs).toLocaleDateString();
}

export function parseShareQueryParams(search: string): {
  autostart: boolean;
  postId: string | null;
  username: string | null;
} {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const autostart = params.get('autostart') === '1';
  const rawPost = params.get('post')?.trim() || '';
  const rawUser = params.get('user')?.trim().toLowerCase().replace(/^@/, '') || '';

  const postId = /^[a-zA-Z0-9_\-]{1,128}$/.test(rawPost) ? rawPost : null;
  const username = /^[a-z0-9_.]{3,30}$/.test(rawUser) ? rawUser : null;

  return { autostart, postId, username };
}

export function canViewProfileContent(params: {
  isOwnProfile: boolean;
  isPrivate: boolean;
  isFollowing: boolean;
}): boolean {
  return params.isOwnProfile || !params.isPrivate || params.isFollowing;
}

export function filterNotificationsByPrefs<
  T extends {
    type: 'follow' | 'follow_request' | 'like' | 'comment' | 'reply' | 'message' | 'story_reaction' | 'security';
  },
>(
  items: T[],
  prefs: {
    notifyFollows: boolean;
    notifyLikes: boolean;
    notifyComments: boolean;
    notifyMessages: boolean;
    notifyStories: boolean;
    notifySecurity: boolean;
  }
): T[] {
  return items.filter((item) => {
    switch (item.type) {
      case 'follow':
      case 'follow_request':
        return prefs.notifyFollows;
      case 'like':
        return prefs.notifyLikes;
      case 'comment':
      case 'reply':
        return prefs.notifyComments;
      case 'message':
        return prefs.notifyMessages;
      case 'story_reaction':
        return prefs.notifyStories;
      case 'security':
        return prefs.notifySecurity;
      default:
        return true;
    }
  });
}

export function formatAuthErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const lower = raw.toLowerCase();
  if (lower.includes('operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in Firebase Auth Console. Please sign in with Google or enable Email/Password in Firebase Console.';
  }
  if (lower.includes('invalid-credential') || lower.includes('wrong-password') || lower.includes('user-not-found')) {
    return 'Invalid email or password. Double-check your credentials or reset your password.';
  }
  if (lower.includes('email-already-in-use')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('weak-password')) {
    return 'Password is too weak. Use at least 8 characters with uppercase, lowercase, and a number.';
  }
  if (lower.includes('too-many-requests')) {
    return 'Too many attempts. Please wait a moment before trying again.';
  }
  if (lower.includes('popup-closed-by-user') || lower.includes('cancelled-popup-request')) {
    return 'Sign-in window was closed before completing authentication.';
  }
  if (lower.includes('requires-recent-login')) {
    return 'For your security, please sign out and sign back in before completing this sensitive action.';
  }
  if (lower.includes('network-request-failed')) {
    return 'Network error detected. Check your connection and try again.';
  }
  return raw || 'Authentication failed. Please try again.';
}

export const DESIGNATED_ADMIN_EMAIL = 'debjitdaskgp680@gmail.com';

export function isDesignatedAdminEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === DESIGNATED_ADMIN_EMAIL;
}

export function canAccessAdminDashboard(params: {
  isAuthenticated: boolean;
  emailVerified: boolean;
  isAdmin: boolean;
  accountStatus?: 'active' | 'suspended';
}): boolean {
  return Boolean(
    params.isAuthenticated &&
    params.emailVerified &&
    params.isAdmin &&
    params.accountStatus !== 'suspended'
  );
}

export function parseInitialRouteIntent(
  pathname: string,
  search: string,
  hash: string = ''
): { requestedAdminRoute: boolean } {
  const cleanPath = pathname.replace(/\/+$/, '').toLowerCase();
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const routeParam = (params.get('route') || params.get('view') || '').trim().toLowerCase();
  const cleanHash = hash.replace(/^#\/?/, '').trim().toLowerCase();

  return {
    requestedAdminRoute:
      cleanPath === '/admin' || routeParam === 'admin' || cleanHash === 'admin',
  };
}

export function mergeUniqueByIdSorted<T extends { id: string; createdAtMs: number }>(
  ...lists: T[][]
): T[] {
  const map = new Map<string, T>();
  for (const list of lists) {
    for (const item of list) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function clampSlideIndex(index: number, length: number): number {
  if (length <= 0 || !Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(Math.trunc(index), length - 1));
}
