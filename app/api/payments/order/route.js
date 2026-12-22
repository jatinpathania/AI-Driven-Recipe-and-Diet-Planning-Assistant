import Payment from '@/lib/models/Payment'
import { fail, getUser, notAuthorized, ok, serverError } from '@/lib/server/apiRoute'
import { isPro } from '@/lib/server/aiLimit'
import { createOrder, proPlan, razorpayKeys } from '@/lib/payments/razorpay'

/**
 * GET  /api/payments/order   what is on sale and the caller's current plan
 *   → { success, data: { plan: 'free'|'pro', planExpiresAt, offer: { id, label, amount, currency, days }, available } }
 *
 * POST /api/payments/order   start buying a month of Pro
 *   → { success, data: { orderId, amount, currency, keyId, name, description, prefill } }
 *   Pass these to Razorpay Checkout, then send its answer to /api/payments/verify.
 *
 * Signed-in users only. The price is set here, never taken from the request.
 */

const offer = () => {
    const { id, label, amount, currency, days } = proPlan()
    return { id, label, amount, currency, days }
}

export async function GET(request) {
    try {
        const user = await getUser(request)
        if (!user) return notAuthorized()
        const keys = razorpayKeys()
        return ok({
            plan: isPro(user) ? 'pro' : 'free',
            planExpiresAt: isPro(user) ? user.planExpiresAt : null,
            offer: offer(),
            available: !!(keys.id && keys.secret),
        })
    } catch (error) {
        return serverError(error, 'Get plan')
    }
}

export async function POST(request) {
    try {
        const user = await getUser(request)
        if (!user) return notAuthorized()

        const keys = razorpayKeys()
        if (!keys.id || !keys.secret) return fail('Payments aren’t set up yet.', 503)

        const plan = proPlan()
        const result = await createOrder({
            amount: plan.amount,
            currency: plan.currency,
            receipt: `pro_${String(user._id).slice(-8)}_${Date.now().toString(36)}`,
            notes: { userId: String(user._id), plan: plan.id },
        })
        if (!result.order) {
            // Not 401: that would tell the app the user's own session ended.
            console.error('Razorpay order error:', result.status || '', result.error)
            return fail('Couldn’t start the payment. Please try again.', 502)
        }

        await Payment.create({
            userId: user._id,
            orderId: result.order.id,
            plan: plan.id,
            days: plan.days,
            amount: result.order.amount,
            currency: result.order.currency,
        })

        return ok(
            {
                orderId: result.order.id,
                amount: result.order.amount,
                currency: result.order.currency,
                keyId: keys.id,
                name: 'Flavour AI',
                description: plan.label,
                prefill: { name: user.fullName || user.username, email: user.email },
            },
            201,
            'Order created'
        )
    } catch (error) {
        return serverError(error, 'Create order')
    }
}
