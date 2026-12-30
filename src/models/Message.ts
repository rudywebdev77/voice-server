import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IMessage extends Document {
  conversationId: Types.ObjectId;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  toolName?: string;
  timestamp: Date;
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant', 'system', 'tool'],
      required: true,
    },
    content: { type: String, required: true, trim: true },
    toolName: { type: String, trim: true },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const Message = mongoose.model<IMessage>('Message', messageSchema);
