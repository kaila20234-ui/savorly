import sharp from 'sharp'
import { AppError } from './errors.js'

export const MAX_PROFILE_IMAGE_BYTES = 5 * 1024 * 1024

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

export async function normalizeProfileImage(buffer, extension, contentType) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError(400, 'Choose a non-empty image file.')
  }
  if (buffer.length > MAX_PROFILE_IMAGE_BYTES) {
    throw new AppError(413, 'Profile photos must be 5 MB or smaller.')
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
      .resize(512, 512, { fit: 'cover', position: 'attention', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer()
  } catch {
    throw new AppError(400, 'The selected image could not be processed.')
  }
}
