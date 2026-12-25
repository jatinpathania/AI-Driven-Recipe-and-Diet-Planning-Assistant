import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { test } from 'node:test'
import jwt from 'jsonwebtoken'
import { verifyGoogleIdToken } from '../lib/auth/googleToken.js'

// Google's certificate endpoint is replaced by a key pair made here, so the
// checks run offline: jsonwebtoken accepts a public key where Google serves a certificate.
const google = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
const stranger = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
const publicPem = google.publicKey.export({ type: 'spki', format: 'pem' })

globalThis.fetch = async () =>
    new Response(JSON.stringify({ 'key-1': publicPem }), { headers: { 'cache-control': 'public, max-age=3600' } })

const CLIENT_ID = 'our-app.apps.googleusercontent.com'
process.env.GOOGLE_CLIENT_ID = CLIENT_ID
delete process.env.GOOGLE_EXTRA_CLIENT_IDS

const sign = (claims = {}, { key = google.privateKey, kid = 'key-1', expiresIn = '1h' } = {}) =>
    jwt.sign(
        { iss: 'https://accounts.google.com', aud: CLIENT_ID, sub: '123', email: 'Jane@Example.com', email_verified: true, name: 'Jane Doe', ...claims },
        key,
        { algorithm: 'RS256', keyid: kid, expiresIn }
    )

test('a token Google issued for this app is accepted', async () => {
    const user = await verifyGoogleIdToken(sign())
    assert.deepEqual(user, { email: 'jane@example.com', name: 'Jane Doe', picture: '', sub: '123' })
})

test('a token issued for another app is refused', async () => {
    assert.equal(await verifyGoogleIdToken(sign({ aud: 'someone-else.apps.googleusercontent.com' })), null)
})

test('a token not signed by Google is refused', async () => {
    assert.equal(await verifyGoogleIdToken(sign({}, { key: stranger.privateKey })), null)
})

test('an unsigned token is refused', async () => {
    const forged = jwt.sign({ iss: 'accounts.google.com', aud: CLIENT_ID, email: 'jane@example.com', email_verified: true }, '', { algorithm: 'none', keyid: 'key-1' })
    assert.equal(await verifyGoogleIdToken(forged), null)
})

test('an expired token is refused', async () => {
    assert.equal(await verifyGoogleIdToken(sign({}, { expiresIn: -10 })), null)
})

test('a token from another issuer is refused', async () => {
    assert.equal(await verifyGoogleIdToken(sign({ iss: 'https://evil.example' })), null)
})

test('an unverified email is refused', async () => {
    assert.equal(await verifyGoogleIdToken(sign({ email_verified: false })), null)
})

test('an unknown signing key is refused', async () => {
    assert.equal(await verifyGoogleIdToken(sign({}, { kid: 'key-2' })), null)
})

test('extra client ids are accepted when listed', async () => {
    process.env.GOOGLE_EXTRA_CLIENT_IDS = 'ios-app.apps.googleusercontent.com'
    assert.ok(await verifyGoogleIdToken(sign({ aud: 'ios-app.apps.googleusercontent.com' })))
    delete process.env.GOOGLE_EXTRA_CLIENT_IDS
})

test('garbage is refused without throwing', async () => {
    assert.equal(await verifyGoogleIdToken('not-a-token'), null)
    assert.equal(await verifyGoogleIdToken(undefined), null)
})
