import mongoose from 'mongoose';
import {
  ACTIVE_TICKET_STATUSES,
  TICKET_SOURCES,
  TICKET_STATUSES,
} from '../constants/domain.js';

function isPositiveInteger(value) {
  return Number.isInteger(value) && value >= 1;
}

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true,
      enum: TICKET_STATUSES,
    },
    timestamp: {
      type: Date,
      required: true,
    },
  },
  { _id: false }
);

const ticketSchema = new mongoose.Schema(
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
    dailyQueueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DailyQueue',
      required: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    normalizedName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    mobileNumber: {
      type: String,
      required: true,
      trim: true,
    },
    tokenNumber: {
      type: Number,
      required: true,
      validate: {
        validator: isPositiveInteger,
        message: 'tokenNumber must be a positive integer',
      },
    },
    tokenLabel: {
      type: String,
      required: true,
      trim: true,
    },
    queueSequence: {
      type: Number,
      required: true,
      validate: {
        validator: isPositiveInteger,
        message: 'queueSequence must be a positive integer',
      },
    },
    status: {
      type: String,
      required: true,
      enum: TICKET_STATUSES,
      default: 'WAITING',
    },
    source: {
      type: String,
      required: true,
      enum: TICKET_SOURCES,
    },
    joinedAt: {
      type: Date,
      required: true,
    },
    firstCalledAt: {
      type: Date,
      default: null,
    },
    calledAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
  },
  {
    collection: 'tickets',
    timestamps: true,
    autoIndex: false,
    autoCreate: false,
  }
);

ticketSchema.index({ dailyQueueId: 1, tokenNumber: 1 }, { unique: true });
ticketSchema.index({ dailyQueueId: 1, status: 1, queueSequence: 1 });
ticketSchema.index(
  { dailyQueueId: 1, normalizedName: 1, mobileNumber: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_TICKET_STATUSES },
    },
  }
);
ticketSchema.index({
  businessId: 1,
  normalizedName: 1,
  mobileNumber: 1,
  joinedAt: 1,
});
ticketSchema.index({ businessId: 1, joinedAt: 1 });

export const Ticket =
  mongoose.models.Ticket || mongoose.model('Ticket', ticketSchema);
