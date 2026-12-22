import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { createOrder, extendedExpiry, proPlan, validSignature } from '../lib/payments/razorpay.js'

const secret = 'test_secret'
const sign = (orderId, paymentId) => crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex')

test('a correct signature passes, anything else fails', () => {
    const good = { orderId: 'order_1', paymentId: 'pay_1', signature: sign('order_1', 'pay_1') }
    assert.equal(validSignature(good, secret), true)
    assert.equal(validSignature({ ...good, paymentId: 'pay_2' }, secret), false)
    assert.equal(validSignature({ ...good, signature: good.signature.replace(/.$/, '0') === good.signature ? 'x' : good.signature.replace(/.$/, '0') }, secret), false)
    assert.equal(validSignature({ ...good, signature: '' }, secret), false)
    assert.equal(validSignature({ ...good, signature: undefined }, secret), false)
    assert.equal(validSignature(good, ''), false)
})

test('orders under 100 paise or without keys never reach Razorpay', async () => {
    const saved = { id: process.env.RAZORPAY_KEY_ID, secret: process.env.RAZORPAY_KEY_SECRET }
    delete process.env.RAZORPAY_KEY_ID
    delete process.env.RAZORPAY_KEY_SECRET
    assert.equal((await createOrder({ amount: 14900 })).status, 0)
    process.env.RAZORPAY_KEY_ID = 'rzp_test_x'
    process.env.RAZORPAY_KEY_SECRET = 'y'
    assert.equal((await createOrder({ amount: 99 })).status, 400)
    assert.equal((await createOrder({ amount: 150.5 })).status, 400)
    if (saved.id) process.env.RAZORPAY_KEY_ID = saved.id
    else delete process.env.RAZORPAY_KEY_ID
    if (saved.secret) process.env.RAZORPAY_KEY_SECRET = saved.secret
    else delete process.env.RAZORPAY_KEY_SECRET
})

test('buying again adds a month to the time left', () => {
    const now = Date.UTC(2026, 0, 1)
    assert.equal(extendedExpiry(null, 30, now).getTime(), now + 30 * 86400000)
    assert.equal(extendedExpiry(new Date(now - 5 * 86400000), 30, now).getTime(), now + 30 * 86400000)
    assert.equal(extendedExpiry(new Date(now + 10 * 86400000), 30, now).getTime(), now + 40 * 86400000)
})

test('the price is at least the Razorpay minimum', () => {
    assert.ok(proPlan().amount >= 100)
    assert.equal(proPlan().currency, 'INR')
})
