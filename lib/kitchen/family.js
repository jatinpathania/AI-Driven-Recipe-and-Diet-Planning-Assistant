/**
 * The people a kitchen cooks for, and what each needs in a day.
 *
 *   member  { id, name, age, sex: 'female' | 'male' | null, activity: 'low' | 'moderate' | 'high' }
 *
 * Shared by the server (prompts, /api/users/preferences) and the screens.
 * Targets are population reference values for healthy people, rounded: energy
 * from the Dietary Guidelines for Americans 2020–2025 (moderately active),
 * protein from the US/Canada Dietary Reference Intakes (RDA). They are a
 * starting point, not medical advice, and the UI says so.
 */

export const MAX_FAMILY = 8
export const ACTIVITY = [
    { id: 'low', label: 'Not very active' },
    { id: 'moderate', label: 'Active' },
    { id: 'high', label: 'Very active' },
]

// [oldest age in the band, kcal female, kcal male, protein g female, protein g male]
const BANDS = [
    [3, 1200, 1200, 13, 13],
    [8, 1500, 1500, 19, 19],
    [13, 1800, 2000, 34, 34],
    [18, 2000, 2600, 46, 52],
    [30, 2100, 2700, 46, 56],
    [50, 2000, 2500, 46, 56],
    [200, 1800, 2300, 46, 56],
]
// Less or more movement shifts energy needs by roughly this share.
const ACTIVITY_FACTOR = { low: 0.88, moderate: 1, high: 1.12 }

/** The portion sizes in recipes and plans are written for this much energy a day. */
export const REFERENCE_KCAL = 2000

let seq = 0
const newId = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`

/** One valid member or null. Ages under 1 are left out: babies aren't fed from these plans. */
export const cleanMember = (raw) => {
    if (!raw || typeof raw !== 'object') return null
    const age = Math.round(Number(raw.age))
    if (!Number.isFinite(age) || age < 1 || age > 110) return null
    const name = typeof raw.name === 'string' ? raw.name.replace(/[\r\n<>{}]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24) : ''
    return {
        id: typeof raw.id === 'string' && /^[\w-]{1,24}$/.test(raw.id) ? raw.id : newId(),
        name,
        age,
        sex: raw.sex === 'female' || raw.sex === 'male' ? raw.sex : null,
        activity: ACTIVITY.some((a) => a.id === raw.activity) ? raw.activity : 'moderate',
    }
}

export const cleanFamily = (raw) => (Array.isArray(raw) ? raw : []).map(cleanMember).filter(Boolean).slice(0, MAX_FAMILY)

export const isChild = (member) => member.age < 13

/** { kcal, protein } a day, rounded to 50 kcal and 1 g. */
export const dailyTargets = (member) => {
    const band = BANDS.find((b) => member.age <= b[0]) || BANDS[BANDS.length - 1]
    const [, kcalF, kcalM, proteinF, proteinM] = band
    const kcal = member.sex === 'female' ? kcalF : member.sex === 'male' ? kcalM : (kcalF + kcalM) / 2
    const protein = member.sex === 'female' ? proteinF : member.sex === 'male' ? proteinM : (proteinF + proteinM) / 2
    return {
        kcal: Math.round((kcal * (ACTIVITY_FACTOR[member.activity] || 1)) / 50) * 50,
        protein: Math.round(protein),
    }
}

/** How big this person's plate is next to the standard portion (0.6 = a bit over half). */
export const portionFactor = (member) => Math.round((dailyTargets(member).kcal / REFERENCE_KCAL) * 20) / 20

/** Whole servings to cook so everyone gets their plate; at least 1. */
export const servingsFor = (family) => {
    const list = cleanFamily(family)
    if (!list.length) return null
    return Math.max(1, Math.round(list.reduce((sum, m) => sum + portionFactor(m), 0)))
}

export const memberLabel = (member, i = 0) => member.name || (isChild(member) ? `Child ${i + 1}` : `Adult ${i + 1}`)

/** "2 adults and 2 children (aged 6 and 9)" */
export const familySummary = (family) => {
    const list = cleanFamily(family)
    if (!list.length) return ''
    const kids = list.filter(isChild)
    const adults = list.length - kids.length
    const ages = kids.map((k) => k.age).sort((a, b) => a - b)
    const agesText = ages.length > 1 ? `${ages.slice(0, -1).join(', ')} and ${ages.at(-1)}` : String(ages[0])
    return [
        adults ? `${adults} adult${adults === 1 ? '' : 's'}` : '',
        kids.length ? `${kids.length} child${kids.length === 1 ? '' : 'ren'} (aged ${agesText})` : '',
    ].filter(Boolean).join(' and ')
}

/** Everyone's targets added up: what the household needs in a day. */
export const familyTotals = (family) =>
    cleanFamily(family).reduce(
        (sum, m) => {
            const t = dailyTargets(m)
            return { kcal: sum.kcal + t.kcal, protein: sum.protein + t.protein }
        },
        { kcal: 0, protein: 0 }
    )

/**
 * What one member gets from a day's planned meals. Plans are written for one
 * standard portion; each person eats that scaled to their own plate.
 * @param {{calories?: number|null, protein?: number|null}[]} meals
 */
export const memberDay = (member, meals) => {
    const target = dailyTargets(member)
    const factor = portionFactor(member)
    const list = Array.isArray(meals) ? meals : []
    const sum = (field) => list.reduce((s, m) => s + (Number(m?.[field]) > 0 ? Number(m[field]) : 0), 0)
    const knownProtein = list.some((m) => Number(m?.protein) > 0)
    return {
        target,
        factor,
        kcal: Math.round(sum('calories') * factor),
        protein: knownProtein ? Math.round(sum('protein') * factor) : null,
    }
}
