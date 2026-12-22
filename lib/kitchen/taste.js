/**
 * The questions behind the diet and allergy questionnaire: the options (shared
 * with Settings) and who still has to be asked. Answers live in the kitchen
 * settings; `settings.taste` is { status: 'ask' | 'skipped' | 'done', by: userId | 'guest' },
 * where 'ask' means they started but haven't answered about allergies yet.
 */

export const DIETS = [
    { id: 'none', label: 'No restriction', emoji: '🍽️' },
    { id: 'vegetarian', label: 'Vegetarian', emoji: '🥗' },
    { id: 'vegan', label: 'Vegan', emoji: '🌱' },
    { id: 'pescatarian', label: 'Pescatarian', emoji: '🐟' },
    { id: 'keto', label: 'Keto', emoji: '🥑' },
    { id: 'high-protein', label: 'High protein', emoji: '💪' },
]

export const SKILLS = [
    { id: 'beginner', label: 'Beginner', hint: 'Extra detail in every step' },
    { id: 'intermediate', label: 'Intermediate', hint: 'Balanced instructions' },
    { id: 'confident', label: 'Confident', hint: 'Short, to the point' },
]

export const ALLERGENS = ['Peanuts', 'Tree nuts', 'Dairy', 'Eggs', 'Gluten', 'Fish', 'Shellfish', 'Soy', 'Sesame']

export const GOAL_PRESETS = [1500, 1800, 2000, 2200, 2500]

/** The AI prompt lists at most this many (lib/ai/kitchen.js). */
export const MAX_AVOID = 12

const singular = (s) => s.toLowerCase().replace(/s$/, '')

/** "allergic to mushrooms, dairy and kiwi" → ['mushrooms', 'Dairy', 'kiwi'] */
export const parseAvoid = (text) => {
    const out = new Map()
    for (const part of String(text ?? '').split(/[,;\n&/]|\band\b|\bor\b/i)) {
        const name = part
            .replace(/\b(?:i['’]?m|i am|i have|allerg(?:y|ies|ic)|intoleran(?:t|ce)|sensitiv(?:e|ity)|to|no|an?)\b|[- ]free\b/gi, ' ')
            .replace(/[.!?]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30).trim()
        if (name.length < 2) continue
        const known = ALLERGENS.find((a) => singular(a) === singular(name))
        if (!out.has(singular(name))) out.set(singular(name), known || name)
    }
    return [...out.values()]
}

/** Adds typed names to the list without repeats. */
export const addAvoid = (avoid, text) => {
    const have = new Set(avoid.map(singular))
    return [...avoid, ...parseAvoid(text).filter((a) => !have.has(singular(a)))].slice(0, MAX_AVOID)
}

/** Answers on this device belong to another account, so they aren't this person's. */
export const isOthersTaste = (settings, userId) => {
    const by = settings?.taste?.by
    return !!(userId && by && by !== 'guest' && by !== userId)
}

/**
 * 'ask' | 'skipped' | 'done'. A guest who signs up keeps their answers; a
 * different account on the same device is asked again. Anyone who had already
 * listed allergies in Settings isn't asked; a diet alone doesn't answer that.
 */
export const tasteStatus = (settings, userId) => {
    if (isOthersTaste(settings, userId)) return 'ask'
    if (settings?.taste?.status) return settings.taste.status
    return settings?.avoid?.length ? 'done' : 'ask'
}

/** One line for the kitchen: "Vegan · avoiding Dairy, Soy". */
export const tasteSummary = (settings, status) => {
    const diet = DIETS.find((d) => d.id === settings.diet && d.id !== 'none')?.label
    const avoid = settings.avoid || []
    if (status !== 'done' && !diet && !avoid.length) return 'Set your diet and allergies'
    const shown = avoid.slice(0, 3).join(', ') + (avoid.length > 3 ? ` +${avoid.length - 3}` : '')
    return [
        diet || 'No diet set',
        avoid.length ? `avoiding ${shown}` : status === 'done' ? 'no allergies' : 'allergies not set',
    ].join(' · ')
}
