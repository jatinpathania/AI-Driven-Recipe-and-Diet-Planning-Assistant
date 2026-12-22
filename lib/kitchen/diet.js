/**
 * Checks what the AI wrote against the user's diet and allergies.
 *
 * The prompts already ask the model to respect both, but a model sometimes
 * ignores that (a "vegan" dal makhani finished with butter). Every generated
 * recipe and planned meal goes through dietConflicts() before it is shown.
 *
 * It matches ingredient words, so it catches named ingredients, not traces or
 * what is inside a packaged product. When unsure it errs towards flagging.
 * Keto and high-protein are about amounts, not ingredients, and aren't checked.
 */

const ANIMAL_FREE = 'vegan|vegetarian|veggie|veg|plant[- ]based|mock|meatless|meat[- ]free'

// words: what to look for (English, Hindi in Latin script, Hindi).
// free:  adjectives that make the next ingredient fine ("vegan butter").
// safe:  phrases that contain a word but aren't the thing ("coconut milk").
const GROUPS = {
    meat: {
        label: 'meat',
        words: 'chicken|murgh?|mutton|lamb|beef|pork|bacon|ham|turkey|duck|veal|keema|kheema|gosht|sausages?|pepperoni|salami|pancetta|guanciale|prosciutto|chorizo|meat|meatballs?|चिकन|मुर्गा?|मटन|कीमा|गोश्त|मांस',
        free: `${ANIMAL_FREE}|soya|soy|tofu|jackfruit|kathal|paneer`,
        safe: ['coconut meat'],
    },
    fish: {
        label: 'fish',
        words: 'fish|machh?li|machhi|salmon|tuna|cod|tilapia|basa|pomfret|surmai|rohu|hilsa|anchov(?:y|ies)|sardines?|mackerel|trout|worcestershire(?: sauce)?|मछली',
        free: ANIMAL_FREE,
        safe: ['fish out'],
    },
    shellfish: {
        label: 'shellfish',
        words: 'shellfish|prawns?|shrimps?|crabs?|lobsters?|clams?|mussels?|oysters?|scallops?|squid|calamari|jhinga|झींगा',
        free: ANIMAL_FREE,
        safe: ['oyster mushrooms?'],
    },
    gelatin: { label: 'gelatin or animal fat', words: 'gelatine?|lard|tallow', free: ANIMAL_FREE, safe: [] },
    honey: { label: 'honey', words: 'honey|shahad|शहद', free: ANIMAL_FREE, safe: ['honey mangoe?s?'] },
    dairy: {
        label: 'dairy',
        words: 'dairy|milk|doodh|butter|makhan|ghee|cream|malai|cheese|cheddar|mozzarella|parmesan|pecorino|feta|ricotta|mascarpone|paneer|curds?|dahi|yogh?urt|buttermilk|chaas|chaach|lassi|raita|khoya|khoa|mawa|rabri|whey|kefir|custard|दूध|मक्खन|घी|मलाई|क्रीम|चीज़?|पनीर|दही|छाछ|लस्सी|रायता|खोया|मावा',
        free: 'vegan|plant[- ]based|dairy[- ]free|non[- ]dairy|lactose[- ]free vegan',
        safe: [
            '(?:coconut|almond|soya?|oat|cashew|rice|peanut|hemp|nut|almond and cashew|cashew and almond)[- ](?:based )?(?:milk|cream|butter|yogh?urt|curd|cheese)',
            '(?:नारियल|बादाम|काजू|सोया)(?: का| की)? (?:दूध|क्रीम|दही|मलाई)',
            '(?:cocoa|shea|apple) butter', 'butter beans?', 'butter lettuce', 'cream of tartar', 'bean curd', 'cream crackers?',
        ],
    },
    egg: {
        label: 'egg',
        words: 'eggs?|anda|ande|egg[- ](?:whites?|yolks?)|omelett?es?|mayonnaise|mayo|meringue|अंडा|अंडे|अंडों',
        free: 'vegan|plant[- ]based|egg[- ]free|eggless|flax(?:seed)?|chia|besan|chickpea',
        safe: ['egg[- ](?:free|replacer|substitute)', 'eggless'],
    },
    peanut: {
        label: 'peanuts',
        words: 'peanuts?|groundnuts?|moong?phali|mungfali|singdana|satay|मूंगफली|मूँगफली',
        free: 'peanut[- ]free|nut[- ]free',
        safe: ['peanut[- ]free'],
    },
    treeNut: {
        label: 'tree nuts',
        words: 'nuts|tree nuts?|almonds?|badam|cashews?|kaju|walnuts?|akhrot|pistachios?|pista|hazelnuts?|pecans?|macadamias?|brazil nuts?|pine nuts?|marzipan|praline|nutella|बादाम|काजू|अखरोट|पिस्ता',
        free: 'nut[- ]free',
        safe: ['nut[- ]free'],
    },
    gluten: {
        label: 'gluten',
        words: 'gluten|wheat|atta|maida|flour|bread|breadcrumbs?|buns?|toast|pav|roti|rotis|chapatis?|chapathi|phulkas?|naan|kulcha|parathas?|puris?|poori|bhatura|bhature|pasta|spaghetti|macaroni|penne|lasagn[ae]|noodles?|ramen|udon|vermicelli|seviyan|semiya|suji|sooji|rava|semolina|dalia|daliya|bulgu?r|couscous|barley|rye|malt|seitan|tortillas?|sourdough|soy sauce|soya sauce|आटा|आटे|मैदा|गेहूं|गेहूँ|सूजी|रवा|रोटी|नान|ब्रेड|पराठा|पराठे',
        free: 'gluten[- ]free|buckwheat|kuttu|jowar|bajra|ragi|makki(?: ki| ka)?|corn|rice|millet|besan|singhara|rajgira|quinoa',
        safe: [
            'gluten[- ]free', '(?:almond|coconut|tapioca|chickpea|potato|arrowroot|water chestnut|amaranth|sorghum) flour',
            // "gram flour" is besan, but "100 gram flour" is 100 g of wheat flour.
            '(?<!\\d\\s?)gram flour', 'cornflour', 'rice (?:vermicelli|rava)', 'idli rava',
        ],
    },
    soy: { label: 'soy', words: 'soy|soya|soybeans?|soyabeans?|tofu|tempeh|edamame|miso|tamari|सोया|टोफू', free: 'soya?[- ]free', safe: ['soya?[- ]free'] },
    sesame: {
        label: 'sesame',
        words: 'sesame|tahini|gingelly|hummus|(?:white|black|safed|roasted) til|til(?= (?:seeds?|oil))|तिल',
        free: 'sesame[- ]free',
        safe: ['sesame[- ]free'],
    },
}

// What each group covers, for the prompts: "Dairy" alone didn't stop a model using ghee.
const EXAMPLES = {
    meat: 'meat, poultry, meat stock',
    fish: 'fish, fish sauce',
    shellfish: 'prawns, crab, other shellfish',
    gelatin: 'gelatin, lard',
    honey: 'honey',
    dairy: 'milk, curd, yogurt, butter, ghee, cream, paneer, cheese, khoya',
    egg: 'eggs, mayonnaise',
    peanut: 'peanuts, peanut butter',
    treeNut: 'cashews, almonds, walnuts, pistachios, nut milks and creams',
    gluten: 'wheat, atta, maida, suji, roti, bread, pasta, barley, regular soy sauce',
    soy: 'soy sauce, tofu, soya chunks, miso',
    sesame: 'sesame seeds, til, tahini, sesame oil',
}

const DIET_GROUPS = {
    vegetarian: ['meat', 'fish', 'shellfish', 'gelatin'],
    vegan: ['meat', 'fish', 'shellfish', 'gelatin', 'dairy', 'egg', 'honey'],
    pescatarian: ['meat', 'gelatin'],
}

// The allergy names offered in Settings, plus spellings other clients may send.
const AVOID_GROUPS = {
    peanut: ['peanut'], 'tree nut': ['treeNut'], nut: ['peanut', 'treeNut'],
    dairy: ['dairy'], milk: ['dairy'], lactose: ['dairy'],
    egg: ['egg'], gluten: ['gluten'], wheat: ['gluten'],
    celiac: ['gluten'], coeliac: ['gluten'],
    shellfish: ['shellfish'], prawn: ['shellfish'], shrimp: ['shellfish'], crab: ['shellfish'], seafood: ['fish', 'shellfish'], fish: ['fish'],
    soy: ['soy'], soya: ['soy'], sesame: ['sesame'], meat: ['meat'],
}

// \b only knows Latin letters; these edges also work for Hindi.
const START = '(?<![\\p{L}\\p{M}\\p{N}])'
const END = '(?![\\p{L}\\p{M}])'
const whole = (source) => new RegExp(`${START}(?:${source})${END}`, 'giu')

const build = ({ label, words, free, safe }) => {
    const word = `(?:${words})`
    return {
        label,
        find: whole(word),
        blank: [
            ...safe.map(whole),
            // "vegan butter", "dairy-free single cream"
            whole(`(?:${free})[- ](?:[a-z]+ )?${word}`),
            // "butter (vegan)", "yogurt, dairy-free"
            whole(`${word}\\s*[(,]\\s*(?:${free})`),
            // "without butter", "instead of the usual butter and cream"
            whole(`(?:no|without|instead of|in place of|replac(?:es?|ing))\\s+(?:(?:the|any|usual|traditional|dairy|regular)\\s+)*${word}(?:\\s*(?:,|/|or|and)\\s*${word})*`),
        ],
    }
}

const RULES = Object.fromEntries(Object.entries(GROUPS).map(([id, g]) => [id, build(g)]))

const avoidList = (prefs) =>
    (Array.isArray(prefs?.avoid) ? prefs.avoid : [])
        .filter((a) => typeof a === 'string')
        .map((a) => a.toLowerCase().trim().slice(0, 30))
        .filter((a) => a.length >= 2)

const groupsFor = (prefs) => {
    const ids = new Set(Object.hasOwn(DIET_GROUPS, prefs?.diet) ? DIET_GROUPS[prefs.diet] : [])
    const custom = []
    for (const name of avoidList(prefs)) {
        const key = [name, name.replace(/s$/, '')].find((k) => Object.hasOwn(AVOID_GROUPS, k))
        if (key) AVOID_GROUPS[key].forEach((id) => ids.add(id))
        else custom.push(name)
    }
    return { ids: [...ids], custom }
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Typed names come in either number: "mushrooms" must also find "1 mushroom".
const eitherNumber = (name) => {
    const one = name.replace(/(?:oes|(?<=[^s])s)$/, (end) => (end === 'oes' ? 'o' : ''))
    return /(?:ie|[^aeiou]y)$/.test(one) ? `${escape(one.replace(/(?:ie|y)$/, ''))}(?:y|ie|ies)` : `${escape(one)}(?:s|es)?`
}

const rulesFor = (prefs) => {
    const { ids, custom } = groupsFor(prefs)
    return [
        ...ids.map((id) => RULES[id]),
        ...custom.map((name) => ({ label: name, find: whole(eitherNumber(name)), blank: [] })),
    ]
}

/** Everything the user's diet and allergies rule out, spelled out for a prompt; '' if nothing. */
export const forbiddenExamples = (prefs = {}) => {
    const { ids, custom } = groupsFor(prefs)
    return [...ids.map((id) => EXAMPLES[id]), ...custom].join(', ')
}

/**
 * Ingredients in `lines` that break the user's diet or allergies.
 *
 * @param {string[]} lines  ingredient lines, steps or dish names
 * @param {{ diet?: string, avoid?: string[] }} [prefs]
 * @returns {{ found: string, label: string }[]}  [] when everything fits
 */
export const dietConflicts = (lines, prefs = {}) => {
    const rules = rulesFor(prefs)
    if (!rules.length) return []
    const out = new Map()
    for (const line of Array.isArray(lines) ? lines : []) {
        if (typeof line !== 'string' || !line.trim()) continue
        for (const { label, find, blank } of rules) {
            const text = blank.reduce((t, re) => t.replace(re, ' · '), line.normalize('NFC'))
            for (const [match] of text.matchAll(find)) {
                const found = match.toLowerCase()
                if (!out.has(`${label}:${found}`)) out.set(`${label}:${found}`, { found, label })
            }
        }
    }
    return [...out.values()]
}

/** "butter (dairy), ghee (dairy)" for prompts and messages. */
export const describeConflicts = (conflicts) =>
    conflicts.slice(0, 6).map(({ found, label }) => (found === label ? found : `${found} (${label})`)).join(', ')
