/**
 * Checks a Google ID token from the mobile app's native Google sign-in.
 *
 * The token is a JWT signed by Google (RS256). It is verified here against
 * Google's published certificates, with no SDK and no call to Google per
 * sign-in (the certificates are cached for as long as Google says they last).
 *
 * A token is accepted only when it was issued by Google, has not expired, was
 * issued FOR this app (its audience is one of our OAuth client ids) and the
 * email on it is verified. The audience check is what stops a token that some
 * other app obtained for the same person from signing in here.
 */

import jwt from 'jsonwebtoken'

const CERTS_URL = 'https://www.googleapis.com/oauth2/v1/certs'
const ISSUERS = ['accounts.google.com', 'https://accounts.google.com']
const FALLBACK_TTL_MS = 60 * 60 * 1000

let cached = { certs: null, expiresAt: 0 }

async function googleCerts(forceRefresh = false) {
    if (!forceRefresh && cached.certs && Date.now() < cached.expiresAt) return cached.certs
    const res = await fetch(CERTS_URL, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) throw new Error(`Google certificates answered ${res.status}`)
    const certs = await res.json()
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') || '')?.[1])
    cached = { certs, expiresAt: Date.now() + (maxAge > 0 ? maxAge * 1000 : FALLBACK_TTL_MS) }
    return certs
}

/** OAuth client ids this server accepts tokens for: the web client, plus any listed in GOOGLE_EXTRA_CLIENT_IDS (comma-separated). */
export function googleAudiences() {
    return [process.env.GOOGLE_CLIENT_ID, ...(process.env.GOOGLE_EXTRA_CLIENT_IDS || '').split(',')]
        .map((id) => String(id || '').trim())
        .filter(Boolean)
}

/**
 * → { email, name, picture, sub } for a valid token, or null for one that is
 * forged, expired, meant for another app, or has an unverified email.
 * Throws only when Google's certificates can't be fetched.
 */
export async function verifyGoogleIdToken(idToken) {
    const audience = googleAudiences()
    if (!audience.length || typeof idToken !== 'string' || idToken.length > 4096) return null

    const kid = jwt.decode(idToken, { complete: true })?.header?.kid
    if (!kid) return null

    let certs = await googleCerts()
    // Google rotates its keys: an unknown key id may just be newer than our cache.
    if (!certs[kid]) certs = await googleCerts(true)
    const cert = certs[kid]
    if (!cert) return null

    let payload
    try {
        payload = jwt.verify(idToken, cert, { algorithms: ['RS256'], audience, issuer: ISSUERS })
    } catch {
        return null
    }

    const verified = payload.email_verified === true || payload.email_verified === 'true'
    if (!payload.email || !verified) return null
    return {
        email: String(payload.email).trim().toLowerCase(),
        name: typeof payload.name === 'string' ? payload.name.slice(0, 60) : '',
        picture: typeof payload.picture === 'string' ? payload.picture : '',
        sub: String(payload.sub || ''),
    }
}
