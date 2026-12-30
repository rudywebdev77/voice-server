import { z } from 'zod';
import {
  getVerifiedCategories,
  getVerifiedMedicineById,
  searchVerifiedMedicines,
} from '../services/medicineService.js';
import { checkDrugInteractionsService } from '../services/interactionService.js';

export const searchMedicineSchema = z.object({
  query: z.string().trim().min(1, 'Search query is required').max(120),
  category: z.string().trim().max(80).optional(),
});

export const getMedicineDetailsSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Medicine ID, brand name, or generic name is required')
    .max(120),
});

export const getSideEffectsSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Medicine ID, brand name, or generic name is required')
    .max(120),
});

export const checkDrugInteractionsSchema = z.object({
  medicines: z
    .array(z.string().trim().min(1).max(120))
    .min(2, 'At least two medicine names are required to check interactions')
    .max(10),
});

export const getMedicineCategoriesSchema = z.object({});

export interface PharmacyToolDeclaration {
  type: 'function';
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export const PHARMACY_TOOL_DECLARATIONS: PharmacyToolDeclaration[] = [
  {
    type: 'function',
    name: 'searchMedicine',
    description:
      'Search verified medicines in the MediVoice knowledge base by brand name, generic name, active ingredient, category, or general use.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Medicine name, generic name, active ingredient, or keyword (e.g., "Panadol", "Paracetamol", "fever").',
        },
        category: {
          type: 'string',
          description: 'Optional medicine category filter (e.g., "Pain Relievers", "Antibiotics").',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function',
    name: 'getMedicineDetails',
    description:
      'Get full verified details for a specific medicine including brand name, generic name, active ingredients, formulations, general uses, warnings, contraindications, storage instructions, and verified source.',
    parameters: {
      type: 'object',
      properties: {
        identifier: {
          type: 'string',
          description: 'Medicine ID, brand name (e.g., "Panadol"), or generic name (e.g., "Ibuprofen").',
        },
      },
      required: ['identifier'],
    },
  },
  {
    type: 'function',
    name: 'getSideEffects',
    description:
      'Retrieve verified common side effects, serious warnings, allergic reactions, and precautions for a specific medicine.',
    parameters: {
      type: 'object',
      properties: {
        identifier: {
          type: 'string',
          description: 'Medicine ID, brand name, or generic name.',
        },
      },
      required: ['identifier'],
    },
  },
  {
    type: 'function',
    name: 'checkDrugInteractions',
    description:
      'Check two or more medicines for verified drug-drug interaction records, severity, risks, and pharmacist referral guidance.',
    parameters: {
      type: 'object',
      properties: {
        medicines: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of two or more medicine names (brand or generic) to check together.',
        },
      },
      required: ['medicines'],
    },
  },
  {
    type: 'function',
    name: 'getMedicineCategories',
    description: 'List all available medicine categories in the verified MediVoice knowledge base.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
];

async function findMedicineByIdentifier(identifier: string) {
  const byId = await getVerifiedMedicineById(identifier);
  if (byId) return byId;
  const matches = await searchVerifiedMedicines(identifier);
  return matches[0] ?? null;
}

export async function executePharmacyTool(
  name: string,
  rawArgs: unknown,
): Promise<{ ok: boolean; data: unknown; error?: string }> {
  try {
    switch (name) {
      case 'searchMedicine': {
        const args = searchMedicineSchema.parse(rawArgs ?? {});
        const results = await searchVerifiedMedicines(args.query, args.category);
        if (results.length === 0) {
          return {
            ok: true,
            data: {
              found: false,
              verified: false,
              message: `No verified record found for "${args.query}". Inform the user that verified information is unavailable and advise consulting a qualified pharmacist or doctor.`,
              results: [],
            },
          };
        }
        return {
          ok: true,
          data: {
            found: true,
            verified: true,
            count: results.length,
            results: results.map((m) => ({
              id: m.id,
              brandName: m.brandName,
              genericName: m.genericName,
              activeIngredients: m.activeIngredients,
              category: m.category,
              formulations: m.formulations,
              generalUses: m.generalUses,
              sourceName: m.sourceName,
              sourceUrl: m.sourceUrl,
            })),
          },
        };
      }

      case 'getMedicineDetails': {
        const args = getMedicineDetailsSchema.parse(rawArgs ?? {});
        const med = await findMedicineByIdentifier(args.identifier);
        if (!med) {
          return {
            ok: true,
            data: {
              found: false,
              verified: false,
              message: `Verified details for "${args.identifier}" could not be found in the MediVoice knowledge base.`,
            },
          };
        }
        return {
          ok: true,
          data: {
            found: true,
            verified: true,
            medicine: med,
          },
        };
      }

      case 'getSideEffects': {
        const args = getSideEffectsSchema.parse(rawArgs ?? {});
        const med = await findMedicineByIdentifier(args.identifier);
        if (!med) {
          return {
            ok: true,
            data: {
              found: false,
              verified: false,
              message: `Verified side-effect data for "${args.identifier}" could not be found.`,
            },
          };
        }
        return {
          ok: true,
          data: {
            found: true,
            verified: true,
            brandName: med.brandName,
            genericName: med.genericName,
            sideEffects: med.sideEffects,
            warnings: med.warnings,
            contraindications: med.contraindications,
            sourceName: med.sourceName,
            sourceUrl: med.sourceUrl,
          },
        };
      }

      case 'checkDrugInteractions': {
        const args = checkDrugInteractionsSchema.parse(rawArgs ?? {});
        const report = await checkDrugInteractionsService(args.medicines);
        return {
          ok: true,
          data: report,
        };
      }

      case 'getMedicineCategories': {
        getMedicineCategoriesSchema.parse(rawArgs ?? {});
        const categories = await getVerifiedCategories();
        return {
          ok: true,
          data: {
            verified: true,
            categories,
          },
        };
      }

      default:
        return {
          ok: false,
          data: null,
          error: `Unknown pharmacy tool: "${name}"`,
        };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Tool execution error';
    return {
      ok: false,
      data: null,
      error: message,
    };
  }
}
