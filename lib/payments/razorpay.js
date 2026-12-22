/**
 * Razorpay Standard Checkout, over REST (no SDK, like lib/ai/gemini.js).
 *
 *   1. the server creates an order for a price it decides (never the client)
 *   2. the browser opens Razorpay's checkout with that order id
 *   3. the server checks the signature Razorpay hands back before anything
 *      is marked paid
 *
 * Env:
 *   RAZORPAY_KEY_ID      public key id (rzp_test_... in test mode)
 *   RAZORPAY_KEY_SECRET  secret; server only, never sent to a client
 *   PRO_PRICE_PAISE      optional, price of one month of Pro (default 14900 = ₹149)
 */

import crypto from 'crypto'

const API = 'https://api.razorpay.com/v1'
const MIN_PAISE = 100

const clean = (v) => (v || '').trim().replace(/^["']|["']$/g, '')

export const razorpayKeys = () => ({ id: clean(process.env.RAZORPAY_KEY_ID), secret: clean(process.env.RAZORPAY_KEY_SECRET) })

/** The one thing on sale: a month of Pro. */
export const proPlan = () => {
    const paise = parseInt(process.env.PRO_PRICE_PAISE || '', 10)
    return {
        id: 'pro-monthly',
        label: 'Flavour Pro, 1 month',
        amount: Number.isFinite(paise) && paise >= MIN_PAISE ? paise : 14900,
        currency: 'INR',
        days: 30,
    }
}

/**
 * @returns {Promise<{order: {id, amount, currency}} | {error: string, status: number}>}
 */
export async function createOrder({ amount, currency = 'INR', receipt, notes }) {
    const { id, secret } = razorpayKeys()
    if (!id || !secret) return { error: 'Razorpay keys are missing', status: 0 }
    if (!Number.isInteger(amount) || amount < MIN_PAISE) return { error: 'Amount must be at least 100 paise', status: 400 }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
        const response = await fetch(`${API}/orders`, {
            method: 'POST',
            headers: {
                Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ amount, currency, receipt: String(receipt || '').slice(0, 40), notes }),
            signal: controller.signal,
        })
        const data = await response.json().catch(() => null)
        if (response.ok && data?.id) return { order: { id: data.id, amount: data.amount, currency: data.currency } }
        return { error: data?.error?.description || `HTTP ${response.status}`, status: response.status }
    } catch (error) {
        return { error: error.name === 'AbortError' ? 'Timed out' : error.message, status: 0 }
    } finally {
        clearTimeout(timeout)
    }
}

/** HMAC-SHA256(order_id + "|" + payment_id, secret) must equal the signature Razorpay returned. */
export const validSignature = ({ orderId, paymentId, signature }, secret = razorpayKeys().secret) => {
    if (!secret || typeof orderId !== 'string' || typeof paymentId !== 'string' || typeof signature !== 'string') return false
    const expected = Buffer.from(crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex'))
    const given = Buffer.from(signature)
    return expected.length === given.length && crypto.timingSafeEqual(expected, given)
}

/** A plan bought before the current one ends is added on, not lost. */
export const extendedExpiry = (currentExpiry, days, now = Date.now()) => {
    const current = currentExpiry ? new Date(currentExpiry).getTime() : 0
    return new Date(Math.max(now, Number.isFinite(current) ? current : 0) + days * 86400000)
}
