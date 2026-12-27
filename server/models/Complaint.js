import mongoose from 'mongoose';

const complaintSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    requesterEmail: { type: String, trim: true, lowercase: true, default: '' },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', default: null },
    type: {
      type: String,
      enum: ['COMPLAINT', 'PASSWORD_RESET_REQUEST', 'OTHER'],
      default: 'COMPLAINT',
    },
    subject: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ['OPEN', 'IN_REVIEW', 'RESOLVED', 'REJECTED'],
      default: 'OPEN',
      index: true,
    },
    adminNote: { type: String, trim: true, maxlength: 600, default: '' },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Complaint = mongoose.model('Complaint', complaintSchema);
