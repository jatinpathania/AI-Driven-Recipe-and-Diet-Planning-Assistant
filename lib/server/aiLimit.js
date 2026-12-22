import crypto from 'crypto'
import { NextResponse } from 'next/server'
import connectDB from '@/lib/db/connectDB'
import AiUsage from '@/lib/models/AiUsage'
import AiCache from '@/lib/models/AiCache'
import User from '@/lib/models/User'

/**
 * Daily AI allowance: what keeps one caller from using up the whole Gemini
 * quota, and what a paid plan raises.
 *
 *   guest     GUEST_PROMPT_LIMIT in a cookie (lib/server/guestQuota.js) and,
 *             because clearing cookies resets that, a cap per network address
 *   free      AI_FREE_DAILY requests a day (default 20)
 *   pro       AI_PRO_DAILY requests a day (default 200)
 *
 * Counted in Mongo with one atomic upsert. Fails open: if the database is
 * down, the request goes through uncounted rather than locking everyone out.
 */

const envInt = (name, fallback) => {
    const n = parseInt(process.env[name] || '', 10)
    return Number.isFinite(n) && n >= 0 ? n : fallback
}

export const aiLimits = () => ({
    free: envInt('AI_FREE_DAILY', 20),
    pro: envInt('AI_PRO_DAILY', 200),
    guest: envInt('AI_GUEST_IP_DAILY', 20),
})

const utcDay = () => new Date().toISOString().slice(0, 10)
const nextUtcMidnight = () => {
    const d = new Date()
    d.setUTCHours(24, 0, 0, 0)
    return d.toISOString()
}

const secret = () => process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET || 'flavour-dev-secret'
const hash = (value) => crypto.createHmac('sha256', secret()).update(String(value)).digest('base64url').slice(0, 24)

// Vercel sets x-forwarded-for itself, so the first entry is the caller.
const clientIp = (request) =>
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || request.headers.get('x-real-ip') || 'unknown'

export const isPro = (user) =>
    user?.plan === 'pro' && (!user.planExpiresAt || new Date(user.planExpiresAt).getTime() > Date.now())

const planOf = async (identity) => {
    const query = identity.userId ? { _id: identity.userId } : identity.email ? { email: identity.email } : null
    if (!query) return 'free'
    const user = await User.findOne(query).select('plan planExpiresAt').lean()
    return isPro(user) ? 'pro' : 'free'
}

/**
 * Count one AI request for this caller.
 * @param {Request} request
 * @param {{signedIn: boolean, userId?: string, email?: string}} identity  from requestIdentity()
 * @returns {Promise<{allowed: boolean, plan: 'guest'|'free'|'pro', usage: {limit, used, remaining, resetsAt}|null}>}
 */
export async function takeAiTurn(request, identity) {
    const plan = identity.signedIn ? 'free' : 'guest'
    try {
        await connectDB()
        const actualPlan = identity.signedIn ? await planOf(identity) : 'guest'
        const key = identity.signedIn ? `u:${identity.userId || hash(identity.email)}` : `ip:${hash(clientIp(request))}`
        const limit = aiLimits()[actualPlan]
        const row = await AiUsage.findOneAndUpdate(
            { key, day: utcDay() },
            { $inc: { count: 1 } },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        )
        return {
            allowed: row.count <= limit,
            plan: actualPlan,
            usage: { limit, used: Math.min(row.count, limit), remaining: Math.max(0, limit - row.count), resetsAt: nextUtcMidnight() },
        }
    } catch (error) {
        console.warn('AI usage count failed, letting the request through:', error.message)
        return { allowed: true, plan, usage: null }
    }
}

/** 429 for a caller past their daily allowance. */
export const dailyLimitResponse = (turn) =>
    NextResponse.json(
        {
            success: false,
            code: 'DAILY_LIMIT',
            message: turn.plan === 'guest'
                ? 'This network has used today’s free AI requests. Sign in to keep cooking with AI.'
                : `You’ve used all ${turn.usage.limit} AI requests for today. They reset at midnight UTC.${turn.plan === 'free' ? ' Flavour Pro gives you 200 a day.' : ''}`,
            usage: turn.usage,
        },
        { status: 429 }
    )

/* ── Shared answers ─────────────────────────────────────── */

const cacheKey = (parts) => hash(parts.map((p) => String(p || '').toLowerCase().replace(/\s+/g, ' ').trim()).join('|'))

/** A stored answer, or null. Never throws. */
export async function readAiCache(kind, parts) {
    try {
        await connectDB()
        const hit = await AiCache.findOne({ key: `${kind}:${cacheKey(parts)}` }).select('value').lean()
        return hit?.value ?? null
    } catch {
        return null
    }
}

export async function writeAiCache(kind, parts, value) {
    try {
        await connectDB()
        await AiCache.updateOne({ key: `${kind}:${cacheKey(parts)}` }, { $set: { value, createdAt: new Date() } }, { upsert: true })
    } catch {
        // a cache that can't be written is just a cache miss next time
    }
}
