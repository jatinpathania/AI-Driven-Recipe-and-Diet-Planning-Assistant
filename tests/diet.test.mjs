import test from 'node:test'
import assert from 'node:assert/strict'
import { dietConflicts, forbiddenExamples } from '../lib/kitchen/diet.js'

const vegan = { diet: 'vegan' }
const avoid = (...a) => ({ diet: 'none', avoid: a })
const found = (line, prefs) => dietConflicts([line], prefs).map((c) => c.found)

const FLAGGED = [
    ['2 tbsp butter', vegan], ['1 tbsp ghee or oil', vegan], ['butter (or vegan butter)', vegan], ['100 ml fresh cream', vegan],
    ['2 eggs, beaten', vegan], ['1 tsp honey', vegan], ['2 tbsp मक्खन', vegan], ['300 g पनीर, टुकड़ों में कटा हुआ', vegan],
    ['1/2 cup दूध', avoid('Dairy')], ['200 g chicken thighs', { diet: 'vegetarian' }], ['1 tsp fish sauce', { diet: 'vegetarian' }],
    ['150 g prawns', { diet: 'vegetarian' }], ['50 g bacon', { diet: 'pescatarian' }], ['10 cashews', avoid('Tree nuts')],
    ['200 ml almond milk', avoid('Tree nuts')], ['vegan cashew cheese', avoid('Tree nuts')], ['1 tbsp peanut butter', avoid('Peanuts')],
    ['100 gram flour', avoid('Gluten')], ['80 g atta', avoid('Gluten')], ['2 rotis', avoid('Gluten')], ['1 tbsp soy sauce', avoid('Gluten')],
    ['1 tbsp soy sauce', avoid('Soy')], ['2 tbsp tahini', avoid('Sesame')], ['1 tsp white til', avoid('Sesame')],
    ['1 cup mushrooms', avoid('mushroom')], ['3 anda', avoid('Eggs')],
]
const FINE = [
    ['200 ml coconut milk', vegan], ['2 tbsp vegan butter', vegan], ['cashew cream', vegan], ['1 tbsp peanut butter', vegan],
    ['butter (vegan), melted', vegan], ['yogurt, dairy-free', vegan], ['200 g butter beans', vegan], ['1 eggplant', vegan],
    ['1 butternut squash', vegan], ['Fish out the bay leaves', vegan], ['Cook until thick and creamy', vegan],
    ['Use oil instead of butter and cream', vegan], ['100 ml नारियल का दूध', vegan], ['200 g soya keema', vegan], ['1 flax egg', vegan],
    ['150 g oyster mushrooms', { diet: 'vegetarian' }], ['2 eggs', { diet: 'vegetarian' }], ['100 g salmon', { diet: 'pescatarian' }],
    ['100 g besan (gram flour)', avoid('Gluten')], ['50 g rice flour', avoid('Gluten')], ['2 tbsp cornflour', avoid('Gluten')],
    ['200 g rice noodles', avoid('Gluten')], ['1/4 tsp nutmeg', avoid('Tree nuts')], ['1 coconut', avoid('Tree nuts')],
    ['10 cashews', avoid('Peanuts')], ['2 tbsp butter', { diet: 'none', avoid: [] }], ['2 tbsp butter', { diet: 'keto' }],
]

for (const [line, prefs] of FLAGGED) test(`flags "${line}" for ${JSON.stringify(prefs)}`, () => assert.notDeepEqual(found(line, prefs), []))
for (const [line, prefs] of FINE) test(`allows "${line}" for ${JSON.stringify(prefs)}`, () => assert.deepEqual(found(line, prefs), []))

test('repeated calls give the same answer', () => {
    for (let i = 0; i < 3; i++) assert.deepEqual(found('2 tbsp butter', vegan), ['butter'])
})
test('bad input is ignored', () => {
    assert.deepEqual(dietConflicts(null, vegan), [])
    assert.deepEqual(dietConflicts([null, 3, ''], { diet: 'constructor', avoid: [null, 5, 'toString'] }), [])
    assert.deepEqual(dietConflicts(['butter']), [])
})
test('prompt examples cover the rule, and every one of them is itself flagged', () => {
    assert.equal(forbiddenExamples({ diet: 'none', avoid: [] }), '')
    assert.match(forbiddenExamples(avoid('Dairy')), /ghee/)
    for (const a of ['Peanuts', 'Tree nuts', 'Dairy', 'Eggs', 'Gluten', 'Shellfish', 'Soy', 'Sesame']) {
        assert.ok(dietConflicts([forbiddenExamples(avoid(a))], avoid(a)).length, a)
    }
})
