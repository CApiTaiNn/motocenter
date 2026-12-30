import type { IRide } from '../types/ride'
import { model, Schema } from 'mongoose'
import { stripInternalFields } from '../utils/serialize'

const rideSchema = new Schema({
  title: {
    type: String,
    maxlength: 120,
    required: true
  },
  description: {
    type: String,
    maxlength: 2000
  },
  color: {
    type: String,
    required: true
  },
  geom: {
    type: {
      type: String,
      enum: ['FeatureCollection'],
      required: true,
      default: 'FeatureCollection'
    },
    features: [
      {
        type: {
          type: String,
          enum: ['Feature'],
          required: true
        },
        properties: {
          type: Schema.Types.Mixed,
          default: {}
        },
        geometry: {
          type: {
            type: String,
            enum: ['LineString', 'Point', 'Polygon'],
            required: true
          },
          coordinates: {
            type: Schema.Types.Mixed,
            required: true
          }
        }
      }
    ]
  },
  duration: {
    type: Number,
    required: true
  },
  distance: {
    type: Number,
    required: true
  },
  start_town: {
    type: String,
    maxlength: 120,
    required: true
  },
  end_town: {
    type: String,
    maxlength: 120,
    required: true
  },
  ride_type: {
    type: String,
    maxlength: 120,
    required: true
  },
  like: {
    type: Number,
    default: 0
  },
  liked_id: {
    type: [String],
    default: []
  },
  image_link: {
    type: String,
    maxlength: 2048,
    required: true
  },
  user_id: {
    type: String,
    required: true
  },
  is_event: {
    type: Boolean,
    default: false
  },
  // `required` (unlike a custom validator) also fires when the field is
  // absent, and rejects '' for strings — events must carry a date and hour.
  date_event: {
    type: String,
    maxlength: 40,
    required: [
      function (this: { is_event?: boolean }) {
        return this.is_event === true
      },
      "La date de l'événement est requise lorsque c'est un événement."
    ]
  },
  hour_event: {
    type: String,
    maxlength: 40,
    required: [
      function (this: { is_event?: boolean }) {
        return this.is_event === true
      },
      "L'heure de l'événement est requise lorsque c'est un événement."
    ]
  },
  participating_user: {
    type: [Schema.Types.ObjectId],
    ref: 'User',
    default: []
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, { toJSON: stripInternalFields })

// createdAt: default list sort + the /count month-range queries.
rideSchema.index({ createdAt: -1 })

export default model<IRide>('Ride', rideSchema)
