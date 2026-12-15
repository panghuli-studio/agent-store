import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getDb } from '../db/client'
import { paymentRefunds, processedWebhooks, subscriptions } from '../db/schema'
import { migrateAppDb } from '../migrate'

const sdk = await import('@waffo/pancake-ts')
let verification: unknown
mock.module('@waffo/pancake-ts', () => ({
  ...sdk,
  verifyWebhook: (body: string, _signature: string, options: unknown) => {
    verification = options
    return JSON.parse(body)
  },
}))
const { app } = await import('../app')
let dir: string
let env: { APP_DB_PATH: string }
let previousStore: string | undefined
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'webhook-store-'))
  env = { APP_DB_PATH: join(dir, 'app.db') }
  migrateAppDb(env.APP_DB_PATH)
  previousStore = process.env.WAFFO_STORE_ID
  delete process.env.WAFFO_STORE_ID
})
afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
  if (previousStore === undefined) delete process.env.WAFFO_STORE_ID
  else process.env.WAFFO_STORE_ID = previousStore
})
function event(storeId: string, eventType = 'order.completed') {
  return {
    id: 'EVENT_1', eventId: 'EVENT_1', eventType, timestamp: '2026-12-01T00:00:00.000Z',
    mode: 'test', storeId, storeName: 'Fixture',
    data: {
      orderId: 'ORDER_1', paymentId: 'PAYMENT_1', orderStatus: 'completed',
      merchantProvidedBuyerIdentity: 'USER_1', buyerEmail: 'fixture@example.test',
      currency: 'USD', amount: '199.00', refundedAmount: '199.00', originalChargedAmount: '199.00',
    },
  }
}
async function deliver(value: ReturnType<typeof event>, expectedStore?: string) {
  return app.fetch(new Request('http://localhost/api/webhooks/waffo', {
    method: 'POST', body: JSON.stringify(value), headers: { 'x-waffo-signature': 'fixture-verified' },
  }), { ...env, WAFFO_STORE_ID: expectedStore })
}
function expectNoBillingWrites() {
  const db = getDb(env)
  expect(db.select().from(subscriptions).all()).toHaveLength(0)
  expect(db.select().from(paymentRefunds).all()).toHaveLength(0)
  expect(db.select().from(processedWebhooks).all()).toHaveLength(0)
}
test('a signed foreign-store first purchase cannot create a local entitlement', async () => {
  const response = await deliver(event('FOREIGN_STORE'), 'OWN_STORE')
  expect(response.status).toBe(403)
  expectNoBillingWrites()
})
test('a signed foreign-store first refund cannot create an order or refund ledger', async () => {
  const response = await deliver(event('FOREIGN_STORE', 'refund.succeeded'), 'OWN_STORE')
  expect(response.status).toBe(403)
  expectNoBillingWrites()
})
test('missing store configuration fails closed before any billing write', async () => {
  const response = await deliver(event('OWN_STORE'))
  expect(response.status).toBe(503)
  expectNoBillingWrites()
})
test('the configured test store is accepted after test-environment verification', async () => {
  const response = await deliver(event('OWN_STORE'), 'OWN_STORE')
  expect(response.status).toBe(200)
  expect(verification).toEqual({ environment: 'test' })
  expect(getDb(env).select().from(subscriptions).all()).toHaveLength(1)
})


for (const period of ['monthly', 'yearly']) {
  test(`a completed-tag refund cannot reclassify an existing ${period} subscription`, async () => {
    const purchase = event('OWN_STORE', 'subscription.activated')
    purchase.id = purchase.eventId = 'PURCHASE_1'
    purchase.timestamp = '2026-11-01T00:00:00.000Z'
    Object.assign(purchase.data, { orderStatus: 'active', billingPeriod: period })
    expect((await deliver(purchase, 'OWN_STORE')).status).toBe(200)
    const refund = event('OWN_STORE', 'refund.succeeded')
    refund.id = refund.eventId = 'REFUND_1'
    expect((await deliver(refund, 'OWN_STORE')).status).toBe(200)
    const row = getDb(env).select().from(subscriptions).all()[0]
    expect(row?.billingPeriod).toBe(period)
    expect(row?.status).toBe('active')
  })
}

test('a refund without buyer identity preserves the account bound at purchase', async () => {
  const purchase = event('OWN_STORE')
  purchase.id = 'PURCHASE_1'
  purchase.eventId = 'PAYMENT_1'
  purchase.timestamp = '2026-11-01T00:00:00.000Z'
  expect((await deliver(purchase, 'OWN_STORE')).status).toBe(200)
  const refund = event('OWN_STORE', 'refund.succeeded')
  refund.id = refund.eventId = 'REFUND_1'
  delete (refund.data as { merchantProvidedBuyerIdentity?: string }).merchantProvidedBuyerIdentity
  expect((await deliver(refund, 'OWN_STORE')).status).toBe(200)
  const row = getDb(env).select().from(subscriptions).all()[0]
  expect(row?.buyerIdentity).toBe('USER_1')
  expect(row?.status).toBe('canceled')
})


test('a first refund is recorded without inferring a lifetime purchase', async () => {
  const refund = event('OWN_STORE', 'refund.succeeded')
  expect((await deliver(refund, 'OWN_STORE')).status).toBe(200)
  expect(getDb(env).select().from(paymentRefunds).all()).toHaveLength(1)
  expect(getDb(env).select().from(subscriptions).all()).toHaveLength(0)
})

test('failed and successful events for the same refund ID do not suppress each other', async () => {
  const purchase = event('OWN_STORE')
  purchase.id = 'PURCHASE_1'
  purchase.eventId = 'PAYMENT_1'
  purchase.timestamp = '2026-11-01T00:00:00.000Z'
  expect((await deliver(purchase, 'OWN_STORE')).status).toBe(200)
  const refund = event('OWN_STORE', 'refund.failed')
  refund.id = refund.eventId = 'REFUND_1'
  expect((await deliver(refund, 'OWN_STORE')).status).toBe(200)
  refund.eventType = 'refund.succeeded'
  expect((await deliver(refund, 'OWN_STORE')).status).toBe(200)
  const row = getDb(env).select().from(subscriptions).all()[0]
  expect(row?.status).toBe('canceled')
  expect(getDb(env).select().from(processedWebhooks).all()).toHaveLength(3)
})
