"use client"

import React from 'react'
import { X } from 'lucide-react'
import { ALLERGENS, MAX_AVOID, addAvoid } from '@/lib/kitchen/taste'

const chip = (on) => `rounded-full border px-3 py-1.5 text-xs font-bold transition-all active:scale-95 disabled:opacity-40 ${on
    ? 'border-rose-400/50 bg-rose-500/10 text-rose-500'
    : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-main)]'}`

/**
 * Allergy chips plus a box for anything else. The parent owns `draft` (the
 * half-typed text) so it can still save it when the user moves on.
 */
export default function AvoidPicker({ id, avoid, onChange, draft, onDraft, children }) {
    const full = avoid.length >= MAX_AVOID
    const custom = avoid.filter((a) => !ALLERGENS.includes(a))

    const add = () => {
        onChange(addAvoid(avoid, draft))
        onDraft('')
    }

    return (
        <div>
            <div className="flex flex-wrap gap-2">
                {children}
                {ALLERGENS.map((a) => {
                    const on = avoid.includes(a)
                    return (
                        <button
                            key={a}
                            type="button"
                            aria-pressed={on}
                            disabled={!on && full}
                            onClick={() => onChange(on ? avoid.filter((x) => x !== a) : [...avoid, a])}
                            className={chip(on)}
                        >
                            {a}
                        </button>
                    )
                })}
                {custom.map((a) => (
                    <button key={a} type="button" aria-label={`Remove ${a}`} onClick={() => onChange(avoid.filter((x) => x !== a))} className={`${chip(true)} flex items-center gap-1`}>
                        {a} <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                ))}
            </div>
            <div className="mt-3 flex gap-2">
                <label htmlFor={id} className="sr-only">Another food to avoid</label>
                <input
                    id={id}
                    value={draft}
                    maxLength={120}
                    disabled={full}
                    onChange={(e) => onDraft(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
                        e.preventDefault()
                        add()
                    }}
                    placeholder={full ? `Up to ${MAX_AVOID} foods` : 'Something else, e.g. mushrooms'}
                    className="min-w-0 flex-1 rounded-xl border border-[var(--border-light)] bg-[var(--bg-card)] px-3 py-2 text-sm text-[var(--text-main)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--brand)]"
                />
                <button type="button" onClick={add} disabled={full || !draft.trim()} className="rounded-xl bg-[var(--bg-hover)] px-4 py-2 text-xs font-bold text-[var(--text-main)] disabled:opacity-40">
                    Add
                </button>
            </div>
        </div>
    )
}
