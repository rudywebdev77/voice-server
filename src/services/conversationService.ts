import { isDatabaseConnected } from '../config/database.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { AppError } from '../utils/AppError.js';

export interface ConversationMessageDTO {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  toolName?: string;
  timestamp: string;
}

export interface ConversationDTO {
  id: string;
  interactionId?: string;
  title: string;
  languageMode: 'auto' | 'en' | 'ur' | 'roman-ur' | 'mixed';
  consentToSaveTranscript: boolean;
  status: 'active' | 'completed' | 'error';
  startedAt: string;
  endedAt?: string;
  messageCount?: number;
  messages?: ConversationMessageDTO[];
}

function ensureDatabaseConnected(): void {
  if (!isDatabaseConnected()) {
    throw new AppError(
      'MongoDB is not connected. Please ensure MONGODB_URI is configured and reachable.',
      503,
      'DATABASE_UNAVAILABLE',
    );
  }
}

export async function createConversationRecord(params: {
  interactionId?: string;
  title?: string;
  languageMode?: 'auto' | 'en' | 'ur' | 'roman-ur' | 'mixed';
  consentToSaveTranscript?: boolean;
}): Promise<ConversationDTO> {
  ensureDatabaseConnected();
  const consent = params.consentToSaveTranscript ?? true;
  const title = params.title?.trim() || 'MediVoice Pharmacy Session';
  const languageMode = params.languageMode ?? 'auto';

  const doc = await Conversation.create({
    interactionId: params.interactionId,
    title,
    languageMode,
    consentToSaveTranscript: consent,
    status: 'active',
    startedAt: new Date(),
  });

  return {
    id: String(doc._id),
    interactionId: doc.interactionId,
    title: doc.title,
    languageMode: doc.languageMode,
    consentToSaveTranscript: doc.consentToSaveTranscript,
    status: doc.status,
    startedAt: doc.startedAt.toISOString(),
  };
}

export async function appendConversationMessages(
  conversationId: string,
  messages: Array<{
    role: 'user' | 'assistant' | 'system' | 'tool';
    content: string;
    toolName?: string;
    timestamp?: string;
  }>,
  status?: 'active' | 'completed' | 'error',
): Promise<boolean> {
  ensureDatabaseConnected();
  if (!/^[a-f\d]{24}$/i.test(conversationId)) return false;

  const convo = await Conversation.findById(conversationId);
  if (!convo) return false;

  if (convo.consentToSaveTranscript && messages.length > 0) {
    await Message.insertMany(
      messages.map((m) => ({
        conversationId: convo._id,
        role: m.role,
        content: m.content,
        toolName: m.toolName,
        timestamp: m.timestamp ? new Date(m.timestamp) : new Date(),
      })),
    );
  }

  if (status) {
    convo.status = status;
    if (status === 'completed' || status === 'error') {
      convo.endedAt = new Date();
    }
    await convo.save();
  }
  return true;
}

export async function listConversations(): Promise<ConversationDTO[]> {
  ensureDatabaseConnected();
  const convos = await Conversation.find().sort({ startedAt: -1 }).limit(50).lean();
  const results: ConversationDTO[] = [];
  for (const c of convos) {
    const count = await Message.countDocuments({ conversationId: c._id });
    results.push({
      id: String(c._id),
      interactionId: c.interactionId,
      title: c.title,
      languageMode: c.languageMode,
      consentToSaveTranscript: c.consentToSaveTranscript,
      status: c.status,
      startedAt: new Date(c.startedAt).toISOString(),
      endedAt: c.endedAt ? new Date(c.endedAt).toISOString() : undefined,
      messageCount: count,
    });
  }
  return results;
}

export async function getConversationById(id: string): Promise<ConversationDTO | null> {
  ensureDatabaseConnected();
  if (!/^[a-f\d]{24}$/i.test(id)) return null;

  const c = await Conversation.findById(id).lean();
  if (!c) return null;

  const msgs = c.consentToSaveTranscript
    ? await Message.find({ conversationId: c._id }).sort({ timestamp: 1 }).lean()
    : [];

  return {
    id: String(c._id),
    interactionId: c.interactionId,
    title: c.title,
    languageMode: c.languageMode,
    consentToSaveTranscript: c.consentToSaveTranscript,
    status: c.status,
    startedAt: new Date(c.startedAt).toISOString(),
    endedAt: c.endedAt ? new Date(c.endedAt).toISOString() : undefined,
    messageCount: msgs.length,
    messages: msgs.map((m) => ({
      id: String(m._id),
      role: m.role,
      content: m.content,
      toolName: m.toolName,
      timestamp: new Date(m.timestamp).toISOString(),
    })),
  };
}

export async function deleteConversationById(id: string): Promise<boolean> {
  ensureDatabaseConnected();
  if (!/^[a-f\d]{24}$/i.test(id)) return false;

  const deleted = await Conversation.findByIdAndDelete(id);
  if (!deleted) return false;
  await Message.deleteMany({ conversationId: deleted._id });
  return true;
}
