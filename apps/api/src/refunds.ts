import Decimal from 'decimal.js'
import type { WebhookEvent, WebhookEventData } from '@waffo/pancake-ts'
import type { SubscriptionRecord } from './billing'

const Money = Decimal.clone({ precision: 50 })
type RefundData = WebhookEventData & { refundedAmount?: string; originalChargedAmount?: string }

export interface RefundRecord {
  refundId: string
  paymentId: string
  orderId: string
  storeId: string
  mode: 'test' | 'prod'
  currency: string
  amount: string | null
  originalAmount: string | null
  eventTimestamp: string
  lifetime: SubscriptionRecord | null
}

function amount(value: string | undefined): string | null {
  if (value === undefined) return null
  const money = new Money(value)
  if (!money.isFinite() || money.isNegative()) throw new Error('Invalid refund amount')
  return money.toFixed()
}

export function fullyRefunded(rows: Pick<RefundRecord, 'currency' | 'amount' | 'originalAmount'>[]): boolean {
  if (!rows.length || rows.some((row) => row.amount === null || row.originalAmount === null)) return false
  const first = rows[0]!
  const expected = new Money(first.originalAmount!)
  if (!expected.isPositive()) return false
  if (rows.some((row) => row.currency !== first.currency || !new Money(row.originalAmount!).eq(expected))) {
    throw new Error('Refund payment amounts or currencies disagree')
  }
  return rows.reduce((total, row) => total.plus(row.amount!), new Money(0)).gte(expected)
}

export function refundRecordFromEvent(event: WebhookEvent<WebhookEventData>): RefundRecord | null {
  if (event.eventType !== 'refund.succeeded') return null
  const data = event.data as RefundData
  if (!data.paymentId) throw new Error('Refund payment ID is missing')
  const record: RefundRecord = {
    refundId: event.eventId, paymentId: data.paymentId, orderId: data.orderId,
    storeId: event.storeId, mode: event.mode === 'test' ? 'test' : 'prod',
    currency: data.currency, amount: amount(data.refundedAmount), originalAmount: amount(data.originalChargedAmount),
    eventTimestamp: event.timestamp, lifetime: null,
  }
  if (data.orderStatus === 'completed') {
    record.lifetime = {
      waffoOrderId: data.orderId, buyerEmail: data.buyerEmail,
      buyerIdentity: data.orderMetadata?.['userId'] ?? data.merchantProvidedBuyerIdentity ?? null,
      plan: 'pro', status: 'canceled', productName: data.productName ?? null,
      storeId: record.storeId, mode: record.mode, eventTimestamp: record.eventTimestamp,
      billingPeriod: 'lifetime', currentPeriodEnd: null,
    }
  }
  return record
}
