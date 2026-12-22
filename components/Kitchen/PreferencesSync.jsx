"use client"

import { useEffect, useRef, useState } from 'react'
import { useGuestUser } from '@/context/GuestUserContext'
import { useKitchenData } from '@/context/KitchenDataContext'
import { getPreferences, savePreferences } from '@/utils/api'
import { tasteStatus } from '@/lib/kitchen/taste'

const SYNCED = ['diet', 'avoid', 'skill', 'units', 'maxCookTime', 'dailyCalorieGoal', 'family']
const pick = (s) => Object.fromEntries(SYNCED.filter((k) => s?.[k] !== undefined).map((k) => [k, s[k]]))

/**
 * Keeps a signed-in user's diet, allergies and family the same on every
 * device (and in the mobile app): the account's copy is loaded once when they
 * arrive, and later changes are saved back. Guests stay on this device only.
 *
 * Nothing is uploaded until the diet questionnaire has been answered, so an
 * account never stores "no allergies" that nobody said.
 */
export default function PreferencesSync() {
    const { userId, isGuest, mounted } = useGuestUser()
    const { hydrated, settings, updateSettings } = useKitchenData()
    const [loadedFor, setLoadedFor] = useState(null)
    const lastSent = useRef(null)

    const signedIn = mounted && hydrated && !isGuest && !!userId

    useEffect(() => {
        if (!signedIn || loadedFor === userId) return
        let alive = true
        getPreferences()
            .then((res) => {
                if (!alive) return
                const saved = res?.data?.preferences
                if (saved?.updatedAt) {
                    const patch = pick(saved)
                    lastSent.current = JSON.stringify(patch)
                    updateSettings({ ...patch, taste: { status: 'done', by: userId } })
                }
                setLoadedFor(userId)
            })
            // Offline or an expired session: keep working from this device.
            .catch(() => {})
        return () => {
            alive = false
        }
    }, [signedIn, userId, loadedFor, updateSettings])

    const answered = tasteStatus(settings, userId) === 'done'
    const current = JSON.stringify(pick(settings))

    useEffect(() => {
        if (!signedIn || loadedFor !== userId || !answered || current === lastSent.current) return
        const timer = setTimeout(() => {
            lastSent.current = current
            savePreferences(JSON.parse(current)).catch(() => {
                lastSent.current = null
            })
        }, 800)
        return () => clearTimeout(timer)
    }, [signedIn, userId, loadedFor, answered, current])

    return null
}
