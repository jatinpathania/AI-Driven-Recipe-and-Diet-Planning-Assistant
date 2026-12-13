import mongoose from 'mongoose'
import { NextResponse } from 'next/server'
import connectDB from '@/lib/db/connectDB'
import { verifyAuth } from '@/lib/middleware/auth'
import Recipe from '@/lib/models/Recipe'

/**
 * Shared plumbing for the signed-in-only data routes (calories, meal plans,
 * cooking sessions).
 *
 * Those routes used to take the owner from a `userId` / `guestId` the client
 * sent, with no token check, so anyone could read or edit anyone's data. The
 * owner now always comes from the verified token, and every lookup is scoped
 * to it: another user's record answers 404, the same as one that doesn't exist.
 */

export const ok = (data, status = 200, message) =>
    NextResponse.json({ success: true, ...(message ? { message } : {}), data }, { status })

export const fail = (message, status) => NextResponse.json({ success: false, message }, { status })

export const notAuthorized = () => fail('Not authorized', 401)

/** Connects to the database and returns the signed-in user, or null. */
export async function getUser(request) {
    await connectDB()
    return verifyAuth(request)
}

export const isId = (id) => typeof id === 'string' && mongoose.isValidObjectId(id)

/** Bad input (schema validation, malformed ids) → 400; anything else → 500, without internals. */
export function serverError(error, label) {
    if (error?.name === 'ValidationError' || error?.name === 'CastError') {
        return fail('Invalid data', 400)
    }
    console.error(`${label} error:`, error)
    return fail('Something went wrong', 500)
}

/**
 * True when every recipe id belongs to the user (empty or missing ids pass).
 * Meal plans and cooking sessions populate the recipe they point at, so an id
 * from someone else's recipe would hand its full contents back. Accepts plain
 * ids or populated recipes ({ _id }), since a client may send back what it got.
 */
export async function ownsRecipes(userId, ids) {
    const unique = [...new Set(ids.map((r) => r?._id ?? r).filter(Boolean).map(String))]
    if (!unique.length) return true
    if (!unique.every(isId)) return false
    const count = await Recipe.countDocuments({ _id: { $in: unique }, userId })
    return count === unique.length
}
