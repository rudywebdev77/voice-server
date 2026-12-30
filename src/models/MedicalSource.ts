import mongoose, { Schema, type Document } from 'mongoose';

export interface IMedicalSource extends Document {
  name: string;
  shortCode: 'DRAP' | 'DailyMed' | 'MedlinePlus' | 'Other';
  url: string;
  description: string;
  countryOrRegion: string;
  isTrusted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const medicalSourceSchema = new Schema<IMedicalSource>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    shortCode: {
      type: String,
      enum: ['DRAP', 'DailyMed', 'MedlinePlus', 'Other'],
      required: true,
    },
    url: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    countryOrRegion: { type: String, required: true, trim: true },
    isTrusted: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const MedicalSource = mongoose.model<IMedicalSource>('MedicalSource', medicalSourceSchema);
