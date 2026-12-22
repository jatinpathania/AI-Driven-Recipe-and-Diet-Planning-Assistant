import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanItems, cleanWeight, itemsKcal, amountsLabel } from '../lib/kitchen/meal.js'

test('reads the compact form and adds up calories', () => {
    const items = cleanItems([['Potato', 100, 80], ['Atta', '80 g', 288], { name: 'Oil', grams: 10, kcal: 90 }])
    assert.deepEqual(items.map((i) => i.grams), [100, 80, 10])
    assert.equal(itemsKcal(items), 453) // 77 + 288 + 88
    assert.equal(amountsLabel({ items }), 'Potato 100 g · Atta 80 g · Oil 10 g')
})
test('an impossible calorie number is dropped, not summed', () => {
    const items = cleanItems([['Walnut paste', 10, 900], ['Rice', 60, 215]])
    assert.equal(items[0].kcal, null)
    assert.equal(itemsKcal(items), null)
})
test('rejects junk', () => {
    assert.deepEqual(cleanItems([['Salt', 0, 0], ['', 5, 5], null, 'x', ['Rice', -5, 1]]), [])
    assert.deepEqual(cleanItems('nope'), [])
    assert.equal(itemsKcal([]), null)
    assert.equal(cleanWeight('320 g'), 320)
    assert.equal(cleanWeight(5), null)
    assert.equal(amountsLabel({}), '')
})
test('known foods use standard calories, not the model\'s', () => {
    const kcal = (name, grams, guess) => cleanItems([[name, grams, guess]])[0].kcal
    assert.equal(kcal('Spinach (Palak)', 60, 168), 14)
    assert.equal(kcal('Tomato (Tamatar)', 80, 160), 14)
    assert.equal(kcal('Cauliflower (Phool gobi)', 80, 192), 20)
    assert.equal(kcal('Green peas (Matar)', 60, 210), 49)
    assert.equal(kcal('Wheat flour (atta)', 80, 5), 288)
    assert.equal(kcal('Raw Rice', 50, null), 180)
})
test('similar but different foods keep the model\'s number', () => {
    for (const name of ['Cooked rice', 'Rice (cooked)', 'Tomato ketchup', 'Potato chips', 'Rice flour', 'Coconut milk']) {
        assert.equal(cleanItems([[name, 100, 123]])[0].kcal, 123, name)
    }
})
