"use client"

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, Loader2, Sparkles, ShieldCheck } from 'lucide-react'
import MobileMenuButton from '@/components/Layout/MobileMenuButton'
import { useGuestUser } from '@/context/GuestUserContext'
import { useToast } from '@/components/ui/Toaster'
import { createProOrder, getPlan, verifyProPayment } from '@/utils/api'
import { openCheckout } from '@/lib/payments/checkout'

const PERKS = [
    '200 AI requests a day instead of 20',
    'Plan the whole week for your family in one go',
    'Calories and protein for every person you cook for',
    'Your diet, allergies and family on every device',
]

const money = (amount, currency) => {
    try {
        return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: amount % 100 ? 2 : 0 }).format(amount / 100)
    } catch {
        return `${currency} ${amount / 100}`
    }
}

export default function UpgradePage() {
    const toast = useToast()
    const { isGuest, mounted } = useGuestUser()
    const [info, setInfo] = useState(null)
    const [loadError, setLoadError] = useState('')
    const [paying, setPaying] = useState(false)
    const [notice, setNotice] = useState(null)

    useEffect(() => {
        if (!mounted || isGuest) return
        let alive = true
        getPlan()
            .then((res) => alive && setInfo(res.data))
            .catch((err) => alive && setLoadError(err.message || 'Couldn’t load your plan.'))
        return () => {
            alive = false
        }
    }, [mounted, isGuest])

    const pay = async () => {
        if (paying) return
        setPaying(true)
        setNotice(null)
        try {
            const order = (await createProOrder()).data
            const result = await openCheckout(order)
            if (result.status === 'dismissed') {
                setNotice({ type: 'info', text: 'Payment cancelled. You have not been charged.' })
            } else if (result.status === 'failed') {
                setNotice({ type: 'error', text: `${result.message} You have not been charged.` })
            } else {
                const verified = (await verifyProPayment(result.response)).data
                setInfo((current) => ({ ...current, plan: verified.plan, planExpiresAt: verified.planExpiresAt }))
                setNotice(null)
                toast('You’re on Flavour Pro', { type: 'success' })
            }
        } catch (err) {
            setNotice({ type: 'error', text: err.message || 'Something went wrong. If money left your account, contact us and we’ll sort it out.' })
        } finally {
            setPaying(false)
        }
    }

    const pro = info?.plan === 'pro'
    const until = pro && info.planExpiresAt ? new Date(info.planExpiresAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : ''

    return (
        <div className="flex h-dvh w-full flex-col overflow-hidden">
            <header className="flex min-h-[64px] shrink-0 items-center gap-3 border-b border-[var(--border)] px-4 py-3 sm:px-6 md:px-10">
                <MobileMenuButton />
                <div className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg xs:grid">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <h1 className="text-lg font-extrabold text-[var(--text-main)]">Flavour Pro</h1>
            </header>

            <div className="flex-1 overflow-y-auto overscroll-contain py-8 elegant-scrollbar">
                <div className="mx-auto w-full max-w-md px-4 sm:px-6">
                    <section className="premium-card p-6">
                        {pro ? (
                            <>
                                <p className="k-label flex items-center gap-1.5 text-[var(--brand)]"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Your plan</p>
                                <h2 className="text-2xl font-extrabold text-[var(--text-main)]">You’re on Pro</h2>
                                {until && <p className="mt-1 text-sm text-[var(--text-muted)]">Active until {until}.</p>}
                            </>
                        ) : (
                            <>
                                <p className="k-label">One month</p>
                                <h2 className="text-3xl font-extrabold text-[var(--text-main)]">
                                    {info?.offer ? money(info.offer.amount, info.offer.currency) : 'Flavour Pro'}
                                </h2>
                                <p className="mt-1 text-sm text-[var(--text-muted)]">One payment for {info?.offer?.days || 30} days. It does not renew by itself.</p>
                            </>
                        )}

                        <ul className="mt-5 space-y-2.5">
                            {PERKS.map((perk) => (
                                <li key={perk} className="flex items-start gap-2.5 text-sm text-[var(--text-main)]">
                                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[var(--brand)] text-black"><Check className="h-3 w-3 stroke-[3]" aria-hidden="true" /></span>
                                    {perk}
                                </li>
                            ))}
                        </ul>

                        <div className="mt-6">
                            {!mounted ? null : isGuest ? (
                                <Link href="/login" className="block rounded-xl bg-[var(--brand)] py-3 text-center text-sm font-bold text-black hover:bg-[var(--brand-hover)]">
                                    Sign in to get Pro
                                </Link>
                            ) : loadError ? (
                                <p role="alert" className="text-sm text-rose-400">{loadError}</p>
                            ) : !info ? (
                                <p className="flex items-center gap-2 text-sm text-[var(--text-muted)]"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading your plan…</p>
                            ) : !info.available ? (
                                <p className="text-sm text-[var(--text-muted)]">Payments aren’t set up yet.</p>
                            ) : (
                                <button
                                    type="button"
                                    onClick={pay}
                                    disabled={paying}
                                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] py-3 text-sm font-bold text-black transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-60"
                                >
                                    {paying && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                                    {paying ? 'Waiting for payment…' : pro ? `Add another month for ${money(info.offer.amount, info.offer.currency)}` : `Get Pro for ${money(info.offer.amount, info.offer.currency)}`}
                                </button>
                            )}
                            {notice && (
                                <p role={notice.type === 'error' ? 'alert' : 'status'} className={`mt-3 text-sm ${notice.type === 'error' ? 'text-rose-400' : 'text-[var(--text-muted)]'}`}>{notice.text}</p>
                            )}
                        </div>
                    </section>
                    <p className="mt-4 text-center text-[11px] text-[var(--text-muted)]">Payments are handled by Razorpay. We never see your card details.</p>
                </div>
            </div>
        </div>
    )
}
