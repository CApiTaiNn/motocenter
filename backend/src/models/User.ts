import type { IUser } from '../types/user'
import { Schema, model } from 'mongoose'
import { stripInternalFields } from '../utils/serialize'

const userSchema = new Schema(
  {
    firstname: {
      type: String,
      maxlength: 50,
      required: true
    },
    lastname: {
      type: String,
      maxlength: 50,
      required: true
    },
    pseudo: {
      type: String,
      maxlength: 30,
      required: true
    },
    email: {
      type: String,
      maxlength: 254,
      required: true,
      unique: true
    },
    isAdmin: {
      type: Boolean,
      default: false
    },
    password: {
      type: String,
      // Social accounts (Google) have no password; only local accounts need one.
      required: function (this: { provider?: string }) {
        return this.provider !== 'google'
      },
      select: false
    },
    // How the account signs in. 'google' users authenticate via an ID token and
    // have no password; providerId is the Google account id (the token `sub`).
    provider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local'
    },
    providerId: {
      type: String,
      select: false
    },
    ridingStartYear: {
      type: Number
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    userType: {
      type: String,
      enum: ['beginner', 'confirmed', 'expert', 'other'],
      default: 'beginner'
    },
    idMoto: {
      type: String
    },
    image: {
      type: String,
      maxlength: 2048
    },
    // Not select:false — the frontend shows the verified state to the user.
    emailVerified: {
      type: Boolean,
      default: false
    },
    // Session revocation counter. Stripped from JSON (see serialize.ts) but
    // always loaded, so the auth middleware can compare it on every request.
    tokenVersion: {
      type: Number,
      default: 0
    },
    // One-time tokens: stored hashed, never returned to any client.
    emailVerificationToken: {
      type: String,
      select: false
    },
    emailVerificationExpires: {
      type: Date,
      select: false
    },
    passwordResetToken: {
      type: String,
      select: false
    },
    passwordResetExpires: {
      type: Date,
      select: false
    }
  },
  { timestamps: true, toJSON: stripInternalFields }
)

// createdAt: signup counts + monthly stats range queries.
userSchema.index({ createdAt: -1 })
// pseudo is the public display identity: unique at the DB level so a race
// between two check-then-write requests can't create duplicates. Routes still
// pre-check to return a friendly 409 before hitting the index.
userSchema.index({ pseudo: 1 }, { unique: true })

export default model<IUser>('User', userSchema)
