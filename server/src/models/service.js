import mongoose from 'mongoose';
import { SERVICE_STATUSES } from '../constants/domain.js';

const HH_MM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const TOKEN_PREFIX_REGEX = /^[A-Z]{1,3}$/;

function isPositiveInteger(value) {
  return Number.isInteger(value) && value >= 1;
}

function isNullablePositiveInteger(value) {
  return value === null || isPositiveInteger(value);
}

const serviceSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: null,
    },
    tokenPrefix: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: [TOKEN_PREFIX_REGEX, 'tokenPrefix must be 1 to 3 uppercase letters'],
    },
    averageServiceDuration: {
      type: Number,
      required: true,
      validate: {
        validator: isPositiveInteger,
        message: 'averageServiceDuration must be a positive integer',
      },
    },
    openingTime: {
      type: String,
      required: true,
      match: [HH_MM_REGEX, 'openingTime must be in HH:mm format'],
    },
    closingTime: {
      type: String,
      required: true,
      match: [HH_MM_REGEX, 'closingTime must be in HH:mm format'],
      validate: {
        validator(value) {
          return typeof this.openingTime !== 'string' || value > this.openingTime;
        },
        message: 'closingTime must be later than openingTime',
      },
    },
    maxQueueCapacity: {
      type: Number,
      default: null,
      validate: {
        validator: isNullablePositiveInteger,
        message: 'maxQueueCapacity must be a positive integer or null',
      },
    },
    dailyTokenLimit: {
      type: Number,
      default: null,
      validate: {
        validator: isNullablePositiveInteger,
        message: 'dailyTokenLimit must be a positive integer or null',
      },
    },
    status: {
      type: String,
      required: true,
      enum: SERVICE_STATUSES,
      default: 'OPEN',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    collection: 'services',
    timestamps: true,
    autoIndex: false,
    autoCreate: false,
  }
);

serviceSchema.index({ businessId: 1 });
serviceSchema.index({ businessId: 1, tokenPrefix: 1 }, { unique: true });

export const Service =
  mongoose.models.Service || mongoose.model('Service', serviceSchema);
