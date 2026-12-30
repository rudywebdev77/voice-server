import mongoose, { Schema, type Document } from 'mongoose';

export interface IConversation extends Document {
  interactionId?: string;
  title: string;
  languageMode: 'auto' | 'en' | 'ur' | 'roman-ur' | 'mixed';
  consentToSaveTranscript: boolean;
  status: 'active' | 'completed' | 'error';
  startedAt: Date;
  endedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    interactionId: { type: String, trim: true, index: true },
    title: { type: String, required: true, trim: true, default: 'MediVoice Session' },
    languageMode: {
      type: String,
      enum: ['auto', 'en', 'ur', 'roman-ur', 'mixed'],
      default: 'auto',
    },
    consentToSaveTranscript: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['active', 'completed', 'error'],
      default: 'active',
    },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
  },
  { timestamps: true },
);

export const Conversation = mongoose.model<IConversation>('Conversation', conversationSchema);
