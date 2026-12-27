import mongoose from 'mongoose';

export const ALLOWED_UNITS = Object.freeze(['kg', 'g', 'L', 'ml', 'pcs']);

const productSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    catalogKey: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    brand: { type: String, trim: true, maxlength: 80, default: 'Local Fresh' },
    description: { type: String, trim: true, maxlength: 800, default: '' },
    price: { type: Number, required: true, min: 0.01 },
    unit: { type: String, enum: ALLOWED_UNITS, required: true, default: 'kg' },
    // Price above applies to `unitSize` units (e.g., ₹40 for 500 g -> unit='g', unitSize=500)
    unitSize: { type: Number, required: true, min: 0.01, default: 1 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, min: 0, default: 10 },
    image: { type: String, trim: true, default: '' },
    tags: { type: [String], default: [] },
    isAvailable: { type: Boolean, default: true, index: true },
    isWeighable: { type: Boolean, default: false },
    totalSold: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

productSchema.index({ shopId: 1, isAvailable: 1 });
productSchema.index({ catalogKey: 1, isAvailable: 1, price: 1 });
productSchema.index({ name: 'text', brand: 'text', description: 'text', tags: 'text' });

productSchema.virtual('isLowStock').get(function isLowStock() {
  return this.stock > 0 && this.stock <= this.lowStockThreshold;
});

productSchema.set('toJSON', { virtuals: true });
productSchema.set('toObject', { virtuals: true });

export const Product = mongoose.model('Product', productSchema);
