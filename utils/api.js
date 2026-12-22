import { KEYS, readJSON } from '@/lib/store/local'

const API_BASE_URL = typeof window !== 'undefined'
    ? '/api'
    : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api');

const AUTH_KEYS = ['token', 'userId', 'username', 'userEmail'];

const triggerAuthChanged = () => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('flavour:auth-changed'));
};

export const clearAuthStorage = () => {
    if (typeof window === 'undefined') return;
    try {
        AUTH_KEYS.forEach((k) => localStorage.removeItem(k));
    } catch {
        // ignore storage errors
    }
    triggerAuthChanged();
};

const isUserAuth = () => typeof window !== 'undefined' && localStorage.getItem('authType') === 'user';

const triggerSessionExpired = () => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('flavour:session-expired'));
};

// Google sign-in lives in the NextAuth cookie, not in localStorage
const hasActiveNextAuthSession = async () => {
    try {
        const res = await fetch('/api/auth/session', { cache: 'no-store' });
        if (!res.ok) return false;
        const data = await res.json();
        return !!data?.user;
    } catch {
        return false;
    }
};

let pendingExpiryCheck = null;

// Called when the server rejects us or the local token runs out. Only shows the
// "session expired" popup if the user really has no valid session left.
const handleAuthFailure = (rejectedToken) => {
    if (typeof window === 'undefined' || !isUserAuth()) return;
    if (pendingExpiryCheck) return pendingExpiryCheck;

    pendingExpiryCheck = (async () => {
        if (await hasActiveNextAuthSession()) {
            // Still signed in with Google; just drop the stale email token so it isn't reused
            if (rejectedToken && localStorage.getItem('token') === rejectedToken) {
                localStorage.removeItem('token');
            }
            return;
        }
        // A new login may have happened while we were checking
        if (rejectedToken && localStorage.getItem('token') !== rejectedToken) return;
        triggerSessionExpired();
    })().finally(() => {
        pendingExpiryCheck = null;
    });

    return pendingExpiryCheck;
};

/**
 * fetch wrapper. Errors carry `status` and the parsed body as `data`, so
 * callers can branch on structured codes (e.g. GUEST_LIMIT) instead of
 * matching message strings.
 */
const apiCall = async (endpoint, options = {}) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    if (token) headers.Authorization = `Bearer ${token}`;

    let response;
    try {
        response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
    } catch (error) {
        console.error(`API call error [${endpoint}]:`, error);
        throw new Error('Can’t reach the server. Check your connection and try again.');
    }

    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const data = isJson ? await response.json().catch(() => null) : null;
    const isAuthLoginOrSignup = endpoint.startsWith('/auth/login') || endpoint.startsWith('/auth/signup');

    if (response.status === 401 && !isAuthLoginOrSignup) handleAuthFailure(token);

    if (!response.ok) {
        const error = new Error(data?.message || (response.status === 401 ? 'Unauthorized' : `Request failed (${response.status})`));
        error.status = response.status;
        error.data = data;
        if (response.status >= 500) console.error(`API call error [${endpoint}]:`, error.message);
        throw error;
    }

    return data ?? { success: true };
};

/* ── Auth ─────────────────────────────────────────────────── */

/** Step 1 of sign-up: emails a 6-digit code (→ { otpRequired, email, resendInSec, ... }). */
export const signupUser = (userData) =>
    apiCall('/auth/signup', { method: 'POST', body: JSON.stringify(userData) });

/** Step 2 of sign-up: check the code; on success returns { data: { token, ... } } like login. */
export const verifySignupOtp = ({ email, code }) =>
    apiCall('/auth/signup/verify', { method: 'POST', body: JSON.stringify({ email, code }) });

export const resendSignupOtp = (email) =>
    apiCall('/auth/signup/resend', { method: 'POST', body: JSON.stringify({ email }) });

/* Forgot password: email a code → trade the code for a reset token → set the new password. */

/** Step 1: emails a 6-digit code (→ { otpRequired, email, resendInSec, ... }). */
export const requestPasswordReset = (email) =>
    apiCall('/auth/password/forgot', { method: 'POST', body: JSON.stringify({ email }) });

export const resendPasswordResetOtp = (email) =>
    apiCall('/auth/password/resend', { method: 'POST', body: JSON.stringify({ email }) });

/** Step 2: check the code (→ { resetToken, expiresInSec }). */
export const verifyPasswordResetOtp = ({ email, code }) =>
    apiCall('/auth/password/verify', { method: 'POST', body: JSON.stringify({ email, code }) });

/** Step 3: set the new password; on success returns { data: { token, ... } } like login. */
export const resetPassword = ({ email, resetToken, password }) =>
    apiCall('/auth/password/reset', { method: 'POST', body: JSON.stringify({ email, resetToken, password }) });

export const loginUser = (credentials) =>
    apiCall('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ emailOrUsername: credentials.email, password: credentials.password }),
    });

export const getCurrentUser = () => apiCall('/auth/me', { method: 'GET' });

/** A real photo for a dish (→ { url } or { url: null, reason }). See app/api/recipes/photo. */
export const getRecipePhoto = (name) =>
    apiCall(`/recipes/photo?name=${encodeURIComponent(name)}`, { method: 'GET' });

export const updateUserProfile = (profileData) =>
    apiCall('/users/profile', { method: 'PUT', body: JSON.stringify(profileData) });

/** Kitchen preferences stored on the account (→ { data: { preferences, targets } }). */
export const getPreferences = () => apiCall('/users/preferences', { method: 'GET' });

export const savePreferences = (preferences) =>
    apiCall('/users/preferences', { method: 'PUT', body: JSON.stringify(preferences) });

/* ── Pro plan (Razorpay) ──────────────────────────────────── */

/** The caller's plan and the offer (→ { data: { plan, planExpiresAt, offer, available } }). */
export const getPlan = () => apiCall('/payments/order', { method: 'GET' });

/** Starts a purchase (→ { data: { orderId, amount, currency, keyId, name, description, prefill } }). */
export const createProOrder = () => apiCall('/payments/order', { method: 'POST' });

/** Sends what Razorpay Checkout returned; the account turns Pro only if it checks out. */
export const verifyProPayment = (response) =>
    apiCall('/payments/verify', { method: 'POST', body: JSON.stringify(response) });

export const saveUserData = (data) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem('token', data.token);
    localStorage.setItem('userId', data._id);
    localStorage.setItem('username', data.username);
    localStorage.setItem('userEmail', data.email);
    localStorage.setItem('authType', 'user');
    triggerAuthChanged();
};

export const getUserData = () => {
    if (typeof window === 'undefined') return null;
    return {
        token: localStorage.getItem('token'),
        userId: localStorage.getItem('userId'),
        username: localStorage.getItem('username'),
        email: localStorage.getItem('userEmail'),
    };
};

export const clearUserData = () => {
    if (typeof window === 'undefined') return;
    AUTH_KEYS.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem('authType', 'guest');
    triggerAuthChanged();
};

export const isAuthenticated = () => typeof window !== 'undefined' && !!localStorage.getItem('token');

export const getAuthType = () => (typeof window === 'undefined' ? null : localStorage.getItem('authType'));

/* ── Recipes (server copy, signed-in users) ───────────────── */

export const createRecipe = (recipeData) =>
    apiCall('/recipes', { method: 'POST', body: JSON.stringify(recipeData) });

export const getUserRecipes = () => apiCall('/recipes', { method: 'GET' });

export const getRecipeById = (recipeId) => apiCall(`/recipes/${recipeId}`, { method: 'GET' });

export const deleteRecipe = (recipeId) => apiCall(`/recipes/${recipeId}`, { method: 'DELETE' });

/* ── AI ───────────────────────────────────────────────────── */

// Diet, allergies, skill and units from Settings ride along with every AI
// call, so a vegan never gets offered carbonara whichever feature they use.
const preferences = () => {
    const s = readJSON(KEYS.settings, null);
    if (!s) return undefined;
    return { diet: s.diet, avoid: s.avoid, skill: s.skill, units: s.units, maxCookTime: s.maxCookTime, calorieGoal: s.dailyCalorieGoal, family: s.family };
};

/**
 * @param {string} message
 * @param {Array}  history  [{ role, content }]
 * @param {{ mode?: 'chat'|'estimate'|'plan', portion?: string }} options
 */
export const sendChatMessage = (message, history = [], options = {}) =>
    apiCall('/chat', {
        method: 'POST',
        body: JSON.stringify({ message, history, mode: options.mode || 'chat', portion: options.portion, preferences: preferences() }),
    });

/**
 * Plan breakfast/lunch/dinner for several days from the vegetables on hand.
 * @param {{ vegetables: string[], staples: string[], days: string[] }} plan
 */
export const planWeekFromVegetables = ({ vegetables, staples, days }) =>
    apiCall('/chat/plan-week', {
        method: 'POST',
        body: JSON.stringify({ vegetables, staples, days, preferences: preferences() }),
    });

export const generateRecipe = (ingredients) =>
    apiCall('/chat/generate-recipe', {
        method: 'POST',
        body: JSON.stringify({ ingredients, preferences: preferences() }),
    });

/* ── Token expiry ─────────────────────────────────────────── */

// Decode JWT payload and return milliseconds until expiry (or null)
export const getTokenExpiryMs = (token) => {
    try {
        if (!token) return null;
        const parts = token.split('.');
        if (parts.length < 2) return null;
        let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        while (b64.length % 4 !== 0) b64 += '=';
        const obj = JSON.parse(atob(b64));
        return obj.exp ? obj.exp * 1000 - Date.now() : null;
    } catch {
        return null;
    }
};

// Schedule automatic logout when token expires. Stores timer id on window to allow clearing.
export const scheduleAutoLogout = (opts = { redirectTo: '/login' }) => {
    if (typeof window === 'undefined') return;
    try {
        if (window.__flavour_logout_timer) {
            clearTimeout(window.__flavour_logout_timer);
            window.__flavour_logout_timer = null;
        }

        const token = localStorage.getItem('token');
        if (!token) return;
        const ms = getTokenExpiryMs(token);
        if (ms === null) return;

        if (ms <= 0) {
            handleAuthFailure(token);
            return;
        }

        // Re-check on fire since the token may have been replaced, and cap it
        // because setTimeout overflows past ~24.8 days.
        const timeout = Math.min(Math.max(1000, ms + 500), 2147483647);
        window.__flavour_logout_timer = setTimeout(() => {
            window.__flavour_logout_timer = null;
            scheduleAutoLogout(opts);
        }, timeout);
    } catch {
        // ignore
    }
};
