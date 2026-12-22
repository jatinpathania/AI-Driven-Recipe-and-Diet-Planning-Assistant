/**
 * Amounts for a planned meal, shared by the server (cleaning what the AI
 * returns) and the meal plan screens.
 *
 *   items   [{ name, grams, kcal }]  raw ingredients for one person
 *   weight  the cooked portion one person eats, in grams (an estimate)
 */

import { findVegetable } from './vegetables.js'

const MAX_ITEMS = 8
// Pure fat is 9 kcal a gram; more than that is a model mistake.
const MAX_KCAL_PER_GRAM = 9.2

// kcal per 100 g, raw (rounded standard food-table values). Models get these
// badly wrong at times (60 g spinach = 168 kcal), so a known food never uses
// the model's number.
const VEGETABLE_KCAL = {
    onion: 40, tomato: 18, potato: 77, garlic: 149, ginger: 80, 'green-chilli': 40, lemon: 29,
    spinach: 23, fenugreek: 49, coriander: 23, mint: 44, 'mustard-greens': 27, bathua: 43, 'spring-onion': 32, 'curry-leaves': 108, lettuce: 15,
    'bottle-gourd': 14, 'ridge-gourd': 20, 'bitter-gourd': 17, pumpkin: 26, cucumber: 15, tinda: 21, parwal: 20, zucchini: 17,
    peas: 81, 'green-beans': 31, okra: 33, drumstick: 37,
    carrot: 41, radish: 16, beetroot: 43, 'sweet-potato': 86, colocasia: 112, yam: 118, 'raw-banana': 122,
    cauliflower: 25, cabbage: 25, brinjal: 25, capsicum: 26, mushroom: 22, corn: 86, broccoli: 34, jackfruit: 95, 'baby-corn': 26,
}
const STAPLE_KCAL = [
    [360, 'rice', 'basmati rice', 'white rice', 'wheat flour', 'whole wheat flour', 'atta', 'flour', 'maida', 'suji', 'rava', 'semolina'],
    [350, 'poha', 'flattened rice'],
    [387, 'besan', 'gram flour', 'chickpea flour'],
    [380, 'oats', 'rolled oats'],
    [345, 'dal', 'lentils', 'dal / lentils', 'toor dal', 'moong dal', 'masoor dal', 'chana dal', 'urad dal', 'red lentils'],
    [335, 'rajma', 'kidney beans', 'red kidney beans'],
    [884, 'oil', 'cooking oil', 'vegetable oil', 'sunflower oil', 'mustard oil', 'olive oil', 'coconut oil', 'groundnut oil', 'peanut oil', 'sesame oil'],
    [890, 'ghee'], [717, 'butter'], [60, 'curd', 'yogurt', 'yoghurt', 'dahi'], [62, 'milk'], [300, 'paneer'],
    [143, 'egg', 'eggs'], [265, 'bread'], [567, 'peanuts'], [390, 'sugar'],
]
const STAPLES = new Map(STAPLE_KCAL.flatMap(([kcal, ...names]) => names.map((n) => [n, kcal])))

/** Exact names only: "cooked rice" or "tomato ketchup" must not match rice or tomato. */
const kcalPer100g = (name) => {
    const base = name.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/\b(?:raw|fresh|uncooked)\b/g, ' ').replace(/\s+/g, ' ').trim()
    return STAPLES.get(base) ?? VEGETABLE_KCAL[findVegetable(base)?.id] ?? null
}

const positive = (v) => {
    const n = typeof v === 'string' ? parseFloat(v) : v
    return Number.isFinite(n) && n > 0 ? n : null
}

/** Accepts [["Potato", 100, 80]] (what the prompts ask for) or objects. */
export const cleanItems = (raw) =>
    (Array.isArray(raw) ? raw : [])
        .map((item) => (Array.isArray(item) ? { name: item[0], grams: item[1], kcal: item[2] } : item))
        .map((item) => {
            const name = typeof item?.name === 'string' ? item.name.trim().slice(0, 40) : ''
            const grams = positive(item?.grams)
            if (!name || !grams || grams > 1500) return null
            const known = /\bcooked\b/i.test(name.replace(/uncooked/gi, '')) ? null : kcalPer100g(name)
            const kcal = known != null ? (known * grams) / 100 : Number(item.kcal)
            const valid = (known != null || item.kcal != null) && Number.isFinite(kcal) && kcal >= 0 && kcal <= grams * MAX_KCAL_PER_GRAM
            return { name, grams: Math.max(1, Math.round(grams)), kcal: valid ? Math.round(kcal) : null }
        })
        .filter(Boolean)
        .slice(0, MAX_ITEMS)

export const cleanWeight = (raw) => {
    const n = positive(raw)
    return n && n >= 20 && n <= 2000 ? Math.round(n) : null
}

/** Calories added up from the items, or null when any item has no usable number. */
export const itemsKcal = (items) => {
    if (!items?.length || items.some((i) => i.kcal == null)) return null
    return items.reduce((sum, i) => sum + i.kcal, 0) || null
}

/** "498 kcal · ≈ 320 g": calories and the estimated cooked portion. */
export const portionLabel = (meal) =>
    [meal?.calories && `${meal.calories} kcal`, meal?.protein && `${meal.protein} g protein`, meal?.weight && `≈ ${meal.weight} g`].filter(Boolean).join(' · ')

/** "Potato 100 g · Atta 80 g", or '' for a meal without amounts. */
export const amountsLabel = (meal) => (Array.isArray(meal?.items) ? meal.items : []).map((i) => `${i.name} ${i.grams} g`).join(' · ')
