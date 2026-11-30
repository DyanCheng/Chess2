const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { SepayService } = require('../dist/sepay/sepay.service');

function withSepayEnv(t) {
  const keys = [
    'SEPAY_WEBHOOK_SECRET', 'SEPAY_BANK_CODE',
    'SEPAY_ACCOUNT_NUMBER', 'SEPAY_ACCOUNT_NAME',
  ];
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  process.env.SEPAY_WEBHOOK_SECRET = 'test_webhook_secret';
  process.env.SEPAY_BANK_CODE = 'MBBank';
  process.env.SEPAY_ACCOUNT_NUMBER = '0123456789';
  process.env.SEPAY_ACCOUNT_NAME = 'ARCANE CHESS';
  t.after(() => {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
}

test('SePay order price and gems come only from the backend package catalog', async t => {
  withSepayEnv(t);
  let inserted;
  const row = {
    order_code: 'ARC0123456789AB',
    package_id: 'gem_pkg_50k',
    amount_vnd: 50000,
    gems: 410,
    status: 'PENDING',
    expires_at: '2026-11-30T01:00:00.000Z',
    completed_at: null,
  };
  const supabase = {
    adminClient: () => ({
      from: () => ({
        insert: input => {
          inserted = input;
          return {
            select: () => ({ single: async () => ({ data: row, error: null }) }),
          };
        },
      }),
    }),
  };

  const service = new SepayService(supabase);
  const result = await service.createOrder('11111111-1111-4111-8111-111111111111', 'gem_pkg_50k');
  assert.equal(inserted.amount_vnd, 50000);
  assert.equal(inserted.gems, 410);
  assert.equal(result.amountVnd, 50000);
  assert.equal(result.gems, 410);
  assert.equal('apiKey' in result, false);
  assert.match(result.qrUrl, /^https:\/\/vietqr\.app\/img\?/);
  assert.match(result.qrUrl, /des=ARC0123456789AB/);
});

test('SePay can create a VietQR order without an account display name', async t => {
  withSepayEnv(t);
  delete process.env.SEPAY_ACCOUNT_NAME;
  const row = {
    order_code: 'ARC0123456789AB', package_id: 'gem_pkg_10k', amount_vnd: 10000,
    gems: 50, status: 'PENDING', expires_at: '2026-11-30T01:00:00.000Z', completed_at: null,
  };
  const supabase = {
    adminClient: () => ({
      from: () => ({
        insert: () => ({ select: () => ({ single: async () => ({ data: row, error: null }) }) }),
      }),
    }),
  };
  const service = new SepayService(supabase);
  assert.deepEqual(service.configurationStatus(), {
    ready: true, bankConfigured: true, webhookSecretConfigured: true,
  });
  const result = await service.createOrder('11111111-1111-4111-8111-111111111111', 'gem_pkg_10k');
  assert.equal(result.bank.accountName, undefined);
});

test('SePay webhook verifies HMAC and completes one server-priced order', async t => {
  withSepayEnv(t);
  const rpcCalls = [];
  const supabase = {
    adminClient: () => ({
      from: () => ({
        select() { return this; },
        eq() { return this; },
        maybeSingle: async () => ({ data: { amount_vnd: 50000, status: 'PENDING' }, error: null }),
      }),
      rpc: async (name, input) => {
        rpcCalls.push({ name, input });
        return { data: [{ credited: true }], error: null };
      },
    }),
  };
  const service = new SepayService(supabase);
  const payload = {
    id: 92704,
    gateway: 'MBBank',
    transactionDate: '2026-11-30 07:30:00',
    accountNumber: '0123456789',
    code: 'ARC0123456789AB',
    content: 'Thanh toan (ARC0123456789AB).',
    transferType: 'in',
    transferAmount: 50000,
    referenceCode: 'FT24012345678',
  };
  const rawBody = Buffer.from(JSON.stringify(payload));
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = `sha256=${createHmac('sha256', process.env.SEPAY_WEBHOOK_SECRET)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest('hex')}`;

  const result = await service.handleWebhook(payload, rawBody, signature, timestamp);
  assert.deepEqual(result, { success: true, orderCode: payload.code, credited: true });
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].name, 'complete_sepay_order');
  assert.equal(rpcCalls[0].input.p_amount_vnd, 50000);
  assert.equal(rpcCalls[0].input.p_transaction_id, 92704);
});

test('SePay dashboard test payload is accepted without writing to Supabase', async t => {
  withSepayEnv(t);
  let databaseTouched = false;
  const supabase = {
    adminClient: () => {
      databaseTouched = true;
      throw new Error('dashboard test must not access the database');
    },
  };
  const service = new SepayService(supabase);
  const payload = {
    id: 0,
    gateway: 'MBBank',
    transactionDate: '2026-11-30 13:40:00',
    accountNumber: '0123456789',
    code: null,
    content: 'SePay webhook test',
    transferType: 'in',
    transferAmount: 10000,
    referenceCode: 'TEST',
  };
  const rawBody = Buffer.from(JSON.stringify(payload));
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = `sha256=${createHmac('sha256', process.env.SEPAY_WEBHOOK_SECRET)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest('hex')}`;

  assert.deepEqual(await service.handleWebhook(payload, rawBody, signature, timestamp), {
    success: true,
    test: true,
  });
  assert.equal(databaseTouched, false);
});

test('SePay webhook rejects a forged signature before touching Supabase', async t => {
  withSepayEnv(t);
  let touched = false;
  const service = new SepayService({ adminClient: () => { touched = true; return {}; } });
  const payload = {
    id: 1,
    gateway: 'MBBank',
    transactionDate: '2026-11-30 07:30:00',
    accountNumber: '0123456789',
    code: 'ARC0123456789AB',
    content: 'ARC0123456789AB',
    transferType: 'in',
    transferAmount: 50000,
  };
  const rawBody = Buffer.from(JSON.stringify(payload));
  const timestamp = String(Math.floor(Date.now() / 1000));

  await assert.rejects(
    () => service.handleWebhook(payload, rawBody, 'sha256=forged', timestamp),
    error => error.getStatus() === 401,
  );
  assert.equal(touched, false);
});
