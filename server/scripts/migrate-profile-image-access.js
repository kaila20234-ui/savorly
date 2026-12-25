import mongoose from 'mongoose'
import { v2 as cloudinary } from 'cloudinary'
import { connectDatabase } from '../db.js'
import { config } from '../config.js'
import { User } from '../models/User.js'

if (!config.cloudinaryCloudName || !config.cloudinaryApiKey || !config.cloudinaryApiSecret) {
  throw new Error('Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET before running this migration.')
}

cloudinary.config({
  cloud_name: config.cloudinaryCloudName,
  api_key: config.cloudinaryApiKey,
  api_secret: config.cloudinaryApiSecret,
  secure: true,
})

let securedCount = 0

try {
  await connectDatabase()
  const missingPublicIdCount = await User.countDocuments({
    profileImageUrl: { $type: 'string', $ne: '' },
    $or: [
      { profileImagePublicId: { $exists: false } },
      { profileImagePublicId: '' },
    ],
  })
  if (missingPublicIdCount > 0) {
    throw new Error('Some existing profile image URLs have no Cloudinary public ID. Review those records before continuing.')
  }

  const users = User.find({
    profileImageUrl: { $type: 'string', $ne: '' },
    profileImagePublicId: { $type: 'string', $ne: '' },
  }).select('+profileImageUrl +profileImagePublicId').cursor()

  for await (const user of users) {
    const oldPublicId = user.profileImagePublicId
    const authenticatedPublicId = `${oldPublicId}-authenticated`
    let securedAsset

    try {
      securedAsset = await cloudinary.uploader.rename(
        oldPublicId,
        authenticatedPublicId,
        {
          type: 'upload',
          to_type: 'authenticated',
          resource_type: 'image',
          invalidate: true,
        },
      )
    } catch (renameError) {
      try {
        securedAsset = await cloudinary.api.resource(authenticatedPublicId, {
          type: 'authenticated',
          resource_type: 'image',
        })
      } catch {
        throw renameError
      }
    }

    if (securedAsset.public_id !== authenticatedPublicId) {
      throw new Error('Cloudinary returned an unexpected profile image ID during migration.')
    }
    const update = await User.updateOne(
      { _id: user._id, profileImagePublicId: oldPublicId },
      {
        $set: { profileImagePublicId: authenticatedPublicId, hasProfileImage: true },
        $unset: { profileImageUrl: 1 },
      },
    )
    if (update.modifiedCount !== 1) {
      throw new Error('A profile image changed during migration. Re-run the migration after reviewing the affected account.')
    }
    securedCount += 1
  }

  console.log(`Secured ${securedCount} existing Cloudinary profile image(s).`)
} finally {
  await mongoose.disconnect()
}
