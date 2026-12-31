import { z } from 'zod';

export const createLiveSessionBodySchema = z.object({
  languageMode: z.enum(['auto', 'en', 'ur', 'roman-ur', 'mixed']).optional().default('auto'),
  voiceGender: z.enum(['female', 'male']).optional().default('female'),
  consentToSaveTranscript: z.boolean().optional().default(true),
  title: z.string().trim().max(120).optional(),
});

export const executeLiveToolBodySchema = z.object({
  name: z.enum([
    'searchMedicine',
    'getMedicineDetails',
    'getSideEffects',
    'checkDrugInteractions',
    'getMedicineCategories',
  ]),
  arguments: z.record(z.unknown()).optional().default({}),
});

export const medicineQuerySchema = z.object({
  category: z.string().trim().max(80).optional(),
});

export const searchMedicineBodySchema = z.object({
  query: z.string().trim().min(1, 'Please enter a medicine name or keyword').max(120),
  category: z.string().trim().max(80).optional(),
});

export const checkInteractionsBodySchema = z.object({
  medicines: z
    .array(z.string().trim().min(1, 'Medicine name cannot be empty').max(120))
    .min(2, 'Please provide at least two medicine names to check interactions.')
    .max(10, 'You can check up to 10 medicines at a time.'),
});

export const appendMessagesBodySchema = z.object({
  status: z.enum(['active', 'completed', 'error']).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant', 'system', 'tool']),
        content: z.string().trim().min(1).max(10000),
        toolName: z.string().trim().max(80).optional(),
        timestamp: z.string().optional(),
      }),
    )
    .max(200)
    .default([]),
});
