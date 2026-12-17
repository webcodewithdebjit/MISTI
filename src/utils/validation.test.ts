import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAge,
  validateRegistrationInput,
  sanitizeText,
  isSafeMediaOrLinkUrl,
  extractHashtags,
  validateMediaUpload,
  canMessageTarget,
  isStoryStillActive,
  formatRelativeTime,
  parseShareQueryParams,
  canViewProfileContent,
  filterNotificationsByPrefs,
  formatAuthErrorMessage,
  isDesignatedAdminEmail,
  canAccessAdminDashboard,
  parseInitialRouteIntent,
  mergeUniqueByIdSorted,
  clampSlideIndex,
} from './validation';

const REF_DATE = new Date('2026-12-17T00:00:00Z');

test('calculateAge handles exact birthday boundaries and rejects future/invalid dates', () => {
  assert.equal(calculateAge('2008-12-17', REF_DATE), 18);
  assert.equal(calculateAge('2008-12-18', REF_DATE), 17);
  assert.equal(calculateAge('2013-12-17', REF_DATE), 13);
  assert.equal(calculateAge('2013-12-18', REF_DATE), 12);
  assert.equal(calculateAge('2027-01-01', REF_DATE), null);
  assert.equal(calculateAge('2025-02-30', REF_DATE), null);
});

test('validateRegistrationInput enforces minimum age 13, adult flag at 18, and reserved usernames', () => {
  const underage = validateRegistrationInput(
    {
      fullName: 'Young Creator',
      username: 'young_creator',
      email: 'young@example.com',
      password: 'Password1',
      dob: '2015-05-01',
      termsAccepted: true,
    },
    REF_DATE
  );
  assert.equal(underage.valid, false);
  assert.ok(underage.errors.dob);

  const reserved = validateRegistrationInput(
    {
      fullName: 'Sneaky User',
      username: 'Admin',
      email: 'sneaky@example.com',
      password: 'Password1',
      dob: '1999-01-01',
      termsAccepted: true,
    },
    REF_DATE
  );
  assert.equal(reserved.valid, false);
  assert.ok(reserved.errors.username);

  const teen = validateRegistrationInput(
    {
      fullName: 'Maya Lin',
      username: 'maya.lin',
      email: 'maya@example.com',
      password: 'Password1',
      dob: '2010-03-15',
      termsAccepted: true,
    },
    REF_DATE
  );
  assert.equal(teen.valid, true);
  assert.equal(teen.ageGroup, 'teen_13_17');
  assert.equal(teen.isAdultVerified, false);

  const adult = validateRegistrationInput(
    {
      fullName: 'Arjun Rao',
      username: 'arjun_rao',
      email: 'arjun@example.com',
      password: 'Password1',
      dob: '1996-08-22',
      termsAccepted: true,
    },
    REF_DATE
  );
  assert.equal(adult.valid, true);
  assert.equal(adult.ageGroup, 'adult_18_plus');
  assert.equal(adult.isAdultVerified, true);
});

test('sanitizeText strips HTML tags and control characters', () => {
  assert.equal(sanitizeText('<script>alert(1)</script>Hello <b>MISTI</b>'), 'alert(1)Hello MISTI');
});

test('isSafeMediaOrLinkUrl blocks javascript: and allows safe asset/https URLs', () => {
  assert.equal(isSafeMediaOrLinkUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaOrLinkUrl('https://misti.social/editorial'), true);
  assert.equal(isSafeMediaOrLinkUrl('/src/assets/images/test.jpg'), true);
});

test('extractHashtags deduplicates and bounds to 15', () => {
  const tags = extractHashtags('Morning light #Ceramics #ceramics #Atelier #WarmMinimalism');
  assert.deepEqual(tags, ['ceramics', 'atelier', 'warmminimalism']);
});

test('validateMediaUpload enforces MIME types and size limits', () => {
  assert.equal(validateMediaUpload({ mimeType: 'image/jpeg', sizeBytes: 1024 * 1024 }).mediaType, 'image');
  assert.equal(validateMediaUpload({ mimeType: 'video/mp4', sizeBytes: 12 * 1024 * 1024 }).mediaType, 'video');
  assert.equal(validateMediaUpload({ mimeType: 'application/x-msdownload', sizeBytes: 500 }).valid, false);
  assert.equal(validateMediaUpload({ mimeType: 'image/png', sizeBytes: 20 * 1024 * 1024 }).valid, false);
});

test('canMessageTarget enforces blocks and privacy rules', () => {
  assert.equal(canMessageTarget({ whoCanMessage: 'everyone', isFollower: false, isBlocked: true, isSelf: false }).allowed, false);
  assert.equal(canMessageTarget({ whoCanMessage: 'nobody', isFollower: true, isBlocked: false, isSelf: false }).allowed, false);
  const req = canMessageTarget({ whoCanMessage: 'followers', isFollower: false, isBlocked: false, isSelf: false });
  assert.equal(req.allowed, true);
  assert.equal(req.asRequest, true);
});

test('isStoryStillActive checks 24h expiry window', () => {
  assert.equal(isStoryStillActive(1000, 999), true);
  assert.equal(isStoryStillActive(1000, 1000), false);
});

test('formatRelativeTime formats just now, minutes, hours, and days cleanly', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatRelativeTime(now - 10_000, now), 'just now');
  assert.equal(formatRelativeTime(now - 15 * 60_000, now), '15m');
  assert.equal(formatRelativeTime(now - 5 * 3600_000, now), '5h');
  assert.equal(formatRelativeTime(now - 3 * 86400_000, now), '3d');
});

test('parseShareQueryParams safely extracts autostart, postId, and username', () => {
  assert.deepEqual(parseShareQueryParams('?autostart=1&post=post_123'), {
    autostart: true,
    postId: 'post_123',
    username: null,
  });
  assert.deepEqual(parseShareQueryParams('?user=@Maya.Studio'), {
    autostart: false,
    postId: null,
    username: 'maya.studio',
  });
  assert.deepEqual(parseShareQueryParams('?post=<script>&user=ab'), {
    autostart: false,
    postId: null,
    username: null,
  });
});

test('canViewProfileContent enforces private account boundaries', () => {
  assert.equal(canViewProfileContent({ isOwnProfile: false, isPrivate: true, isFollowing: false }), false);
  assert.equal(canViewProfileContent({ isOwnProfile: false, isPrivate: true, isFollowing: true }), true);
  assert.equal(canViewProfileContent({ isOwnProfile: true, isPrivate: true, isFollowing: false }), true);
  assert.equal(canViewProfileContent({ isOwnProfile: false, isPrivate: false, isFollowing: false }), true);
});

test('filterNotificationsByPrefs suppresses disabled notification types', () => {
  const items = [
    { id: '1', type: 'like' as const },
    { id: '2', type: 'comment' as const },
    { id: '3', type: 'follow' as const },
    { id: '4', type: 'security' as const },
  ];
  const filtered = filterNotificationsByPrefs(items, {
    notifyFollows: true,
    notifyLikes: false,
    notifyComments: true,
    notifyMessages: true,
    notifyStories: true,
    notifySecurity: true,
  });
  assert.deepEqual(
    filtered.map((n) => n.id),
    ['2', '3', '4']
  );
});

test('formatAuthErrorMessage translates Firebase error codes cleanly', () => {
  assert.match(formatAuthErrorMessage(new Error('Firebase: Error (auth/invalid-credential).')), /Invalid email or password/);
  assert.match(formatAuthErrorMessage(new Error('Firebase: Error (auth/email-already-in-use).')), /already exists/);
  assert.match(formatAuthErrorMessage(new Error('Firebase: Error (auth/requires-recent-login).')), /sign out and sign back in/);
});

test('canAccessAdminDashboard restricts access to verified active admins only', () => {
  assert.equal(isDesignatedAdminEmail('DebjitDasKGP680@gmail.com '), true);
  assert.equal(isDesignatedAdminEmail('member@example.com'), false);
  assert.equal(
    canAccessAdminDashboard({
      isAuthenticated: true,
      emailVerified: true,
      isAdmin: true,
      accountStatus: 'active',
    }),
    true
  );
  assert.equal(
    canAccessAdminDashboard({
      isAuthenticated: false,
      emailVerified: true,
      isAdmin: true,
      accountStatus: 'active',
    }),
    false
  );
  assert.equal(
    canAccessAdminDashboard({
      isAuthenticated: true,
      emailVerified: false,
      isAdmin: true,
      accountStatus: 'active',
    }),
    false
  );
  assert.equal(
    canAccessAdminDashboard({
      isAuthenticated: true,
      emailVerified: true,
      isAdmin: false,
      accountStatus: 'active',
    }),
    false
  );
  assert.equal(
    canAccessAdminDashboard({
      isAuthenticated: true,
      emailVerified: true,
      isAdmin: true,
      accountStatus: 'suspended',
    }),
    false
  );
});

test('parseInitialRouteIntent detects admin URLs, query params, and hashes', () => {
  assert.deepEqual(parseInitialRouteIntent('/admin', '', ''), { requestedAdminRoute: true });
  assert.deepEqual(parseInitialRouteIntent('/', '?route=admin', ''), { requestedAdminRoute: true });
  assert.deepEqual(parseInitialRouteIntent('/', '?view=admin&autostart=1', ''), { requestedAdminRoute: true });
  assert.deepEqual(parseInitialRouteIntent('/', '', '#admin'), { requestedAdminRoute: true });
  assert.deepEqual(parseInitialRouteIntent('/', '?autostart=1', ''), { requestedAdminRoute: false });
});

test('mergeUniqueByIdSorted deduplicates with later-list precedence and sorts newest-first', () => {
  const older = [
    { id: 'p1', createdAtMs: 100, caption: 'old' },
    { id: 'p2', createdAtMs: 300, caption: 'mid' },
  ];
  const newer = [
    { id: 'p1', createdAtMs: 100, caption: 'updated' },
    { id: 'p3', createdAtMs: 500, caption: 'newest' },
  ];
  const merged = mergeUniqueByIdSorted(older, newer);
  assert.deepEqual(
    merged.map((m) => [m.id, m.caption]),
    [
      ['p3', 'newest'],
      ['p2', 'mid'],
      ['p1', 'updated'],
    ]
  );
});

test('clampSlideIndex bounds slide indices safely', () => {
  assert.equal(clampSlideIndex(2, 0), 0);
  assert.equal(clampSlideIndex(-1, 3), 0);
  assert.equal(clampSlideIndex(5, 3), 2);
  assert.equal(clampSlideIndex(1, 3), 1);
});
