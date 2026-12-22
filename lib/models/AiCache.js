import mongoose from 'mongoose'

/** Answers that are the same for everyone (calorie estimates), kept for 60 days. */
const aiCacheSchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 60 },
})

export default mongoose.models.AiCache || mongoose.model('AiCache', aiCacheSchema)
