import mongoose from 'mongoose';
import { BUSINESS_CATEGORIES } from '../constants/domain.js';

const businessSchema = new mongoose.Schema(
  {
    owner: {
      name: {
        type: String,
        required: true,
        trim: true,
      },
      email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
      },
      mobile: {
        type: String,
        required: true,
        trim: true,
      },
      passwordHash: {
        type: String,
        required: true,
        select: false,
      },
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    category: {
      type: String,
      required: true,
      enum: BUSINESS_CATEGORIES,
    },
    description: {
      type: String,
      trim: true,
      default: null,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    locality: {
      type: String,
      required: true,
      trim: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    logoUrl: {
      type: String,
      trim: true,
      default: null,
    },
    contactNumber: {
      type: String,
      trim: true,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    collection: 'businesses',
    timestamps: true,
    autoIndex: false,
    autoCreate: false,
  }
);

businessSchema.index({ 'owner.email': 1 }, { unique: true });
businessSchema.index({ slug: 1 }, { unique: true });
businessSchema.index({ category: 1 });
businessSchema.index({ city: 1, locality: 1 });

export const Business =
  mongoose.models.Business || mongoose.model('Business', businessSchema);
