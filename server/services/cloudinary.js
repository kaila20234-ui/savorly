import { v2 as cloudinary } from 'cloudinary'
import { AppError } from '../lib/errors.js'
import { config } from '../config.js'

function getCloudinary() {
  if (!config.cloudinaryCloudName || !config.cloudinaryApiKey || !config.cloudinaryApiSecret) {
    throw new AppError(503, 'Image uploads are temporarily unavailable. Please try again later.')
  }
  cloudinary.config({
    cloud_name: config.cloudinaryCloudName,
    api_key: config.cloudinaryApiKey,
    api_secret: config.cloudinaryApiSecret,
    secure: true,
  })
  return cloudinary
}

export function uploadImage(buffer, { folder, publicId, deliveryType = 'upload' }) {
  const client = getCloudinary()
  return new Promise((resolve, reject) => {
    client.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        overwrite: true,
        resource_type: 'image',
        type: deliveryType,
        format: 'webp',
      },
      (error, result) => {
        if (error) {
          console.error('Cloudinary image upload failed.', error.message)
          reject(new AppError(502, 'The image could not be uploaded. Please try again.'))
          return
        }
        if (!result?.secure_url || !result.public_id) {
          reject(new AppError(502, 'Cloudinary did not return a valid image URL.'))
          return
        }
        resolve({ secureUrl: result.secure_url, publicId: result.public_id })
      },
    ).end(buffer)
  })
}

export async function downloadAuthenticatedImage(publicId) {
  const client = getCloudinary()
  const signedUrl = client.utils.private_download_url(publicId, 'webp', {
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + 60,
    resource_type: 'image',
  })
  let response
  try {
    response = await fetch(signedUrl, { signal: AbortSignal.timeout(10_000) })
  } catch (error) {
    console.error('Cloudinary authenticated image download failed.', error.message)
    throw new AppError(502, 'The profile photo could not be loaded. Please try again.')
  }
  if (!response.ok) {
    console.error(`Cloudinary authenticated image download failed with HTTP ${response.status}.`)
    throw new AppError(502, 'The profile photo could not be loaded. Please try again.')
  }
  let image
  try {
    image = Buffer.from(await response.arrayBuffer())
  } catch (error) {
    console.error('Cloudinary authenticated image response could not be read.', error.message)
    throw new AppError(502, 'The profile photo could not be loaded. Please try again.')
  }
  if (image.length === 0 || image.length > 4 * 1024 * 1024) {
    console.error('Cloudinary returned an invalid profile image size.')
    throw new AppError(502, 'The profile photo could not be loaded. Please try again.')
  }
  return image
}

export async function deleteImage(publicId, deliveryType = 'upload') {
  const result = await getCloudinary().uploader.destroy(publicId, {
    invalidate: true,
    resource_type: 'image',
    type: deliveryType,
  })
  if (!['ok', 'not found'].includes(result.result)) {
    throw new AppError(502, 'The image could not be removed from Cloudinary. Please try again.')
  }
}
