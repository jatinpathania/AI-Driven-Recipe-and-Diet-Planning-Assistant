import mongoose from 'mongoose'

/** One Razorpay order. 'paid' only after its signature was verified (app/api/payments/verify). */
const paymentSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        orderId: { type: String, required: true, unique: true },
        paymentId: { type: String, default: null },
        plan: { type: String, required: true },
        days: { type: Number, required: true },
        amount: { type: Number, required: true },
        currency: { type: String, required: true },
        status: { type: String, enum: ['created', 'paid'], default: 'created' },
        paidAt: { type: Date, default: null },
    },
    { timestamps: true }
)

export default mongoose.models.Payment || mongoose.model('Payment', paymentSchema)
