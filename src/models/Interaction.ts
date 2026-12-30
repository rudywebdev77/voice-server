import mongoose, { Schema, type Document } from 'mongoose';

export type InteractionSeverity = 'major' | 'moderate' | 'minor' | 'unknown';

export interface IDrugInteraction extends Document {
  medicineA: string;
  medicineB: string;
  severity: InteractionSeverity;
  summary: string;
  risks: string[];
  recommendation: string;
  sourceName: string;
  sourceUrl: string;
  lastVerifiedAt: Date;
  verificationStatus: 'verified' | 'pending' | 'unverified';
  createdAt: Date;
  updatedAt: Date;
}

const interactionSchema = new Schema<IDrugInteraction>(
  {
    medicineA: { type: String, required: true, trim: true, lowercase: true, index: true },
    medicineB: { type: String, required: true, trim: true, lowercase: true, index: true },
    severity: {
      type: String,
      enum: ['major', 'moderate', 'minor', 'unknown'],
      required: true,
    },
    summary: { type: String, required: true, trim: true },
    risks: { type: [String], default: [] },
    recommendation: { type: String, required: true, trim: true },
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

interactionSchema.index({ medicineA: 1, medicineB: 1 }, { unique: true });

export const Interaction = mongoose.model<IDrugInteraction>('Interaction', interactionSchema);
