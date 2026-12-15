// Unit tests for the pure RevenueCat Edge Function helpers.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const BUILD = process.env.TEST_BUILD;
if (!BUILD) throw new Error('TEST_BUILD env var is required (see scripts/run-unit-tests.cjs)');
const {
  GRANT,
  REVOKE,
  UUID_RE,
  pickUserId,
  sourceForStore,
  environmentAllowed,
  activePurchases,
  transferredFrom,
} = require(`${BUILD}/revenuecat.js`);

const uid = 'a0000000-0000-0000-0000-0000000000a1';

describe('revenuecat helpers', () => {
  it('classifies grant/revoke events and maps store ids', () => {
    assert.ok(GRANT.has('INITIAL_PURCHASE'));
    assert.ok(GRANT.has('NON_RENEWING_PURCHASE'));
    assert.ok(REVOKE.has('CANCELLATION'));
    assert.ok(REVOKE.has('EXPIRATION'));
    assert.equal(sourceForStore('APP_STORE'), 'app_store');
    assert.equal(sourceForStore('app_store'), 'app_store');
    assert.equal(sourceForStore('MAC_APP_STORE'), 'app_store');
    assert.equal(sourceForStore('PLAY_STORE'), 'play');
    assert.equal(sourceForStore('play_store'), 'play');
    assert.equal(sourceForStore('AMAZON'), null);
  });

  it('picks the first UUID app user id and validates UUIDs', () => {
    assert.ok(UUID_RE.test(uid));
    assert.equal(pickUserId('$RCAnonymousID:abc', uid), uid);
    assert.equal(pickUserId('not-a-uuid', null), null);
  });

  it('accepts production and sandbox environments only', () => {
    assert.equal(environmentAllowed('PRODUCTION'), true);
    assert.equal(environmentAllowed('SANDBOX'), true);
    assert.equal(environmentAllowed('STAGING'), false);
    assert.equal(environmentAllowed(undefined), false);
  });

  it('flattens active non-subscription purchases oldest first', () => {
    const purchases = activePurchases(
      {
        non_subscriptions: {
          'com.fridgeboard.kitchen': [
            {
              id: 2,
              is_sandbox: false,
              purchase_date: '2026-12-15T10:00:00Z',
              store: 'app_store',
            },
          ],
          'com.fridgeboard.collection': [
            {
              id: 'txn-bundle',
              is_sandbox: true,
              purchase_date: '2026-12-14T10:00:00Z',
              store: 'play_store',
            },
          ],
          'com.fridgeboard.refunded': [
            {
              id: 'txn-refund',
              is_sandbox: false,
              purchase_date: '2026-12-13T10:00:00Z',
              store: 'app_store',
              refunded_at: '2026-12-13T11:00:00Z',
            },
          ],
          'com.fridgeboard.other': [
            { id: 'txn-other', store: 'AMAZON', purchase_date: '2026-12-12T10:00:00Z' },
          ],
        },
      },
      0,
    );
    assert.equal(purchases.length, 2);
    assert.equal(purchases[0].productId, 'com.fridgeboard.collection');
    assert.equal(purchases[0].source, 'play');
    assert.equal(purchases[0].environment, 'SANDBOX');
    assert.equal(purchases[0].txn, 'txn-bundle');
    assert.equal(purchases[1].productId, 'com.fridgeboard.kitchen');
    assert.equal(purchases[1].source, 'app_store');
    assert.equal(purchases[1].environment, 'PRODUCTION');
    assert.equal(purchases[1].txn, '2');
    assert.ok(purchases[0].eventMs < purchases[1].eventMs);
  });

  it('tolerates a missing subscriber purchases map', () => {
    assert.deepEqual(activePurchases({}, 0), []);
  });

  it('detects a transferred previous identified owner', () => {
    const oldUid = 'a0000000-0000-0000-0000-0000000000b2';
    assert.equal(transferredFrom({ original_app_user_id: oldUid }, uid), oldUid);
    assert.equal(transferredFrom({ original_app_user_id: uid }, uid), null);
    assert.equal(
      transferredFrom({ original_app_user_id: '$RCAnonymousID:abc' }, uid),
      null,
    );
    assert.equal(transferredFrom({}, uid), null);
  });
});
