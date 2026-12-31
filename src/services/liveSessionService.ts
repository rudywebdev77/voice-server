import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { MEDIVOICE_SYSTEM_INSTRUCTION } from '../agents/pharmacySystemPrompt.js';
import { PHARMACY_TOOL_DECLARATIONS } from '../agents/pharmacyTools.js';
import { AppError } from '../utils/AppError.js';
import { createConversationRecord } from './conversationService.js';

export interface CreateLiveSessionInput {
  languageMode?: 'auto' | 'en' | 'ur' | 'roman-ur' | 'mixed';
  voiceGender?: 'female' | 'male';
  consentToSaveTranscript?: boolean;
  title?: string;
}

export interface CreateLiveSessionResult {
  interactionId: string;
  authToken: string;
  expiresAt?: string;
  conversationId: string;
  model: string;
  apiVersion: 'v1beta';
}

const LIVE_MODEL = 'gemini-live-1';
const API_VERSION = 'v1beta';

export async function createLiveVoiceSession(
  input: CreateLiveSessionInput,
): Promise<CreateLiveSessionResult> {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(
      'GEMINI_API_KEY is not configured on the server. Add your free-tier Gemini API key to server/.env to start a live voice session.',
      503,
      'GEMINI_API_KEY_MISSING',
    );
  }

  const languageHint =
    input.languageMode && input.languageMode !== 'auto'
      ? `\n\nCurrent user preferred language mode: ${input.languageMode}. Still adapt naturally if the user switches language.`
      : '';

  try {
    const ai = new GoogleGenAI({
      apiKey: env.GEMINI_API_KEY,
      apiVersion: API_VERSION,
    });

    const selectedVoice = input.voiceGender === 'male' ? 'Charon' : 'Aoede';

    const interaction = await ai.interactions.create({
      model: LIVE_MODEL,
      store: false,
      system_instruction: `${MEDIVOICE_SYSTEM_INSTRUCTION}${languageHint}`,
      tools: PHARMACY_TOOL_DECLARATIONS,
      generation_config: {
        speech_config: [{ voice: selectedVoice, language: 'en-US' }],
      },
    });

    if (!interaction?.id) {
      throw new AppError(
        'Gemini Live API did not return an interaction ID.',
        502,
        'LIVE_INTERACTION_CREATE_FAILED',
      );
    }

    const tokenResponse = await ai.interactions.authTokens.create(interaction.id);
    if (!tokenResponse?.auth_token) {
      throw new AppError(
        'Failed to mint an interaction-scoped temporary auth token.',
        502,
        'LIVE_AUTH_TOKEN_FAILED',
      );
    }

    const conversation = await createConversationRecord({
      interactionId: interaction.id,
      title: input.title ?? 'MediVoice Live Session',
      languageMode: input.languageMode ?? 'auto',
      consentToSaveTranscript: input.consentToSaveTranscript ?? true,
    });

    return {
      interactionId: interaction.id,
      authToken: tokenResponse.auth_token,
      expiresAt: tokenResponse.expires_at,
      conversationId: conversation.id,
      model: LIVE_MODEL,
      apiVersion: API_VERSION,
    };
  } catch (err: unknown) {
    if (err instanceof AppError) {
      throw err;
    }

    const message = err instanceof Error ? err.message : String(err);
    const lower = message.toLowerCase();

    if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
      throw new AppError(
        'Free-tier Gemini API quota has been exceeded. Please wait and try again later. MediVoice AI will not switch to a paid service.',
        429,
        'GEMINI_QUOTA_EXCEEDED',
      );
    }

    if (lower.includes('not found') || lower.includes('unsupported') || lower.includes('model')) {
      throw new AppError(
        `The configured Live API model (${LIVE_MODEL}) is currently unavailable or unsupported for this API key: ${message}`,
        400,
        'UNSUPPORTED_MODEL',
      );
    }

    throw new AppError(
      `Unable to initialize Gemini Live session: ${message}`,
      502,
      'GEMINI_LIVE_INIT_ERROR',
    );
  }
}
