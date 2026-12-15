import { afterEach, beforeEach, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { WebhookEvent, WebhookEventData } from '@waffo/pancake-ts'
import { eq } from 'drizzle-orm'
import { migrateAppDb } from '../migrate'
import { getDb } from '../db/client'
import { paymentRefunds, subscriptions } from '../db/schema'
import { refundRecordFromEvent } from '../refunds'
import { subscriptionRecordFromEvent } from '../billing'
import { getPlanByUserId, recordWebhook } from '../subscription-queries'

let dir: string
let env: { APP_DB_PATH: string }
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'refunds-'))
  env = { APP_DB_PATH: join(dir, 'app.db') }
  migrateAppDb(env.APP_DB_PATH)
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

function event(type: string, id: string, data: Record<string, unknown> = {}): WebhookEvent<WebhookEventData> {
  return {
    id, eventId: type === 'order.completed' ? 'PAYMENT_1' : id, eventType: type, timestamp: '2026-12-01T00:00:00.000Z',
    storeId: 'STORE_1', storeName: 'Fixture', mode: 'test',
    data: {
      orderId: 'ORDER_1', paymentId: 'PAYMENT_1', orderStatus: 'completed',
      buyerEmail: 'fixture@example.test', merchantProvidedBuyerIdentity: 'USER_1',
      currency: 'USD', amount: '129.00', taxAmount: '0',
      refundedAmount: '129.00', originalChargedAmount: '129.00', ...data,
    } as WebhookEventData,
  }
}
async function apply(value: WebhookEvent<WebhookEventData>) {
  await recordWebhook(env, value.id, value.eventType, subscriptionRecordFromEvent(value), refundRecordFromEvent(value))
}
async function buy() {
  const value = event('order.completed', 'PAID')
  value.timestamp = '2026-11-01T00:00:00.000Z'
  await apply(value)
  expect(await getPlanByUserId(env, 'USER_1')).toBe('pro')
}

test('partial refunds accumulate once per payment and full lifetime refunds revoke', async () => {
  await buy()
  const first = event('refund.succeeded', 'REF_1', { refundedAmount: '100.00' })
  await apply(first)
  await apply(first)
  const replay = event('refund.succeeded', 'REDELIVERY', { refundedAmount: '129.00' })
  replay.eventId = 'REF_1'
  await apply(replay)
  expect(await getPlanByUserId(env, 'USER_1')).toBe('pro')
  expect(getDb(env).select().from(paymentRefunds).all()).toHaveLength(1)
  await apply(event('refund.failed', 'REF_FAILED'))
  expect(await getPlanByUserId(env, 'USER_1')).toBe('pro')
  await apply(event('refund.succeeded', 'REF_2', { refundedAmount: '29.00' }))
  expect(await getPlanByUserId(env, 'USER_1')).toBe('free')
  const late = event('order.completed', 'PAID_RETRY')
  late.timestamp = '2026-11-01T00:00:00.000Z'
  await apply(late)
  expect(await getPlanByUserId(env, 'USER_1')).toBe('free')
})

test('refund before the purchase delivery remains canceled after the late purchase', async () => {
  await apply(event('refund.succeeded', 'REF_1'))
  expect(getDb(env).select().from(subscriptions).all()).toHaveLength(0)
  const late = event('order.completed', 'PAID')
  late.timestamp = '2026-11-01T00:00:00.000Z'
  await apply(late)
  expect(await getPlanByUserId(env, 'USER_1')).toBe('free')
})

test('other payments, currencies and environments cannot contribute to a lifetime refund', async () => {
  await buy()
  await apply(event('refund.succeeded', 'REF_OTHER', { paymentId: 'OTHER_PAYMENT', refundedAmount: '100.00' }))
  await apply(event('refund.succeeded', 'REF_1', { refundedAmount: '29.00' }))
  expect(await getPlanByUserId(env, 'USER_1')).toBe('pro')
  await expect(apply(event('refund.succeeded', 'REF_CURRENCY', { currency: 'JPY' }))).rejects.toThrow('currencies disagree')
  const foreign = event('refund.succeeded', 'REF_FOREIGN')
  foreign.mode = 'prod'
  await expect(apply(foreign)).rejects.toThrow('environment does not match')
  expect(await getPlanByUserId(env, 'USER_1')).toBe('pro')
})

test('unknown charged amounts do not guess a full refund and subscription refunds do not cancel future billing', async () => {
  await buy()
  const unknown = event('refund.succeeded', 'REF_UNKNOWN')
  delete (unknown.data as WebhookEventData & { originalChargedAmount?: string }).originalChargedAmount
  await apply(unknown)
  expect(await getPlanByUserId(env, 'USER_1')).toBe('pro')
  await apply(event('subscription.activated', 'SUB_PAID', { orderId: 'SUB_ORDER', orderStatus: 'active' }))
  await apply(event('refund.succeeded', 'SUB_REFUND', { orderId: 'SUB_ORDER', orderStatus: 'active' }))
  const row = getDb(env).select().from(subscriptions).where(eq(subscriptions.waffoOrderId, 'SUB_ORDER')).get()
  expect(row?.status).toBe('active')
})

test('decimal refund totals are exact', async () => {
  await buy()
  await apply(event('refund.succeeded', 'REF_1', { originalChargedAmount: '0.3', refundedAmount: '0.1' }))
  expect(await getPlanByUserId(env, 'USER_1')).toBe('pro')
  await apply(event('refund.succeeded', 'REF_2', { originalChargedAmount: '0.3', refundedAmount: '0.2' }))
  expect(await getPlanByUserId(env, 'USER_1')).toBe('free')
})


test('zero-charge snapshots do not revoke a paid entitlement', async () => {
  await buy()
  await apply(event('refund.succeeded', 'ZERO_REFUND', { originalChargedAmount: '0', refundedAmount: '0' }))
  expect(await getPlanByUserId(env, 'USER_1')).toBe('pro')
})

test('a completed-tag refund cannot reclassify an existing monthly subscription as lifetime', async () => {
  await apply(event('subscription.activated', 'SUB_PAID', { orderStatus: 'active', billingPeriod: 'monthly' }))
  await apply(event('refund.succeeded', 'REF_1'))
  const row = getDb(env).select().from(subscriptions).where(eq(subscriptions.waffoOrderId, 'ORDER_1')).get()
  expect(row?.billingPeriod).toBe('monthly')
  expect(row?.status).toBe('active')
})

test('revoking a lifetime purchase preserves its existing account binding', async () => {
  await buy()
  const refund = event('refund.succeeded', 'REF_1')
  delete refund.data.merchantProvidedBuyerIdentity
  await apply(refund)
  const row = getDb(env).select().from(subscriptions).where(eq(subscriptions.waffoOrderId, 'ORDER_1')).get()
  expect(row?.buyerIdentity).toBe('USER_1')
  expect(row?.status).toBe('canceled')
})


test('legacy lifetime records without a verified payment binding remain pending reconciliation', async () => {
  await buy()
  getDb(env).update(subscriptions).set({ lifetimePaymentId: null }).where(eq(subscriptions.waffoOrderId, 'ORDER_1')).run()
  await apply(event('refund.succeeded', 'REF_1'))
  expect(getDb(env).select().from(paymentRefunds).all()).toHaveLength(1)
  expect(await getPlanByUserId(env, 'USER_1')).toBe('pro')
})
