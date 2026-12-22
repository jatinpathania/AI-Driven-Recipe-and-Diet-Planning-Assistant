import { cleanFamily } from '@/lib/kitchen/family'

const DIETS = ['none', 'vegetarian', 'vegan', 'pescatarian', 'keto', 'high-protein']
const SKILLS = ['beginner', 'intermediate', 'confident']

const between = (value, min, max) => {
    const n = Number(value)
    return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : undefined
}

const cleanAvoid = (list) =>
    (Array.isArray(list) ? list : [])
        .filter((a) => typeof a === 'string')
        .map((a) => a.replace(/[\r\n<>{}]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30))
        .filter(Boolean)
        .slice(0, 12)

/**
 * The kitchen preferences a client may send with an AI request, or store on
 * the account. Everything here ends up inside a prompt, so each field is
 * checked against what it may be; anything else is dropped.
 */
export const sanitizePrefs = (p) => {
    if (!p || typeof p !== 'object') return {}
    const family = cleanFamily(p.family)
    return {
        diet: DIETS.includes(p.diet) ? p.diet : undefined,
        avoid: cleanAvoid(p.avoid),
        skill: SKILLS.includes(p.skill) ? p.skill : undefined,
        units: p.units === 'imperial' || p.units === 'metric' ? p.units : undefined,
        maxCookTime: between(p.maxCookTime, 5, 600),
        calorieGoal: between(p.calorieGoal ?? p.dailyCalorieGoal, 800, 6000),
        ...(family.length ? { family } : {}),
    }
}
