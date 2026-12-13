import mongoose from 'mongoose';

const IST_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

const dailyQueueSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    date: {
      type: String,
      required: true,
      match: [IST_DATE_REGEX, 'date must be in YYYY-MM-DD format'],
    },
    lastTokenNumber: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: isNonNegativeInteger,
        message: 'lastTokenNumber must be a non-negative integer',
      },
    },
    lastQueuePosition: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: isNonNegativeInteger,
        message: 'lastQueuePosition must be a non-negative integer',
      },
    },
    activeCount: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: isNonNegativeInteger,
        message: 'activeCount must be a non-negative integer',
      },
    },
    currentServingTicketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      default: null,
    },
  },
  {
    collection: 'dailyQueues',
    timestamps: true,
    autoIndex: false,
    autoCreate: false,
  }
);

dailyQueueSchema.index({ serviceId: 1, date: 1 }, { unique: true });
dailyQueueSchema.index({ businessId: 1, date: 1 });

export const DailyQueue =
  mongoose.models.DailyQueue || mongoose.model('DailyQueue', dailyQueueSchema);
