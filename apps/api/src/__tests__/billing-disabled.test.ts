import { expect, test } from 'bun:test'
import { app } from '../app'
import { getWaffoClient } from '../waffo'

test('merchant readiness cannot be enabled through production-looking environment values', async () => {
  const env = {
    WAFFO_MERCHANT_ID: 'MER_fixture', WAFFO_PRIVATE_KEY: 'fixture',
    WAFFO_PRODUCT_ID_PRO_MONTHLY: 'PROD_fixture', WAFFO_TEST: 'false',
    BILLING_ENABLED: 'true', NODE_ENV: 'production',
  }
  expect(() => getWaffoClient(env)).toThrow('disabled pending merchant approval')
  const response = await app.fetch(new Request('http://localhost/api/billing/checkout', {
    method: 'POST', body: JSON.stringify({ period: 'monthly' }),
    headers: { 'content-type': 'application/json' },
  }), env)
  expect(response.status).toBe(503)
  expect(await response.json()).toEqual({ error: 'Billing is unavailable pending merchant approval' })
})
