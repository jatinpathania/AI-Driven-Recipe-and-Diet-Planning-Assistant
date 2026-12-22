"use client"

import React, { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { MAX_FAMILY, cleanFamily, cleanMember, dailyTargets } from '@/lib/kitchen/family'

const field = 'rounded-xl border border-[var(--border-light)] bg-[var(--bg-card)] px-3 py-2 text-sm text-[var(--text-main)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--brand)]'

/**
 * The people the kitchen cooks for. Rows are kept as typed (an age can be
 * half-entered); only complete rows are handed to `onChange`.
 */
export default function FamilyEditor({ family, onChange }) {
    const [rows, setRows] = useState(() => cleanFamily(family).map((m) => ({ ...m, age: String(m.age) })))

    const commit = (next) => {
        setRows(next)
        onChange(cleanFamily(next))
    }
    const patch = (id, change) => commit(rows.map((r) => (r.id === id ? { ...r, ...change } : r)))
    const add = () => commit([...rows, { id: `m${Date.now().toString(36)}`, name: '', age: '', sex: null, activity: 'moderate' }])

    return (
        <div>
            {rows.length === 0 && (
                <p className="mb-3 text-xs leading-relaxed text-[var(--text-muted)]">Add each person you cook for, yourself included. Recipes will serve the right number, and the meal plan shows each person’s calories and protein.</p>
            )}
            <ul className="space-y-2">
                {rows.map((row, i) => {
                    const member = cleanMember(row)
                    const target = member ? dailyTargets(member) : null
                    return (
                        <li key={row.id} className="rounded-xl border border-[var(--border)] bg-[var(--bg-base)] p-2.5">
                            <div className="flex items-center gap-2">
                                <input
                                    value={row.name}
                                    maxLength={24}
                                    onChange={(e) => patch(row.id, { name: e.target.value })}
                                    placeholder={`Person ${i + 1}`}
                                    aria-label={`Name of person ${i + 1}`}
                                    className={`${field} min-w-0 flex-1`}
                                />
                                <input
                                    value={row.age}
                                    onChange={(e) => patch(row.id, { age: e.target.value.replace(/\D/g, '').slice(0, 3) })}
                                    inputMode="numeric"
                                    placeholder="Age"
                                    aria-label={`Age of ${row.name || `person ${i + 1}`}`}
                                    className={`${field} w-16`}
                                />
                                <select
                                    value={row.sex || ''}
                                    onChange={(e) => patch(row.id, { sex: e.target.value || null })}
                                    aria-label={`Sex of ${row.name || `person ${i + 1}`}, used for calorie needs`}
                                    className={`${field} w-[92px] px-2`}
                                >
                                    <option value="">Sex</option>
                                    <option value="female">Female</option>
                                    <option value="male">Male</option>
                                </select>
                                <button type="button" onClick={() => commit(rows.filter((r) => r.id !== row.id))} aria-label={`Remove ${row.name || `person ${i + 1}`}`} className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-rose-400">
                                    <X className="h-4 w-4" aria-hidden="true" />
                                </button>
                            </div>
                            <p className="mt-1.5 px-1 text-[11px] font-semibold text-[var(--text-muted)]">
                                {target ? `Needs about ${target.kcal.toLocaleString()} kcal and ${target.protein} g protein a day` : 'Enter an age (1 or older) to see daily needs'}
                            </p>
                        </li>
                    )
                })}
            </ul>
            <button
                type="button"
                onClick={add}
                disabled={rows.length >= MAX_FAMILY}
                className="mt-3 flex items-center gap-1.5 rounded-xl bg-[var(--bg-hover)] px-4 py-2.5 text-xs font-bold text-[var(--text-main)] transition-colors hover:bg-[var(--border)] disabled:opacity-40"
            >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add a person
            </button>
            {rows.length > 0 && <p className="mt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">Daily needs are standard reference values for healthy people, not medical advice.</p>}
        </div>
    )
}
