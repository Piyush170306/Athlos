const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

test('Futsal Fixtures: Exactly 3 Boys and 3 Girls fixtures for 2026-27 matching official spreadsheet', () => {
  const db = JSON.parse(fs.readFileSync('data/athlos_wob.json', 'utf8'));
  const futsal2026 = db.matches.filter(m => m.seasonId === 'season-2026-27' && m.sportId === 'sport-futsal');

  assert.strictEqual(futsal2026.length, 6, 'Must have exactly 6 Futsal matches in 2026-27');

  const boys = futsal2026.filter(m => m.categoryId === 'cat-boys');
  const girls = futsal2026.filter(m => m.categoryId === 'cat-girls');

  assert.strictEqual(boys.length, 3, 'Must have exactly 3 Boys Futsal matches');
  assert.strictEqual(girls.length, 3, 'Must have exactly 3 Girls Futsal matches');

  // Verify unique match IDs (no duplicate records)
  const futsalIds = new Set(futsal2026.map(m => m.id));
  assert.strictEqual(futsalIds.size, 6, 'All 6 futsal match IDs must be completely unique');

  // Verify all dates are in December 2026
  futsal2026.forEach(m => {
    assert.ok(m.scheduledDate.startsWith('2026-12-'), `Date ${m.scheduledDate} must be in December 2026`);
    assert.ok(
      ['2026-12-02', '2026-12-03', '2026-12-04'].includes(m.scheduledDate),
      `Date ${m.scheduledDate} must be Dec 2, 3, or 4`
    );
  });
});

test('Tournament Schedule: All 82 official 2026-27 fixtures scheduled in December 2026 with 1-to-1 sheet mapping', () => {
  const db = JSON.parse(fs.readFileSync('data/athlos_wob.json', 'utf8'));
  const matches2026 = db.matches.filter(m => m.seasonId === 'season-2026-27');

  assert.strictEqual(matches2026.length, 82, 'Must have exactly 82 official fixtures (72 dual matches + 10 Athletics events)');

  // Check no April dates (2026-04-12) or other mistaken dates; all must be in December 2026
  matches2026.forEach(m => {
    assert.ok(
      m.scheduledDate.startsWith('2026-12-'),
      `Match ${m.id} (${m.sportId}) has invalid date ${m.scheduledDate}, expected December 2026`
    );
  });

  // Verify unique IDs for all 82 fixtures
  const ids = new Set(matches2026.map(m => m.id));
  assert.strictEqual(ids.size, 82, 'All 82 match IDs must be strictly unique');

  // Verify Box Cricket dates (Row 66-68 -> 2026-12-13 Afternoon)
  const boxMatches = matches2026.filter(m => m.sportId === 'sport-box-cricket');
  assert.strictEqual(boxMatches.length, 3, 'Must have 3 Box Cricket matches');
  boxMatches.forEach(m => {
    assert.strictEqual(m.scheduledDate, '2026-12-13');
    assert.strictEqual(m.timeSlot, 'Afternoon');
  });

  // Verify Badminton Girls dates (Row 30 -> 2026-12-08, Row 31-32 -> 2026-12-14 Morning)
  const badmGirls = matches2026.filter(m => m.sportId === 'sport-badminton' && m.categoryId === 'cat-girls');
  assert.strictEqual(badmGirls.length, 3, 'Must have 3 Badminton Girls matches');
  assert.strictEqual(badmGirls.find(m => m.id.endsWith('-30'))?.scheduledDate, '2026-12-08');
  assert.strictEqual(badmGirls.find(m => m.id.endsWith('-31'))?.scheduledDate, '2026-12-14');
  assert.strictEqual(badmGirls.find(m => m.id.endsWith('-32'))?.scheduledDate, '2026-12-14');

  // Verify Football Boys dates (Row 69 -> 2026-12-11, Row 70 -> 2026-12-15, Row 71 -> 2026-12-22 Evening)
  const footBoys = matches2026.filter(m => m.sportId === 'sport-football' && m.categoryId === 'cat-boys');
  assert.strictEqual(footBoys.length, 3, 'Must have 3 Football Boys matches');
  assert.strictEqual(footBoys.find(m => m.id.endsWith('-69'))?.scheduledDate, '2026-12-11');
  assert.strictEqual(footBoys.find(m => m.id.endsWith('-70'))?.scheduledDate, '2026-12-15');
  assert.strictEqual(footBoys.find(m => m.id.endsWith('-71'))?.scheduledDate, '2026-12-22');

  // Verify Athletics events (Rows 77-86: 10 events on 2026-12-23 Evening)
  const athMatches = matches2026.filter(m => m.sportId === 'sport-athletics');
  assert.strictEqual(athMatches.length, 10, 'Must have 10 Athletics events');
  athMatches.forEach(m => {
    assert.strictEqual(m.scheduledDate, '2026-12-23');
    assert.strictEqual(m.timeSlot, 'Evening');
  });
});

test('Admin Security: Password is securely hashed, Athlos@2026 authenticates, plain text fallbacks removed', async () => {
  const db = JSON.parse(fs.readFileSync('data/athlos_wob.json', 'utf8'));
  const admin = db.admin_users.find(u => u.email === 'admin@athlos.edu');

  assert.ok(admin, 'Admin user must exist');
  assert.ok(admin.passwordHash.startsWith('$2a$') || admin.passwordHash.startsWith('$2b$'), 'Must be bcrypt hash');
  assert.strictEqual(typeof admin.mustChangePassword, 'boolean', 'mustChangePassword must be boolean');

  // Must verify with requested new credential Athlos@2026
  const valid = await bcrypt.compare('Athlos@2026', admin.passwordHash);
  assert.strictEqual(valid, true, 'Athlos@2026 must successfully verify against passwordHash');

  // Old dummy passwords must NOT verify
  const invalidOld1 = await bcrypt.compare('AdminPassword2026!', admin.passwordHash);
  assert.strictEqual(invalidOld1, false);

  const invalidOld2 = await bcrypt.compare('admin123', admin.passwordHash);
  assert.strictEqual(invalidOld2, false);

  // Check that admin login page does not contain hardcoded/visible password or auto-fill box
  const loginSrc = fs.readFileSync('app/admin/login/page.tsx', 'utf8');
  assert.ok(!loginSrc.includes('AdminPassword2026!'), 'Login page must not contain old hardcoded password');
  assert.ok(!loginSrc.includes('Athlos@2026'), 'Login page must never expose new password');
  assert.ok(!loginSrc.includes('Auto-Fill'), 'Login page must not contain Auto-Fill button');
  assert.ok(loginSrc.includes('Eye') && loginSrc.includes('EyeOff'), 'Login page must provide show/hide password control');
});

test('Meet The Team: Subtitle line exists in components/team/MeetTheTeamClient.tsx and is ready for replacement', () => {
  const teamSrc = fs.readFileSync('components/team/MeetTheTeamClient.tsx', 'utf8');
  assert.ok(
    teamSrc.includes('Ten dedicated student members orchestrating 15 championship disciplines.'),
    'Must contain exact line for user replacement'
  );
});
