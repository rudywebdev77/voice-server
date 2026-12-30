import { isDatabaseConnected } from '../config/database.js';
import { Interaction, type InteractionSeverity } from '../models/Interaction.js';
import { AppError } from '../utils/AppError.js';
import { searchVerifiedMedicines } from './medicineService.js';

export interface InteractionPairResult {
  medicineA: string;
  medicineB: string;
  normalizedA: string;
  normalizedB: string;
  found: boolean;
  severity: InteractionSeverity;
  summary: string;
  risks: string[];
  recommendation: string;
  sourceName?: string;
  sourceUrl?: string;
  verificationStatus: 'verified' | 'unverified';
}

export interface InteractionCheckResponse {
  checkedMedicines: string[];
  pairs: InteractionPairResult[];
  hasKnownInteractions: boolean;
  hasUnverifiedPairs: boolean;
  safetyDisclaimer: string;
}

async function normalizeMedicineToGeneric(input: string): Promise<string> {
  const cleaned = input.trim().toLowerCase();
  const matches = await searchVerifiedMedicines(input);
  if (matches.length > 0) {
    const first = matches[0];
    if (first.activeIngredients.length > 0) {
      return first.activeIngredients[0].toLowerCase();
    }
    return first.genericName.toLowerCase();
  }
  return cleaned;
}

export async function checkDrugInteractionsService(
  medicines: string[],
): Promise<InteractionCheckResponse> {
  if (!isDatabaseConnected()) {
    throw new AppError(
      'MongoDB is not connected. Please ensure MONGODB_URI is configured and reachable.',
      503,
      'DATABASE_UNAVAILABLE',
    );
  }

  const uniqueInputs = Array.from(
    new Set(medicines.map((m) => m.trim()).filter(Boolean)),
  );

  const normalizedEntries = await Promise.all(
    uniqueInputs.map(async (raw) => ({
      raw,
      normalized: await normalizeMedicineToGeneric(raw),
    })),
  );

  const pairs: InteractionPairResult[] = [];

  for (let i = 0; i < normalizedEntries.length; i++) {
    for (let j = i + 1; j < normalizedEntries.length; j++) {
      const a = normalizedEntries[i];
      const b = normalizedEntries[j];
      const [firstNorm, secondNorm] = [a.normalized, b.normalized].sort();

      const doc = await Interaction.findOne({
        medicineA: firstNorm,
        medicineB: secondNorm,
        verificationStatus: 'verified',
      }).lean();

      if (doc) {
        pairs.push({
          medicineA: a.raw,
          medicineB: b.raw,
          normalizedA: a.normalized,
          normalizedB: b.normalized,
          found: true,
          severity: doc.severity,
          summary: doc.summary,
          risks: doc.risks ?? [],
          recommendation: doc.recommendation,
          sourceName: doc.sourceName,
          sourceUrl: doc.sourceUrl,
          verificationStatus: 'verified',
        });
      } else {
        pairs.push({
          medicineA: a.raw,
          medicineB: b.raw,
          normalizedA: a.normalized,
          normalizedB: b.normalized,
          found: false,
          severity: 'unknown',
          summary: `No verified interaction record was found between "${a.raw}" and "${b.raw}" in MediVoice AI's MongoDB knowledge base. Absence of a record does NOT guarantee safety.`,
          risks: ['Unverified combination — potential interactions may still exist.'],
          recommendation:
            'Please consult a qualified pharmacist or prescribing doctor before taking these medicines together.',
          verificationStatus: 'unverified',
        });
      }
    }
  }

  return {
    checkedMedicines: uniqueInputs,
    pairs,
    hasKnownInteractions: pairs.some((p) => p.found),
    hasUnverifiedPairs: pairs.some((p) => !p.found),
    safetyDisclaimer:
      'Educational information only. MediVoice AI cannot guarantee that any combination of medicines is safe. Always verify with a licensed pharmacist or physician.',
  };
}
