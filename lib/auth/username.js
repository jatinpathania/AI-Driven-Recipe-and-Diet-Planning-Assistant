import User from '@/lib/models/User'

/** New usernames: 3–30 letters, numbers, dot, dash or underscore. */
export const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,30}$/

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * A free username for an account made by Google sign-in, from the email's
 * name part: "jane.doe+news@gmail.com" → "jane.doe", then "jane.doe1", …
 */
export async function usernameFromEmail(email) {
    let base = String(email).split('@')[0].split('+')[0].replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 24)
    if (base.length < 3) base = `${base}chef`
    for (let n = 0; n < 50; n++) {
        const candidate = n === 0 ? base : `${base}${n}`
        if (!(await usernameTaken(candidate, email))) return candidate
    }
    return `${base}${Date.now().toString(36)}`
}

/** Is `username` used (case-insensitively) by an account other than `exceptEmail`'s? */
export async function usernameTaken(username, exceptEmail) {
    const other = await User.findOne({ username: { $regex: new RegExp(`^${escapeRegex(username)}$`, 'i') } })
        .select('email')
        .lean()
    return Boolean(other && other.email !== exceptEmail)
}
