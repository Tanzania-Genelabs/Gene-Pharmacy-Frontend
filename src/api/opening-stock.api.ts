import api from "@/lib/api";

/**
 * Opening stock drafts: a branch's shelf count saved line by line, applied to drugs, prices, stock and batches only
 * when the user confirms it. Shared with the phone app (same API).
 */
export type PriceBasis = "unit" | "pack";
export type MatchConfidence = "exact" | "likely" | "possible" | "conflict";

export interface MatchCandidate {
  kind: "drug" | "catalog";
  id: string;
  name: string;
  brand: string | null;
  genericName: string | null;
  strength: string | null;
  form: string | null;
  unit: string;
  unitsPerPack: number | null;
  packUnit: string | null;
  barcode: string | null;
  sellingPrice: string | null;
  confidence: MatchConfidence;
  reasons: string[];
  conflicts: string[];
  inPharmacy: { id: string; name: string }[];
  inDraft?: { lineId: string }[];
}

export interface LineIssue {
  code: string;
  message: string;
}

export interface OpeningLine {
  id: string;
  clientId: string;
  kind: "drug" | "catalog" | "new";
  drugId: string | null;
  catalogItemId: string | null;
  matchConfirmed: boolean;
  name: string | null;
  brand: string | null;
  strength: string | null;
  unit: string | null;
  unitsPerPack: number | null;
  packUnit: string | null;
  packCount: number | null;
  looseUnits: number | null;
  quantity: number | null;
  sellingPrice: string | null;
  sellingPriceBasis: PriceBasis;
  buyingPrice: string | null;
  buyingPriceBasis: PriceBasis;
  batchNumber: string | null;
  expiryDate: string | null;
  additionalBatch: boolean;
  duplicateAcknowledged: boolean;
  existingStockAction: "add" | "replace" | null;
  priceChangeConfirmed: boolean;
  possibleDuplicates: { kind: "drug" | "catalog"; id: string; name: string; strength: string | null }[];
  review: {
    status: "ready" | "attention";
    issues: LineIssue[];
    warnings: LineIssue[];
    unitSellingPrice: string | null;
    unitBuyingPrice: string | null;
    existing: { sellingPrice: string; stockAtBranch: number; unitsPerPack: number } | null;
  } | null;
}

export type OpeningLineInput = Partial<{
  source: "barcode" | "search" | "label" | "manual";
  drugId: string | null;
  catalogItemId: string | null;
  matchConfirmed: boolean;
  name: string | null;
  strength: string | null;
  unit: string | null;
  unitsPerPack: number | null;
  packUnit: string | null;
  packCount: number | null;
  looseUnits: number | null;
  sellingPrice: number | null;
  sellingPriceBasis: PriceBasis;
  buyingPrice: number | null;
  buyingPriceBasis: PriceBasis;
  batchNumber: string | null;
  expiryDate: string | null;
  additionalBatch: boolean;
  duplicateAcknowledged: boolean;
  existingStockAction: "add" | "replace" | null;
  priceChangeConfirmed: boolean;
}>;

export interface OpeningDraft {
  id: string;
  branchId: string;
  status: "Open" | "Submitted" | "Discarded";
  summary: { total: number; ready: number; attention: number; totalUnits: string } | null;
  lines: OpeningLine[];
}

export interface OpeningSubmitResult {
  reference: string;
  products: number;
  unitsCounted: string;
  drugsCreated: number;
  pricesChanged: number;
  batchesRecorded: number;
  alreadySubmitted: boolean;
}

const base = (pid: string) => `/api/v1/pharmacies/${pid}/opening-stock`;

export const openingStockApi = {
  current: (pid: string, branchId: string) =>
    api.get<{ draft: OpeningDraft | null }>(`${base(pid)}/drafts/current`, { params: { branchId } }).then((r) => r.data.draft),
  start: (pid: string, branchId: string) => api.post<OpeningDraft>(`${base(pid)}/drafts`, { branchId }).then((r) => r.data),
  get: (pid: string, draftId: string) => api.get<OpeningDraft>(`${base(pid)}/drafts/${draftId}`).then((r) => r.data),
  match: (pid: string, text: string, draftId?: string) =>
    api.get<{ candidates: MatchCandidate[] }>(`${base(pid)}/match`, { params: { text, draftId } }).then((r) => r.data.candidates),
  /** The same clientId sent again returns the line already saved (safe to retry). */
  addLine: (pid: string, draftId: string, body: OpeningLineInput & { clientId: string }) =>
    api.post<OpeningLine>(`${base(pid)}/drafts/${draftId}/lines`, body).then((r) => r.data),
  updateLine: (pid: string, draftId: string, lineId: string, body: OpeningLineInput) =>
    api.put<OpeningLine>(`${base(pid)}/drafts/${draftId}/lines/${lineId}`, body).then((r) => r.data),
  removeLine: (pid: string, draftId: string, lineId: string) => api.delete(`${base(pid)}/drafts/${draftId}/lines/${lineId}`),
  /** Safe to repeat: a draft already saved answers with its stored result. */
  submit: (pid: string, draftId: string) =>
    api.post<OpeningSubmitResult>(`${base(pid)}/drafts/${draftId}/submit`, { confirm: true }).then((r) => r.data),
};
