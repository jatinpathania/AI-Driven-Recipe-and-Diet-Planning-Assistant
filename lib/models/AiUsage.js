import mongoose from 'mongoose'

/**
 * AI requests per caller per day (lib/server/aiLimit.js).
 *   key  "u:<user id>" for accounts, "ip:<hash>" for guests
 *   day  UTC date, YYYY-MM-DD
 * Rows delete themselves a few days later.
 */
const aiUsageSchema = new mongoose.Schema({
    key: { type: String, required: true },
    day: { type: String, required: true },
    count: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 3 },
})
aiUsageSchema.index({ key: 1, day: 1 }, { unique: true })

export default mongoose.models.AiUsage || mongoose.model('AiUsage', aiUsageSchema)
