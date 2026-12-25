import sharp from 'sharp'
import { AppError } from './errors.js'

export const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024
export const MAX_PROFILE_IMAGE_BYTES = MAX_IMAGE_UPLOAD_BYTES

const imageTypes = {
  '.jpg': { contentType: 'image/jpeg', format: 'jpeg' },
  '.jpeg': { contentType: 'image/jpeg', format: 'jpeg' },
  '.png': { contentType: 'image/png', format: 'png' },
  '.webp': { contentType: 'image/webp', format: 'webp' },
}

const sharpOptions = {
  failOn: 'warning',
  limitInputPixels: 20_000_000,
  sequentialRead: true,
}

async function normalizeImage(buffer, extension, contentType, { width, height, fit }) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError(400, 'Choose a non-empty image file.')
  }
  if (buffer.length > MAX_IMAGE_UPLOAD_BYTES) {
    throw new AppError(413, 'Images must be 4 MB or smaller.')
  }

  const allowedType = Object.hasOwn(imageTypes, extension) ? imageTypes[extension] : null
  if (!allowedType || contentType !== allowedType.contentType) {
    throw new AppError(400, 'Choose a JPG, PNG, or WebP image file.')
  }

  let metadata
  try {
    metadata = await sharp(buffer, sharpOptions).metadata()
  } catch {
    throw new AppError(400, 'The selected file is not a valid image.')
  }

  if (
    metadata.format !== allowedType.format
    || !metadata.width
    || !metadata.height
    || metadata.width > 6000
    || metadata.height > 6000
    || metadata.width * metadata.height > 20_000_000
    || (metadata.pages || 1) > 1
  ) {
    throw new AppError(400, 'Use a still JPG, PNG, or WebP image no larger than 20 megapixels.')
  }

  try {
    return await sharp(buffer, sharpOptions)
      .rotate()
      .resize(width, height, { fit, position: 'attention', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer()
  } catch {
    throw new AppError(400, 'The selected image could not be processed.')
  }
}

export function normalizeProfileImage(buffer, extension, contentType) {
  return normalizeImage(buffer, extension, contentType, { width: 512, height: 512, fit: 'cover' })
}

export function normalizeListingImage(buffer, extension, contentType) {
  return normalizeImage(buffer, extension, contentType, { width: 1200, height: 1200, fit: 'inside' })
}

export function normalizeStoreCoverImage(buffer, extension, contentType) {
  return normalizeImage(buffer, extension, contentType, { width: 1600, height: 700, fit: 'cover' })
}
