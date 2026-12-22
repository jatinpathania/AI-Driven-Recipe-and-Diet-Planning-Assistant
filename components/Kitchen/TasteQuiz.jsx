"use client"

import React, { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, X } from 'lucide-react'
import { useKitchenData } from '@/context/KitchenDataContext'
import { useToast } from '@/components/ui/Toaster'
import AvoidPicker from '@/components/Kitchen/AvoidPicker'
import FamilyEditor from '@/components/Kitchen/FamilyEditor'
import { DIETS, SKILLS, GOAL_PRESETS, addAvoid } from '@/lib/kitchen/taste'
import { OPEN_TASTE_EVENT, useTaste } from '@/lib/kitchen/useTaste'

/**
 * Diet, allergies and cooking basics, asked once on the first visit to the
 * kitchen: the one place guests, email and Google sign-ups all arrive, and
 * before anything is suggested. Never opens over cooking, timers or Settings.
 */
const QUIET_PAGES = ['/kitchen/cook', '/kitchen/timer', '/kitchen/settings']

export default function TasteQuiz() {
    const pathname = usePathname()
    const taste = useTaste()
    const [editing, setEditing] = useState(false)

    useEffect(() => {
        const onOpen = () => setEditing(true)
        window.addEventListener(OPEN_TASTE_EVENT, onOpen)
        return () => window.removeEventListener(OPEN_TASTE_EVENT, onOpen)
    }, [])

    const open = editing || (taste.status === 'ask' && !QUIET_PAGES.some((p) => pathname?.startsWith(p)))

    return <AnimatePresence>{open && <Quiz key="quiz" taste={taste} onClose={() => setEditing(false)} />}</AnimatePresence>
}

const STEPS = [
    { title: 'How do you eat?', hint: 'Every recipe and meal plan will follow this.' },
    { title: 'Any allergies or foods to avoid?', hint: 'Pick all that apply. We’ll keep them out of what we suggest.' },
    { title: 'Who do you cook for?', hint: 'Add yourself and your family. You can skip this and add them later in Settings.' },
    { title: 'How do you cook?', hint: 'Sets how much detail you get and your daily calorie target.' },
]

const card = (on) => `rounded-xl border px-3 py-3 text-left transition-all active:scale-[0.98] ${on
    ? 'border-[var(--brand)] bg-[var(--brand-light)]'
    : 'border-[var(--border)] bg-[var(--bg-card)] hover:border-[var(--border-light)]'}`

function Quiz({ taste, onClose }) {
    const toast = useToast()
    const { settings, updateSettings } = useKitchenData()
    // Nothing is preselected for someone new: "no allergies" has to be their answer.
    const [known] = useState(taste.status === 'done')
    const [fresh] = useState(taste.others)

    const [step, setStep] = useState(0)
    const [diet, setDiet] = useState(() => (known || (!fresh && settings.diet !== 'none') ? settings.diet : null))
    const [avoid, setAvoid] = useState(() => (fresh ? [] : settings.avoid || []))
    const [noneToAvoid, setNoneToAvoid] = useState(() => known && !settings.avoid?.length)
    const [draft, setDraft] = useState('')
    const [family, setFamily] = useState(() => (fresh ? [] : settings.family || []))
    const [skill, setSkill] = useState(settings.skill)
    const [goal, setGoal] = useState(settings.dailyCalorieGoal)

    const boxRef = useRef(null)
    const titleRef = useRef(null)

    useEffect(() => {
        titleRef.current?.focus()
    }, [step])

    const ready = [!!diet, noneToAvoid || avoid.length > 0 || !!draft.trim(), true, true][step]
    const goals = GOAL_PRESETS.includes(goal) ? GOAL_PRESETS : [...GOAL_PRESETS, goal].sort((a, b) => a - b)

    // Each answer is saved as it's confirmed, so closing halfway keeps it.
    const next = () => {
        if (!ready) return
        if (step === 0) {
            // Stays 'ask' until the allergy step is answered: a saved diet alone
            // would otherwise count as done and close this.
            if (!known) taste.mark('ask')
            updateSettings(fresh ? { diet, avoid: [] } : { diet })
            return setStep(1)
        }
        if (step === 1) {
            const list = addAvoid(avoid, draft)
            // Only filler was typed ("allergic to"): wait for a real answer.
            if (!list.length && !noneToAvoid) return setDraft('')
            setAvoid(list)
            setNoneToAvoid(!list.length)
            setDraft('')
            updateSettings({ avoid: list })
            return setStep(2)
        }
        if (step === 2) {
            updateSettings({ family })
            return setStep(3)
        }
        updateSettings({ skill, dailyCalorieGoal: goal })
        taste.mark('done')
        onClose()
        toast(known ? 'Preferences updated' : 'All set. Your suggestions now follow this.', { type: 'success' })
    }

    const close = () => {
        // Past the allergy step, everything that matters has been answered.
        taste.mark(known || step >= 2 ? 'done' : 'skipped')
        onClose()
    }

    const onKeyDown = (e) => {
        if (e.key === 'Escape') return close()
        if (e.key !== 'Tab') return
        const items = [...boxRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled)')]
        const first = items[0]
        const last = items.at(-1)
        const at = document.activeElement
        if (e.shiftKey && (at === first || at === titleRef.current)) {
            e.preventDefault()
            last.focus()
        } else if (!e.shiftKey && at === last) {
            e.preventDefault()
            first.focus()
        }
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onKeyDown={onKeyDown}
            className="fixed inset-0 z-[125] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
        >
            <motion.div
                ref={boxRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="taste-title"
                initial={{ y: 40 }}
                animate={{ y: 0 }}
                exit={{ y: 40 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl border border-[var(--border-light)] bg-[var(--bg-panel)] shadow-2xl sm:rounded-3xl"
            >
                <div className="flex items-center gap-4 px-5 pt-5 sm:px-6">
                    <div className="flex flex-1 gap-1.5" aria-hidden="true">
                        {STEPS.map((s, i) => (
                            <span key={s.title} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? 'bg-[var(--brand)]' : 'bg-[var(--border)]'}`} />
                        ))}
                    </div>
                    <button type="button" onClick={close} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)]">
                        {known ? 'Close' : 'Skip for now'} <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                </div>

                <div className="overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
                    <p className="text-[11px] font-semibold text-[var(--text-muted)]">Step {step + 1} of {STEPS.length}</p>
                    <h2 id="taste-title" ref={titleRef} tabIndex={-1} style={{ outline: 'none', boxShadow: 'none' }} className="mt-1 text-xl font-extrabold text-[var(--text-main)]">{STEPS[step].title}</h2>
                    <p className="mb-4 mt-1 text-sm text-[var(--text-muted)]">{STEPS[step].hint}</p>

                    {step === 0 && (
                        <div className="grid grid-cols-2 gap-2">
                            {DIETS.map((d) => (
                                <button key={d.id} type="button" aria-pressed={diet === d.id} onClick={() => setDiet(d.id)} className={`${card(diet === d.id)} flex items-center gap-2 text-sm font-semibold text-[var(--text-main)]`}>
                                    <span aria-hidden="true">{d.emoji}</span> {d.label}
                                </button>
                            ))}
                        </div>
                    )}

                    {step === 1 && (
                        <>
                            <AvoidPicker
                                id="taste-avoid"
                                avoid={avoid}
                                onChange={(list) => {
                                    setAvoid(list)
                                    if (list.length) setNoneToAvoid(false)
                                }}
                                draft={draft}
                                onDraft={setDraft}
                            >
                                <button
                                    type="button"
                                    aria-pressed={noneToAvoid}
                                    onClick={() => {
                                        setNoneToAvoid(!noneToAvoid)
                                        setAvoid([])
                                        setDraft('')
                                    }}
                                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${noneToAvoid ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand)]' : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}
                                >
                                    None
                                </button>
                            </AvoidPicker>
                            <p className="mt-4 text-xs leading-relaxed text-[var(--text-muted)]">We check ingredient names, not traces or what’s inside packaged food. Always read the label.</p>
                        </>
                    )}

                    {step === 2 && <FamilyEditor family={family} onChange={setFamily} />}

                    {step === 3 && (
                        <>
                            <div className="grid gap-2 sm:grid-cols-3">
                                {SKILLS.map((s) => (
                                    <button key={s.id} type="button" aria-pressed={skill === s.id} onClick={() => setSkill(s.id)} className={card(skill === s.id)}>
                                        <span className="block text-sm font-bold text-[var(--text-main)]">{s.label}</span>
                                        <span className="mt-0.5 block text-[11px] text-[var(--text-muted)]">{s.hint}</span>
                                    </button>
                                ))}
                            </div>
                            <h3 className="mb-2 mt-5 text-sm font-bold text-[var(--text-main)]">Daily calories</h3>
                            <div className="flex flex-wrap gap-2">
                                {goals.map((g) => (
                                    <button key={g} type="button" aria-pressed={goal === g} onClick={() => setGoal(g)} className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all active:scale-95 ${goal === g ? 'bg-[var(--brand)] text-black' : 'bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}>
                                        {g}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-4 sm:px-6">
                    {step > 0 ? (
                        <button type="button" onClick={() => setStep(step - 1)} className="flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-main)]">
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
                        </button>
                    ) : (
                        <span className="text-[11px] text-[var(--text-muted)]">Change it any time in Settings.</span>
                    )}
                    <button type="button" onClick={next} disabled={!ready} className="rounded-xl bg-[var(--brand)] px-6 py-2.5 text-sm font-bold text-black transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-40">
                        {step < 3 ? (step === 2 && !family.length ? 'Skip' : 'Next') : known ? 'Save' : 'Start cooking'}
                    </button>
                </div>
            </motion.div>
        </motion.div>
    )
}
