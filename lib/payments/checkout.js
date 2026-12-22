"use client"

const SRC = 'https://checkout.razorpay.com/v1/checkout.js'
let loading = null

/** Loads Razorpay's checkout script once; rejects if it can't be fetched. */
export const loadCheckout = () => {
    if (typeof window === 'undefined') return Promise.reject(new Error('No window'))
    if (window.Razorpay) return Promise.resolve(window.Razorpay)
    if (!loading) {
        loading = new Promise((resolve, reject) => {
            const script = document.createElement('script')
            script.src = SRC
            script.async = true
            script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Checkout did not load')))
            script.onerror = () => reject(new Error('Checkout did not load'))
            document.body.appendChild(script)
        }).catch((error) => {
            loading = null
            throw error
        })
    }
    return loading
}

/**
 * Opens the payment window for an order from /api/payments/order.
 * Resolves { status: 'paid', response } with the three razorpay_* fields,
 * { status: 'dismissed' } when the user closes it, or
 * { status: 'failed', message } when the payment is declined.
 */
export const openCheckout = async (order) => {
    const Razorpay = await loadCheckout()
    return new Promise((resolve) => {
        let failure = null
        const checkout = new Razorpay({
            key: order.keyId,
            order_id: order.orderId,
            amount: order.amount,
            currency: order.currency,
            name: order.name,
            description: order.description,
            prefill: order.prefill,
            theme: { color: '#10B981' },
            handler: (response) => resolve({ status: 'paid', response }),
            modal: {
                // A declined card keeps the window open for another try; report
                // the failure only if the user then gives up.
                ondismiss: () => resolve(failure ? { status: 'failed', message: failure } : { status: 'dismissed' }),
            },
        })
        checkout.on('payment.failed', (event) => {
            failure = event?.error?.description || 'The payment did not go through.'
        })
        checkout.open()
    })
}
