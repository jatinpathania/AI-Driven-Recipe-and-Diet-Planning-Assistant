"use client"

import React from 'react'
import Link from 'next/link'
import { Users } from 'lucide-react'
import { useKitchenData } from '@/context/KitchenDataContext'
import { cleanFamily, memberDay, memberLabel } from '@/lib/kitchen/family'

const Bar = ({ value, target, unit }) => {
    const pct = target ? Math.min(100, Math.round((value / target) * 100)) : 0
    const enough = value >= target * 0.9
    return (
        <span className="block">
            <span className="flex items-baseline justify-between text-[10.5px] font-bold">
                <span className={enough ? 'text-[var(--brand)]' : 'text-[var(--text-main)]'}>{value.toLocaleString()} {unit}</span>
                <span className="text-[var(--text-muted)]">of {target.toLocaleString()}</span>
            </span>
            <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
                <span className={`block h-full rounded-full transition-[width] duration-500 ${enough ? 'bg-[var(--brand)]' : 'bg-orange-400'}`} style={{ width: `${pct}%` }} />
            </span>
        </span>
    )
}

/**
 * What each family member gets from one day's planned meals, against what they
 * need. Meals are planned as one standard portion; each person's share is that
 * scaled to their own plate (lib/kitchen/family.js).
 */
export default function FamilyDay({ meals, dayLabel = 'Today', onNavigate, className = 'premium-card p-5' }) {
    const { settings } = useKitchenData()
    const family = cleanFamily(settings.family)
    const planned = (meals || []).length

    if (!family.length) {
        return (
            <section className={className}>
                <p className="k-label flex items-center gap-1.5"><Users className="h-3 w-3" aria-hidden="true" /> Your family</p>
                <p className="text-[12.5px] leading-relaxed text-[var(--text-muted)]">Add who you cook for to see whether each person gets enough calories and protein.</p>
                <Link href="/kitchen/settings#family" onClick={onNavigate} className="mt-2 inline-block text-[11px] font-bold text-[var(--brand)] hover:underline">Add your family</Link>
            </section>
        )
    }

    return (
        <section className={className}>
            <div className="mb-2 flex items-center justify-between">
                <p className="k-label mb-0 flex items-center gap-1.5"><Users className="h-3 w-3" aria-hidden="true" /> {dayLabel} per person</p>
                <Link href="/kitchen/settings#family" onClick={onNavigate} className="text-[11px] font-bold text-[var(--brand)] hover:underline">Edit</Link>
            </div>
            {!planned ? (
                <p className="text-[12.5px] text-[var(--text-muted)]">Plan this day to see what each person gets.</p>
            ) : (
                <ul className="space-y-3">
                    {family.map((member, i) => {
                        const day = memberDay(member, meals)
                        return (
                            <li key={member.id}>
                                <p className="mb-1 flex items-baseline justify-between text-[12.5px] font-bold text-[var(--text-main)]">
                                    <span className="truncate">{memberLabel(member, i)} <span className="font-semibold text-[var(--text-muted)]">· {member.age}</span></span>
                                    <span className="shrink-0 text-[10.5px] font-semibold text-[var(--text-muted)]" title="Share of a standard portion">{day.factor}× portion</span>
                                </p>
                                <div className="grid grid-cols-2 gap-3">
                                    <Bar value={day.kcal} target={day.target.kcal} unit="kcal" />
                                    {day.protein == null
                                        ? <span className="self-end text-[10.5px] text-[var(--text-muted)]">Protein: needs {day.target.protein} g</span>
                                        : <Bar value={day.protein} target={day.target.protein} unit="g protein" />}
                                </div>
                            </li>
                        )
                    })}
                </ul>
            )}
            <p className="mt-3 text-[10.5px] leading-relaxed text-[var(--text-muted)]">Estimates from the planned meals. Not medical advice.</p>
        </section>
    )
}
