import mongoose from 'mongoose';

export const APPROVAL_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

const shopSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    shopName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    slug: { type: String, trim: true, lowercase: true, index: true },
    description: { type: String, trim: true, maxlength: 600, default: '' },
    address: {
      line1: { type: String, trim: true, required: true },
      area: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        default: [77.6412, 12.9716],
      },
    },
    approvalStatus: {
      type: String,
      enum: Object.values(APPROVAL_STATUS),
      default: APPROVAL_STATUS.PENDING,
      index: true,
    },
    rejectionReason: { type: String, trim: true, default: '' },
    contactDetails: {
      phone: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, lowercase: true, default: '' },
      whatsapp: { type: String, trim: true, default: '' },
    },
    openingHours: { type: String, trim: true, default: '7:00 AM – 10:00 PM' },
    deliveryRadiusKm: { type: Number, default: 5, min: 0.5, max: 50 },
    deliveryFee: { type: Number, default: 20, min: 0, max: 500 },
    minOrderAmount: { type: Number, default: 100, min: 0 },
    avgDeliveryMins: { type: Number, default: 25, min: 5, max: 180 },
    image: { type: String, trim: true, default: '/images/local-store.png' },
    isOpen: { type: Boolean, default: true },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

shopSchema.index({ location: '2dsphere' });
shopSchema.index({ approvalStatus: 1, isOpen: 1 });
shopSchema.index({ shopName: 'text', 'address.area': 'text', 'address.city': 'text' });

export const Shop = mongoose.model('Shop', shopSchema);
