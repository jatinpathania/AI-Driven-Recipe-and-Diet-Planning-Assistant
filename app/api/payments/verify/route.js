import Payment from '@/lib/models/Payment'
import { fail, getUser, notAuthorized, ok, serverError } from '@/lib/server/apiRoute'
import { extendedExpiry, validSignature } from '@/lib/payments/razorpay'
import { isPro } from '@/lib/server/aiLimit'

/**
 * POST /api/payments/verify
 * body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }  (what Checkout returns)
 *
 * → { success, data: { plan: 'pro', planExpiresAt } }
 *
 * The account becomes Pro only when the signature matches and the order is
 * one this user created. Sending the same payment twice gives the same answer
 * and never adds a second month.
 */
export async function POST(request) {
    try {
        const user = await getUser(request)
        if (!user) return notAuthorized()

        let body
        try {
            body = await request.json()
        } catch {
            return fail('Invalid JSON body', 400)
        }
        const orderId = body?.razorpay_order_id
        const paymentId = body?.razorpay_payment_id
        const signature = body?.razorpay_signature
        if (![orderId, paymentId, signature].every((v) => typeof v === 'string' && v && v.length < 200)) {
            return fail('Payment details are missing', 400)
        }

        const payment = await Payment.findOne({ orderId, userId: user._id })
        if (!payment) return fail('Order not found', 404)

        if (!validSignature({ orderId, paymentId, signature })) return fail('Payment could not be verified', 400)

        // Only the request that flips created → paid extends the plan.
        const claimed = await Payment.findOneAndUpdate(
            { _id: payment._id, status: 'created' },
            { $set: { status: 'paid', paymentId, paidAt: new Date() } },
            { new: true }
        )
        if (claimed) {
            user.planExpiresAt = extendedExpiry(isPro(user) ? user.planExpiresAt : null, claimed.days)
            user.plan = 'pro'
            await user.save()
        }

        return ok({ plan: 'pro', planExpiresAt: user.planExpiresAt }, 200, 'Payment verified')
    } catch (error) {
        return serverError(error, 'Verify payment')
    }
}
