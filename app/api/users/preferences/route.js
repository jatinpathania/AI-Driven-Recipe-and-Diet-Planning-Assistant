import { fail, getUser, notAuthorized, ok, serverError } from '@/lib/server/apiRoute'
import { sanitizePrefs } from '@/lib/ai/prefs'
import { cleanFamily, dailyTargets } from '@/lib/kitchen/family'

/**
 * GET /api/users/preferences
 * PUT /api/users/preferences  body: any of { diet, avoid, skill, units, maxCookTime, dailyCalorieGoal, family }
 *
 * Kitchen preferences stored on the account, so the diet, allergies and the
 * people the user cooks for are the same on the web and in the mobile app.
 *
 * → { success, data: { preferences, targets } }
 *   preferences  null until first saved; family is [{ id, name, age, sex, activity }]
 *   targets      [{ id, kcal, protein }] a day for each family member
 */

const shape = (user) => {
    const p = user.preferences ? (user.preferences.toObject?.() ?? user.preferences) : null
    const family = cleanFamily(p?.family)
    return {
        preferences: p ? { ...p, family } : null,
        targets: family.map((m) => ({ id: m.id, ...dailyTargets(m) })),
    }
}

export async function GET(request) {
    try {
        const user = await getUser(request)
        if (!user) return notAuthorized()
        return ok(shape(user))
    } catch (error) {
        return serverError(error, 'Get preferences')
    }
}

export async function PUT(request) {
    try {
        const user = await getUser(request)
        if (!user) return notAuthorized()

        let body
        try {
            body = await request.json()
        } catch {
            return fail('Invalid JSON body', 400)
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Preferences are required', 400)

        const clean = sanitizePrefs(body)
        const current = user.preferences ? (user.preferences.toObject?.() ?? user.preferences) : {}
        const next = { ...current }
        if (body.diet !== undefined) {
            if (!clean.diet) return fail('Unknown diet', 400)
            next.diet = clean.diet
        }
        if (body.avoid !== undefined) next.avoid = clean.avoid
        if (body.skill !== undefined) {
            if (!clean.skill) return fail('Unknown skill level', 400)
            next.skill = clean.skill
        }
        if (body.units !== undefined) {
            if (!clean.units) return fail('Units must be metric or imperial', 400)
            next.units = clean.units
        }
        if (body.maxCookTime !== undefined) {
            if (!clean.maxCookTime) return fail('Invalid cooking time', 400)
            next.maxCookTime = clean.maxCookTime
        }
        if (body.dailyCalorieGoal !== undefined) {
            if (!clean.calorieGoal) return fail('Invalid calorie goal', 400)
            next.dailyCalorieGoal = clean.calorieGoal
        }
        if (body.family !== undefined) {
            if (!Array.isArray(body.family)) return fail('Family must be a list', 400)
            next.family = cleanFamily(body.family)
        }
        next.updatedAt = new Date()

        user.preferences = next
        await user.save()
        return ok(shape(user), 200, 'Preferences saved')
    } catch (error) {
        return serverError(error, 'Save preferences')
    }
}
