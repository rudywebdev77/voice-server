import { isDatabaseConnected } from '../config/database.js';
import { Medicine } from '../models/Medicine.js';
import { AppError } from '../utils/AppError.js';

export interface MedicineDTO {
  id: string;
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
  lastVerifiedAt: string;
  verificationStatus: 'verified' | 'pending' | 'unverified';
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

function mapDbMedicine(doc: any): MedicineDTO {
  return {
    id: String(doc._id),
    brandName: doc.brandName,
    genericName: doc.genericName,
    activeIngredients: doc.activeIngredients ?? [],
    category: doc.category,
    formulations: doc.formulations ?? [],
    description: doc.description,
    generalUses: doc.generalUses ?? [],
    sideEffects: {
      common: doc.sideEffects?.common ?? [],
      serious: doc.sideEffects?.serious ?? [],
      allergicReactions: doc.sideEffects?.allergicReactions ?? [],
    },
    warnings: doc.warnings ?? [],
    contraindications: doc.contraindications ?? [],
    interactions: doc.interactions ?? [],
    storageInstructions: doc.storageInstructions,
    sourceName: doc.sourceName,
    sourceUrl: doc.sourceUrl,
    lastVerifiedAt: doc.lastVerifiedAt
      ? new Date(doc.lastVerifiedAt).toISOString()
      : new Date().toISOString(),
    verificationStatus: doc.verificationStatus ?? 'verified',
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listVerifiedMedicines(category?: string): Promise<MedicineDTO[]> {
  ensureDatabaseConnected();
  const query: Record<string, unknown> = { verificationStatus: 'verified' };
  if (category && category.trim() && category.toLowerCase() !== 'all') {
    query.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  }
  const docs = await Medicine.find(query).sort({ brandName: 1 }).lean();
  return docs.map(mapDbMedicine);
}

export async function getVerifiedMedicineById(id: string): Promise<MedicineDTO | null> {
  ensureDatabaseConnected();
  const trimmed = id.trim();
  if (!trimmed) return null;

  if (/^[a-f\d]{24}$/i.test(trimmed)) {
    const doc = await Medicine.findOne({ _id: trimmed, verificationStatus: 'verified' }).lean();
    return doc ? mapDbMedicine(doc) : null;
  }

  const regex = new RegExp(`^${escapeRegex(trimmed)}$`, 'i');
  const doc = await Medicine.findOne({
    verificationStatus: 'verified',
    $or: [{ brandName: regex }, { genericName: regex }],
  }).lean();
  return doc ? mapDbMedicine(doc) : null;
}

export async function searchVerifiedMedicines(
  query: string,
  category?: string,
): Promise<MedicineDTO[]> {
  ensureDatabaseConnected();
  const q = query.trim();
  if (!q) {
    return listVerifiedMedicines(category);
  }

  const regex = new RegExp(escapeRegex(q), 'i');
  const filter: Record<string, unknown> = {
    verificationStatus: 'verified',
    $or: [
      { brandName: regex },
      { genericName: regex },
      { activeIngredients: regex },
      { category: regex },
      { generalUses: regex },
    ],
  };
  if (category && category.trim() && category.toLowerCase() !== 'all') {
    filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  }
  const docs = await Medicine.find(filter).sort({ brandName: 1 }).limit(20).lean();
  return docs.map(mapDbMedicine);
}

export async function getVerifiedCategories(): Promise<string[]> {
  ensureDatabaseConnected();
  const categories = await Medicine.distinct('category', { verificationStatus: 'verified' });
  return categories.sort();
}
