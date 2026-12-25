import assert from 'node:assert/strict'
import { test } from 'node:test'
import sharp from 'sharp'
import { AppError } from './errors.js'
import {
  MAX_PROFILE_IMAGE_BYTES,
  normalizeListingImage,
  normalizeProfileImage,
  normalizeStoreCoverImage,
} from './profile-image.js'

async function createPng(width = 20, height = 20) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 60, g: 100, b: 70 },
    },
  }).png().toBuffer()
}

test('normalizes a valid image to metadata-free WebP', async () => {
  const output = await normalizeProfileImage(await createPng(), '.png', 'image/png')
  const metadata = await sharp(output).metadata()

  assert.equal(metadata.format, 'webp')
  assert.equal(metadata.width, 20)
  assert.equal(metadata.height, 20)
})

test('resizes menu and store cover photos to their delivery dimensions', async () => {
  const png = await createPng(2000, 1000)
  const menuMetadata = await sharp(await normalizeListingImage(png, '.png', 'image/png')).metadata()
  const coverMetadata = await sharp(await normalizeStoreCoverImage(png, '.png', 'image/png')).metadata()

  assert.deepEqual([menuMetadata.width, menuMetadata.height], [1200, 600])
  assert.deepEqual([coverMetadata.width, coverMetadata.height], [1600, 700])
})

test('strips orientation metadata and rejects oversized dimensions', async () => {
  const jpegWithOrientation = await sharp({
    create: {
      width: 20,
      height: 20,
      channels: 3,
      background: { r: 60, g: 100, b: 70 },
    },
  }).withMetadata({ orientation: 6 }).jpeg().toBuffer()
  const output = await normalizeProfileImage(jpegWithOrientation, '.jpg', 'image/jpeg')
  assert.equal((await sharp(output).metadata()).orientation, undefined)

  await assert.rejects(
    normalizeProfileImage(await createPng(6001, 1), '.png', 'image/png'),
    (error) => error instanceof AppError && error.status === 400,
  )
})

test('rejects mismatched extensions and content types', async () => {
  await assert.rejects(
    normalizeProfileImage(await createPng(), '.jpg', 'image/jpeg'),
    (error) => error instanceof AppError && error.status === 400,
  )
})

test('rejects unsupported image formats and malformed image data', async () => {
  await assert.rejects(
    normalizeProfileImage(Buffer.from('<svg></svg>'), '.svg', 'image/svg+xml'),
    (error) => error instanceof AppError && error.status === 400,
  )
  await assert.rejects(
    normalizeProfileImage(Buffer.from('not an image'), '.png', 'image/png'),
    (error) => error instanceof AppError && error.status === 400,
  )
})

test('rejects files larger than the upload limit', async () => {
  await assert.rejects(
    normalizeProfileImage(Buffer.alloc(MAX_PROFILE_IMAGE_BYTES + 1), '.png', 'image/png'),
    (error) => error instanceof AppError && error.status === 413,
  )
})
