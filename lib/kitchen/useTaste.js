"use client"

import { useCallback, useEffect } from 'react'
import { useGuestUser } from '@/context/GuestUserContext'
import { useKitchenData } from '@/context/KitchenDataContext'
import { isOthersTaste, tasteStatus } from '@/lib/kitchen/taste'

export const OPEN_TASTE_EVENT = 'flavour:taste-open'

/** Reopens the questionnaire to change the answers. */
export const openTasteQuiz = () => window.dispatchEvent(new CustomEvent(OPEN_TASTE_EVENT))

/** `status` is null until we know who this is, so nobody is asked by mistake. */
export function useTaste() {
    const { userId, mounted } = useGuestUser()
    const { hydrated, settings, updateSettings } = useKitchenData()

    const status = hydrated && mounted ? tasteStatus(settings, userId) : null
    const by = settings.taste?.by

    const mark = useCallback((next) => updateSettings({ taste: { status: next, by: userId || 'guest' } }), [updateSettings, userId])

    // A guest's answers become the account's once they sign in.
    useEffect(() => {
        if (userId && by !== userId && (status === 'done' || status === 'skipped')) mark(status)
    }, [userId, by, status, mark])

    return { status, mark, others: isOthersTaste(settings, userId) }
}
