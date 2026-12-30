import mongoose, { Schema, type Document } from 'mongoose';

export interface IMedicine extends Document {
  brandName: string;
  genericName: string;
  activeIngredients: string[];
  category: string;
  formulations: string[];
  description: string;
  generalUses: string[];
  sideEffects: {
    common: string[];
    serious: string[];
    allergicReactions: string[];
  };
  warnings: string[];
  contraindications: string[];
  interactions: string[];
  storageInstructions: string;
  sourceName: string;
  sourceUrl: string;
  lastVerifiedAt: Date;
  verificationStatus: 'verified' | 'pending' | 'unverified';
  createdAt: Date;
  updatedAt: Date;
}

const medicineSchema = new Schema<IMedicine>(
  {
    brandName: { type: String, required: true, trim: true, index: true },
    genericName: { type: String, required: true, trim: true, index: true },
    activeIngredients: { type: [String], required: true, default: [] },
    category: { type: String, required: true, trim: true, index: true },
    formulations: { type: [String], default: [] },
    description: { type: String, required: true, trim: true },
    generalUses: { type: [String], default: [] },
    sideEffects: {
      common: { type: [String], default: [] },
      serious: { type: [String], default: [] },
      allergicReactions: { type: [String], default: [] },
    },
    warnings: { type: [String], default: [] },
    contraindications: { type: [String], default: [] },
    interactions: { type: [String], default: [] },
    storageInstructions: { type: String, required: true, trim: true },
    sourceName: { type: String, required: true, trim: true },
    sourceUrl: { type: String, required: true, trim: true },
    lastVerifiedAt: { type: Date, required: true },
    verificationStatus: {
      type: String,
      enum: ['verified', 'pending', 'unverified'],
      default: 'verified',
      index: true,
    },
  },
  { timestamps: true },
);

medicineSchema.index({
  brandName: 'text',
  genericName: 'text',
  category: 'text',
  activeIngredients: 'text',
});

export const Medicine = mongoose.model<IMedicine>('Medicine', medicineSchema);
