import test from 'node:test'
import assert from 'node:assert/strict'
import { ALLERGENS, MAX_AVOID, addAvoid, parseAvoid, tasteStatus, tasteSummary } from '../lib/kitchen/taste.js'
import { dietConflicts } from '../lib/kitchen/diet.js'

const flags = (line, ...avoid) => dietConflicts([line], { diet: 'none', avoid }).length > 0

test('typed allergies become clean names', () => {
    assert.deepEqual(parseAvoid("I'm allergic to mushrooms, dairy and kiwi."), ['mushrooms', 'Dairy', 'kiwi'])
    assert.deepEqual(parseAvoid('peanut allergy; egg / gluten-free'), ['Peanuts', 'Eggs', 'Gluten'])
    assert.deepEqual(parseAvoid('lactose intolerant'), ['lactose'])
    assert.deepEqual(parseAvoid('allergic to'), [])
    assert.deepEqual(parseAvoid(null), [])
})
test('adding skips repeats and stops at the limit', () => {
    assert.deepEqual(addAvoid(['Dairy', 'mushrooms'], 'dairy, mushroom, kiwi'), ['Dairy', 'mushrooms', 'kiwi'])
    assert.equal(addAvoid([], 'aa,bb,cc,dd,ee,ff,gg,hh,ii,jj,kk,ll,mm,nn').length, MAX_AVOID)
})
test('every allergy chip and typed name really blocks the food', () => {
    const food = { Peanuts: 'peanuts', 'Tree nuts': 'cashews', Dairy: 'ghee', Eggs: '2 eggs', Gluten: 'atta', Fish: 'salmon', Shellfish: 'prawns', Soy: 'tofu', Sesame: 'tahini' }
    for (const a of ALLERGENS) assert.ok(flags(food[a], a), a)
    for (const [typed, line] of [['mushrooms', '1 mushroom, sliced'], ['mushroom', '200 g mushrooms'], ['tomatoes', '1 tomato'], ['strawberries', '1 strawberry'], ['strawberry', 'strawberries'],
        ['lactose intolerant', 'paneer'], ['coeliac', 'maida'], ['prawns', 'shrimp'], ['nuts', 'cashews'], ['couscous', 'couscous'], ['kiwi', '2 kiwis']]) {
        assert.ok(flags(line, ...parseAvoid(typed)), `${typed} / ${line}`)
    }
    assert.ok(!flags('200 g potatoes', 'tomatoes'))
})
test('who gets asked', () => {
    const base = { diet: 'none', avoid: [] }
    const done = (by) => ({ ...base, taste: { status: 'done', by } })
    assert.equal(tasteStatus(base, null), 'ask')
    assert.equal(tasteStatus({ ...base, diet: 'vegan' }, null), 'ask')
    assert.equal(tasteStatus({ ...base, avoid: ['Soy'] }, 'a'), 'done')
    assert.equal(tasteStatus({ ...base, taste: { status: 'skipped', by: 'guest' } }, null), 'skipped')
    // diet saved, allergies not answered yet
    assert.equal(tasteStatus({ diet: 'vegan', avoid: [], taste: { status: 'ask', by: 'guest' } }, null), 'ask')
    assert.equal(tasteStatus(done('guest'), 'a'), 'done')
    assert.equal(tasteStatus(done('a'), 'a'), 'done')
    assert.equal(tasteStatus(done('a'), 'b'), 'ask')
    assert.equal(tasteStatus(done('a'), null), 'done')
})
test('summary never claims "no allergies" before that was answered', () => {
    assert.equal(tasteSummary({ diet: 'none', avoid: [] }, 'skipped'), 'Set your diet and allergies')
    assert.equal(tasteSummary({ diet: 'vegan', avoid: [] }, 'skipped'), 'Vegan · allergies not set')
    assert.equal(tasteSummary({ diet: 'none', avoid: [] }, 'done'), 'No diet set · no allergies')
    assert.equal(tasteSummary({ diet: 'vegan', avoid: ['Soy', 'Eggs', 'Dairy', 'kiwi'] }, 'done'), 'Vegan · avoiding Soy, Eggs, Dairy +1')
})
