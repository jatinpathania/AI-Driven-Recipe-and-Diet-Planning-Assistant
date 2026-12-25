import { NextResponse } from 'next/server'
import connectDB from '@/lib/db/connectDB'
import User from '@/lib/models/User'
import { generateToken } from '@/lib/middleware/auth'
import { googleAudiences, verifyGoogleIdToken } from '@/lib/auth/googleToken'
import { usernameFromEmail } from '@/lib/auth/username'

/**
 * POST /api/auth/google  body: { idToken }
 *
 * Google sign-in for the mobile app. The app gets an ID token from Google's
 * native sign-in and trades it here for our own 14-day token, the same one
 * email/password login returns. (The web keeps using NextAuth cookies.)
 *
 * The account is matched by the verified email on the token: an existing
 * account gets Google added as a way to sign in, a new email gets a new
 * account. Same rules as the NextAuth `signIn` callback on the web.
 *
 * → 200 { success, data: { _id, username, fullName, email, profileImage, token, isNew } }
 * Errors carry a `code`: BAD_REQUEST, GOOGLE_NOT_CONFIGURED, GOOGLE_TOKEN_INVALID, SERVER_ERROR.
 */

const fail = (status, code, message) => NextResponse.json({ success: false, code, message }, { status })

export async function POST(request) {
    let body
    try {
        body = await request.json()
    } catch {
        return fail(400, 'BAD_REQUEST', 'Invalid request')
    }
    const idToken = body?.idToken
    if (!idToken || typeof idToken !== 'string') return fail(400, 'BAD_REQUEST', 'Google sign-in did not finish. Please try again.')
    if (!googleAudiences().length) return fail(503, 'GOOGLE_NOT_CONFIGURED', 'Google sign-in is not available right now.')

    try {
        const google = await verifyGoogleIdToken(idToken)
        if (!google) return fail(401, 'GOOGLE_TOKEN_INVALID', 'Google could not confirm your account. Please try again.')

        await connectDB()
        let user = await User.findOne({ email: google.email })
        let isNew = false

        if (!user) {
            try {
                user = await User.create({
                    email: google.email,
                    username: await usernameFromEmail(google.email),
                    fullName: google.name,
                    profileImage: google.picture,
                    authMethods: ['google'],
                })
                isNew = true
            } catch (error) {
                // Two sign-ins at once for a new email: the other one made the account.
                if (error?.code !== 11000) throw error
                user = await User.findOne({ email: google.email })
                if (!user) throw error
            }
        }

        if (!isNew) {
            const methods = user.authMethods || []
            let changed = false
            if (!methods.includes('google')) {
                user.authMethods = [...methods, 'google']
                changed = true
            }
            if (!user.profileImage && google.picture) {
                user.profileImage = google.picture
                changed = true
            }
            if (changed) await user.save()
        }

        return NextResponse.json({
            success: true,
            message: 'Signed in with Google',
            data: {
                _id: user._id,
                username: user.username,
                fullName: user.fullName,
                email: user.email,
                profileImage: user.profileImage,
                token: generateToken(user._id),
                isNew,
            },
        })
    } catch (error) {
        console.error('Google sign-in error:', error.message)
        return fail(500, 'SERVER_ERROR', 'Server error during Google sign-in')
    }
}
