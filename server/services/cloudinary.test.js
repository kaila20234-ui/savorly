import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.JWT_SECRET ||= 'test-jwt-secret-that-is-at-least-32-characters'
process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud'
process.env.CLOUDINARY_API_KEY = 'test-api-key'
process.env.CLOUDINARY_API_SECRET = 'test-api-secret'

const { downloadAuthenticatedImage } = await import('./cloudinary.js')

test('downloads profile images only through short-lived authenticated Cloudinary URLs', async () => {
  const originalFetch = globalThis.fetch
  let requestedUrl
  let requestOptions
  globalThis.fetch = async (url, options) => {
    requestedUrl = new URL(url)
    requestOptions = options
    return new Response(Buffer.from('private-image'), { status: 200 })
  }

  try {
    const image = await downloadAuthenticatedImage('savorly/profiles/user-test')

    assert.equal(image.toString(), 'private-image')
    assert.equal(requestedUrl.pathname, '/v1_1/test-cloud/image/download')
    assert.equal(requestedUrl.searchParams.get('type'), 'authenticated')
    assert.equal(requestedUrl.searchParams.get('public_id'), 'savorly/profiles/user-test')
    assert.ok(Number(requestedUrl.searchParams.get('expires_at')) > Math.floor(Date.now() / 1000))
    assert.ok(requestOptions.signal)
  } finally {
    globalThis.fetch = originalFetch
  }
})
