// ─── Shared ───────────────────────────────────────────────────────────────────

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
}

export interface ErrorResponse {
  errorCode: string;
  message: string;
  timestamp: string;
  traceId: string;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export type Role = "SuperAdmin" | "Owner" | "Manager" | "Seller";

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  role: Role;
  pharmacyId?: string;
  branchId?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}

/** Public self-registration form for pharmacy owners */
export interface OwnerRegistrationRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string;
}

/** Admin creates any user */
export interface AdminCreateUserRequest {
  email: string;
  password: string;
  role: Role;
  firstName?: string;
  lastName?: string;
  phone?: string;
  pharmacyId?: string;
  branchId?: string;
}

/** Admin edits an existing user */
export interface AdminUpdateUserRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  role?: Role;
  pharmacyId?: string;
  branchId?: string;
  enabled?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: UserSummary;
}

export interface UserSummary {
  id: string;
  email: string;
  role: Role;
  pharmacyId: string | null;
  branchId: string | null;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  /**
   * Decided by the server. False means this person is new and must finish the guided setup before using
   * the rest of the app. Missing (an older session) counts as done.
   */
  onboardingCompleted?: boolean;
}

// ─── User ─────────────────────────────────────────────────────────────────────

export interface UserResponse {
  id: string;
  email: string;
  role: Role;
  pharmacyId: string | null;
  branchId: string | null;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  enabled: boolean;
  fullName: string;
  createdAt: string;
}

export interface CreateStaffRequest {
  email: string;
  password: string;
  role: "Manager" | "Seller";
  branchId?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}

export interface UpdateStaffRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  branchId?: string;
}

export interface ResetPasswordRequest {
  newPassword: string;
}

// ─── Pharmacy ─────────────────────────────────────────────────────────────────

export type PharmacyStatus =
  | "PendingApproval"
  | "Active"
  | "Suspended"
  | "Deactivated"
  | "Rejected";

export interface PharmacyResponse {
  id: string;
  name: string;
  registrationNumber: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  status: PharmacyStatus;
  ownerId: string;
  /** Local time (HH:MM) the business day rolls over when no shift is open; "00:00" is the plain calendar day. */
  dayCutoffTime?: string;
  /** Hours a shift may stay open before the system closes it. */
  shiftMaxHours?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePharmacyRequest {
  name: string;
  registrationNumber: string;
  address: string;
  city: string;
  phone: string;
  email: string;
}

export interface UpdatePharmacyRequest {
  name?: string;
  address?: string;
  city?: string;
  phone?: string;
  email?: string;
  dayCutoffTime?: string;
  shiftMaxHours?: number;
}

// ─── Branch ───────────────────────────────────────────────────────────────────

export type BranchStatus = "Active" | "Inactive";

export interface BranchResponse {
  id: string;
  pharmacyId: string;
  pharmacyName: string | null;
  name: string;
  code: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  region: string | null;
  isMain: boolean;
  status: BranchStatus;
  createdAt: string;
}

export interface CreateBranchRequest {
  name: string;
  address?: string;
  phone?: string;
  isMain?: boolean;
}

export interface UpdateBranchRequest {
  name?: string;
  address?: string;
  phone?: string;
  email?: string;
  city?: string;
  region?: string;
}

// ─── Drug Category ────────────────────────────────────────────────────────────

export interface CategoryResponse {
  id: string;
  pharmacyId: string;
  name: string;
  description: string | null;
  active: boolean;
  createdAt: string;
}

export interface CreateCategoryRequest {
  name: string;
  description?: string;
}

export interface UpdateCategoryRequest {
  name?: string;
  description?: string;
}

// ─── Drug ─────────────────────────────────────────────────────────────────────

export interface DrugResponse {
  id: string;
  pharmacyId: string;
  name: string;
  /** The brand this drug is sold under (one medicine can be stocked under several brands). */
  brand?: string | null;
  genericName: string | null;
  barcode: string | null;
  /** The smallest unit sold (e.g. tablet). Prices, stock and sale quantities are all counted in it. */
  unit: string;
  /** How many `unit`s make one pack (1 = not sold in packs). */
  unitsPerPack: number;
  /** Name of the pack, e.g. "box". Null when unitsPerPack is 1. */
  packUnit: string | null;
  /** Whole or decimal TZS. The API client converts the server's decimal strings to numbers. */
  sellingPrice: number;
  /** True when the drug can also be sold by the half dose, at halfDosePrice. A half dose takes 0.5 of a unit of stock. */
  allowsHalfDose: boolean;
  halfDosePrice: number | null;
  buyingPrice: number | null;
  reorderLevel: number;
  requiresPrescription: boolean;
  categoryId: string | null;
  categoryName: string | null;
  /** The catalog entry this drug was created from; null when it was typed in by hand. */
  catalogItemId?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  /** Strength, e.g. "500mg". */
  unitSize?: string | null;
  /** Set on a drug that was merged into another one (it is then inactive). */
  mergedIntoId?: string | null;
  /** A service (injection, wound dressing...): sold at a price, never counted as stock. */
  isService?: boolean;
  /** Fixed: the saved price is filled in at the till. Manual: the seller types the price when selling. */
  priceMode?: PriceMode;
  // ── Extra fields the drug list sends (absent on single-drug responses) ──
  /** Units in stock across branches (or the requested branch); halves possible. */
  stockTotal?: number;
  everStocked?: boolean;
  stockStatus?: "out" | "low" | "ok" | "service";
  /** sellingPrice − buyingPrice as a decimal string; null without a buying price. */
  margin?: string | null;
  /** Margin as % of the selling price, 1 decimal, as a string. */
  marginPct?: string | null;
  lastSoldAt?: string | null;
  issues?: DrugIssue[];
}

export type DrugIssue = "noBuyingPrice" | "noSellingPrice" | "noCategory" | "genericSameAsName";

export type DrugSort = "name" | "price" | "margin" | "stock" | "updated";

/** Filters of GET drugs (also accepted by GET drugs/export). */
export interface DrugListParams {
  page?: number;
  size?: number;
  search?: string;
  /** A category id, or "none" for drugs without a category. */
  categoryId?: string;
  branchId?: string;
  status?: "active" | "inactive" | "all";
  /** Medicines only, services only, or both (default). */
  kind?: "all" | "medicine" | "service";
  stock?: "out" | "low" | "ok" | "none";
  missing?: "buyingPrice" | "sellingPrice" | "category";
  neverSold?: 1;
  belowCost?: 1;
  needsAttention?: 1;
  sort?: DrugSort;
  direction?: "asc" | "desc";
}

export interface DrugBulkChanges {
  categoryId?: string | null;
  active?: boolean;
  unit?: string;
  allowsHalfDose?: boolean;
  sellingPricePercent?: number;
  buyingPricePercent?: number;
  sellingPrice?: number;
  buyingPrice?: number;
  reorderLevel?: number;
}

export interface DrugPriceRow {
  id: string;
  sellingPrice?: number;
  buyingPrice?: number;
}

export interface DrugBulkResult {
  updated: number;
  skipped: { id: string; reason: string }[];
}

export interface DuplicateDrug {
  id: string;
  name: string;
  brand: string | null;
  genericName: string | null;
  strength: string | null;
  barcode: string | null;
  unit: string;
  categoryName: string | null;
  active: boolean;
  sellingPrice: string;
  stockTotal: number;
  salesCount: number;
}

export interface DuplicateGroup {
  key: string;
  reason: "SAME_BARCODE" | "SAME_BRAND_STRENGTH" | "SAME_BRAND_NAME" | "SAME_NAME" | string;
  drugs: DuplicateDrug[];
}

export interface DuplicatesResponse {
  groups: DuplicateGroup[];
  totalGroups: number;
  truncated: boolean;
}

export interface SimilarDrug {
  id: string;
  name: string;
  brand: string | null;
  genericName: string | null;
  strength: string | null;
  barcode: string | null;
  unit: string;
  sellingPrice: string;
  active: boolean;
  score: number;
  reason: string;
}

export interface MergeDrugsResult {
  keptId: string;
  mergedIds: string[];
  movedStock: number;
  movedSaleItems: number;
  drug: DrugResponse;
}

export interface FromCatalogRequest {
  catalogItemIds: string[];
  sellingPrice?: number;
  initial?: { branchId: string; quantity: number };
}

export interface FromCatalogResult {
  created: DrugResponse[];
  skipped: number;
  skippedItems: { catalogItemId: string; name: string | null; reason: string; message: string }[];
}

export type PriceMode = "Fixed" | "Manual";

export interface CreateDrugRequest {
  /** Add a service instead of a drug: no stock, unit, packs or expiry. */
  isService?: boolean;
  priceMode?: PriceMode;
  name: string;
  brand?: string;
  genericName?: string;
  barcode?: string;
  /** Not needed for a service. */
  unit?: string;
  unitsPerPack?: number;
  packUnit?: string;
  /** Not needed for a service whose price is typed at the till. */
  sellingPrice?: number;
  /** Left out, the half-dose price is half of the selling price. */
  allowsHalfDose?: boolean;
  halfDosePrice?: number | null;
  buyingPrice?: number;
  reorderLevel?: number;
  requiresPrescription?: boolean;
  categoryId?: string;
  /** Stock on the shelf right now, saved together with the new drug. */
  openingStock?: {
    branchId: string;
    packCount?: number;
    looseUnits?: number;
    batchNumber?: string;
    expiryDate?: string;
  };
}

/**
 * Fields left out are unchanged. Optional details are cleared by sending null; name, unit, selling
 * price, reorder level and the prescription flag can be changed but never blanked.
 */
export interface UpdateDrugRequest {
  name?: string;
  brand?: string | null;
  genericName?: string | null;
  barcode?: string | null;
  unit?: string;
  unitsPerPack?: number;
  packUnit?: string | null;
  sellingPrice?: number;
  allowsHalfDose?: boolean;
  halfDosePrice?: number | null;
  buyingPrice?: number | null;
  reorderLevel?: number;
  requiresPrescription?: boolean;
  categoryId?: string | null;
  /** Services only. */
  priceMode?: PriceMode;
}

export interface DrugImportResult {
  totalRows: number;
  successCount: number;
  failureCount: number;
  errors: Array<{ row: number; reason: string }>;
}

// ─── Shared product catalog ───────────────────────────────────────────────────
// What a product IS (name, strength, form, category, barcode). Never a price or a stock level:
// those stay on each pharmacy's own drug.

export type CatalogKind = "Medicine" | "Supplement" | "Cosmetic" | "Device" | "Other";

export interface CatalogItem {
  id: string;
  kind: CatalogKind;
  name: string;
  /** The brand name, e.g. "Ketoz". The same medicine appears once per brand. */
  brand?: string | null;
  genericName: string | null;
  strength: string | null;
  form: string | null;
  unit: string;
  category: string | null;
  manufacturer: string | null;
  barcode: string | null;
  requiresPrescription: boolean;
  /** Where the entry came from, e.g. "Gene Pharmacy starter list (unverified)". */
  source: string | null;
  sourceRef: string | null;
  /** Checked by a pharmacist at Gene Pharmacy. */
  verified: boolean;
  active: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
  /** Only when browsing as a pharmacy: whether this pharmacy already has the item. */
  alreadyAdded?: boolean | null;
  addedAs?: string | null;
}

export interface CatalogFacets {
  kinds: { name: string; count: number }[];
  categories: { name: string; count: number }[];
}

export interface AddFromCatalogEntry {
  catalogItemId: string;
  sellingPrice: number;
  buyingPrice?: number;
  reorderLevel?: number;
  /** File the product under this brand instead of (or as well as) the catalog's own brand. */
  brand?: string;
}

export interface AddFromCatalogResult {
  added: DrugResponse[];
  skipped: { catalogItemId: string; name: string | null; reason: string; message: string }[];
}

export interface CatalogImportResult {
  totalRows: number;
  created: number;
  updated: number;
  unchanged: number;
  failed: number;
  errors: { row: number; reason: string }[];
  /** True when the file was only checked and nothing was saved. */
  dryRun: boolean;
}

export interface CatalogStats {
  total: number;
  active: number;
  verified: number;
  withBarcode: number;
  byKind: Record<string, number>;
  bySource: Record<string, number>;
}

export interface CatalogItemInput {
  name: string;
  brand?: string | null;
  kind?: CatalogKind;
  genericName?: string | null;
  strength?: string | null;
  form?: string | null;
  unit?: string;
  category?: string | null;
  manufacturer?: string | null;
  barcode?: string | null;
  requiresPrescription?: boolean;
  verified?: boolean;
}

// ─── Inventory ────────────────────────────────────────────────────────────────

export type MovementType =
  | "Purchase"
  | "Sale"
  | "ManualAdjustment"
  | "Expiry"
  | "Damage"
  | "Return"
  | "Transfer";

export interface StockResponse {
  id: string;
  pharmacyId: string;
  branchId: string;
  branchName: string;
  drugId: string;
  drugName: string;
  unit: string;
  unitsPerPack: number;
  packUnit: string | null;
  /** Price of one `unit`. The API client converts the server's decimal string to a number. */
  sellingPrice: number | null;
  allowsHalfDose: boolean;
  halfDosePrice: number | null;
  quantity: number;
  reorderLevel: number;
  expiryDate: string | null;
  updatedAt: string;
}

export interface LowStockResponse {
  drugId: string;
  drugName: string;
  branchId: string;
  branchName: string;
  unit: string;
  unitsPerPack: number;
  packUnit: string | null;
  currentQuantity: number;
  /** alias for currentQuantity */
  currentStock: number;
  reorderLevel: number;
}

export interface StockMovementResponse {
  id: string;
  pharmacyId: string;
  branchId: string;
  drugId: string;
  drugName: string;
  movementType: MovementType;
  quantityChange: number;
  /** alias for quantityChange */
  quantity: number;
  quantityAfter: number;
  reference: string | null;
  /** alias for reference */
  referenceNumber: string | null;
  notes: string | null;
  /** display name of who performed the movement */
  performedBy: string;
  createdAt: string;
}

export interface StockAdjustmentRequest {
  drugId: string;
  branchId: string;
  movementType: "Adjustment" | "Expiry" | "Return";
  adjustmentQuantity: number;
  notes?: string;
  /** When adding stock: the expiry date of these units (YYYY-MM-DD). Creates a batch with them. */
  expiryDate?: string;
  /** Printed on the box; generated when left empty. */
  batchNumber?: string;
}

export interface StockCountRequest {
  drugId: string;
  branchId: string;
  /** What is on the shelf now, in the drug's smallest unit. */
  quantity: number;
  notes?: string;
  batchNumber?: string;
  /** Only for units the count adds (YYYY-MM-DD). */
  expiryDate?: string;
}

export interface StockTransferRequest {
  fromBranchId: string;
  toBranchId: string;
  drugId: string;
  quantity: number;
  reference?: string;
}

export interface StockTransferResponse {
  pharmacyId: string;
  drugId: string;
  fromBranchId: string;
  toBranchId: string;
  quantity: number;
  reference: string | null;
  transferredAt: string;
}

// ─── Sales ────────────────────────────────────────────────────────────────────

export type SaleStatus = "Completed" | "Voided" | "Pending";
export type SalePaymentMethod = "Cash" | "Card" | "MobileMoney" | "Insurance" | "Credit";

export type SalePaymentProvider = "MPesa" | "TigoPesa" | "AirtelMoney" | "HaloPesa" | "Other";

export const SALE_PAYMENT_PROVIDERS: { value: SalePaymentProvider; label: string }[] = [
  { value: "MPesa", label: "M-Pesa" },
  { value: "TigoPesa", label: "Tigo Pesa" },
  { value: "AirtelMoney", label: "Airtel Money" },
  { value: "HaloPesa", label: "HaloPesa" },
  { value: "Other", label: "Other" },
];

export const salePaymentProviderLabel = (v?: string | null): string =>
  SALE_PAYMENT_PROVIDERS.find((p) => p.value === v)?.label ?? v ?? "";

export interface SaleItemRequest {
  drugId: string;
  /** Whole units, or halves when isHalfDose is set. */
  quantity: number;
  /** Sold by the half dose: unitPrice is the drug's half-dose price and the line takes 0.5 unit of stock per item. */
  isHalfDose?: boolean;
  unitPrice: number;
  /** Fixed monetary discount amount for this line (not a percentage) */
  discountAmount: number;
}

export interface CreateSaleRequest {
  branchId: string;
  /** UUID of the logged-in user processing the sale */
  soldBy: string;
  /** Unique receipt identifier, e.g. RCP-20260225-001 */
  receiptNumber: string;
  paymentMethod: SalePaymentMethod;
  /** Mobile money network; only with paymentMethod MobileMoney. */
  paymentProvider?: SalePaymentProvider;
  /** Transaction id (max 60); only for MobileMoney, Card or Insurance. */
  paymentReference?: string;
  /** Amount tendered by the customer */
  amountPaid: number;
  /** Optional sale-level discount (monetary, not percentage) */
  discountAmount?: number;
  notes?: string;
  /** When the sale really happened (ISO). Only sent for a sale entered late for an earlier day. */
  saleDate?: string;
  /** The till's own id for the sale, so a resend never creates a second one. */
  clientReference?: string;
  /** An owner or manager entering a sale made on an earlier day. The server refuses it from a Seller. */
  lateEntry?: boolean;
  items: SaleItemRequest[];
}

export interface SaleItemResponse {
  id: string;
  drugId: string;
  quantity: number;
  isHalfDose?: boolean;
  unitPrice: number;
  discountAmount: number;
  lineTotal: number;
}

export interface SaleResponse {
  id: string;
  pharmacyId: string;
  branchId: string;
  soldBy: string;
  receiptNumber: string;
  /** ISO datetime string, e.g. "2026-02-25T14:30:00" */
  saleDate: string;
  status: SaleStatus;
  paymentMethod: SalePaymentMethod;
  paymentProvider?: SalePaymentProvider | null;
  paymentReference?: string | null;
  /** Set when the reference was already used by another sale in the last 30 days. */
  warnings?: string[];
  /** Sum of all item line totals before sale-level discount */
  totalAmount: number;
  discountAmount: number;
  netAmount: number;
  amountPaid: number;
  changeAmount: number;
  notes: string | null;
  voidReason: string | null;
  items: SaleItemResponse[];
}

export interface SaleSummaryResponse {
  id: string;
  branchId: string;
  soldBy: string;
  receiptNumber: string;
  /** ISO datetime string */
  saleDate: string;
  status: SaleStatus;
  paymentMethod: SalePaymentMethod;
  paymentProvider?: SalePaymentProvider | null;
  paymentReference?: string | null;
  /** The server sends decimal strings ("2000.00"); wrap in Number() before doing arithmetic. */
  netAmount: number;
  /** Number of lines on the receipt. */
  totalItems: number;
  branchName?: string | null;
  /** What was sold, so a receipt row can show it without opening the receipt. */
  items?: { drugId: string; drugName: string | null; quantity: number; isHalfDose: boolean; lineTotal: number }[];
  /** The business day the sale is counted on (Y-m-d); after midnight it can be the day before the sale time. */
  businessDate?: string | null;
  /** Set when Gene Pharmacy support moved the sale to another business day. */
  businessDateMovedAt?: string | null;
  /** Manager / Approved / Delayed when the sale reached the books after the day it was made on. */
  lateKind?: "Manager" | "Approved" | "Delayed" | null;
}

/** GET /pharmacies/{id}/business-day: what "today" means for the shop right now. */
export interface BusinessDay {
  date: string;
  calendarDate: string;
  cutoffTime: string;
  stillOpenPastDayEnd: boolean;
  branchId: string | null;
  serverTime: string;
}

export interface MoveSalesDayResult {
  moved: number;
  unchanged: number;
  targetDate: string;
  fromDates: Record<string, number>;
}

export interface MaintenanceField {
  name: string;
  label: string;
  type: "pharmacy" | "branch" | "date" | "boolean" | "text";
  required: boolean;
  help?: string;
}

export interface MaintenanceTask {
  key: string;
  label: string;
  description: string;
  fields: MaintenanceField[];
  supportsDryRun: boolean;
}

export type MaintenanceRunStatus = "Pending" | "Running" | "Completed" | "Failed" | "Cancelled";

export interface MaintenanceRun {
  id: string;
  task: string;
  taskLabel: string;
  params: Record<string, string>;
  pharmacyName: string | null;
  status: MaintenanceRunStatus;
  dryRun: boolean;
  progressDone: number;
  progressTotal: number;
  result: Record<string, unknown> | null;
  error: string | null;
  reason: string;
  requestedByEmail: string | null;
  cancelRequested: boolean;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface VoidSaleRequest {
  reason: string;
}

// ─── Shift ───────────────────────────────────────────────────────────────────

export type ShiftStatus = "Open" | "Closed" | "Suspended";

export interface OpenShiftRequest {
  branchId: string;
  openingCash: number;
  notes?: string;
}

export interface CloseShiftRequest {
  closingCash: number;
  /** alias for closingCash */
  closingFloat?: number;
  notes?: string;
}

export interface ShiftResponse {
  id: string;
  pharmacyId: string;
  branchId: string;
  openedBy: string | null;
  closedBy: string | null;
  status: ShiftStatus;
  openedAt: string;
  closedAt: string | null;
  openingCash: number;
  closingCash: number | null;
  expectedCash: number | null;
  cashDiscrepancy: number | null;
  totalSalesCount: number;
  totalSalesAmount: number | null;
  notes: string | null;
  /** The day this shift's sales are counted on (Y-m-d). It stays that day past midnight until the shift is closed. */
  businessDate?: string | null;
  /** True when the system closed the shift because nobody did; the cash was not counted. */
  autoClosed?: boolean;
  /** Open shift still trading on a day the calendar has already moved past. */
  pastCalendarDay?: boolean;
  /** When the system will close an open shift on its own. */
  autoCloseAt?: string | null;
}

// ─── Supplier ─────────────────────────────────────────────────────────────────

export type SupplierStatus = "Active" | "Suspended" | "Inactive";

export type SupplierPaymentMethod = "Cash" | "BankTransfer" | "MobileMoney" | "Cheque";

export interface SupplierResponse {
  id: string;
  pharmacyId: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  taxNumber: string | null;
  status: SupplierStatus;
  notes: string | null;
  outstandingBalance: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupplierRequest {
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  country?: string;
  taxNumber?: string;
  notes?: string;
}

export interface UpdateSupplierRequest {
  name?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  country?: string;
  taxNumber?: string;
  notes?: string;
}

export interface RecordPaymentRequest {
  amount: number;
  paymentMethod: SupplierPaymentMethod;
  reference?: string;
  notes?: string;
  paymentDate: string;
}

export interface SupplierPaymentResponse {
  id: string;
  pharmacyId: string;
  supplierId: string;
  amount: number;
  paymentMethod: SupplierPaymentMethod;
  reference: string | null;
  notes: string | null;
  paymentDate: string;
  recordedBy: string | null;
  createdAt: string;
}

// ─── Purchase Order ───────────────────────────────────────────────────────────

export type PurchaseOrderStatus =
  | "Draft"
  | "Ordered"
  | "PartiallyReceived"
  | "Received"
  | "Cancelled";

export interface PurchaseOrderItemRequest {
  drugId: string;
  quantityOrdered: number;
  unitPrice: number;
}

export interface CreatePurchaseOrderRequest {
  supplierId: string;
  branchId: string;
  orderNumber: string;
  orderDate: string;
  expectedDate?: string;
  notes?: string;
  items: PurchaseOrderItemRequest[];
}

export interface ReceiveItemRequest {
  drugId: string;
  quantityReceived: number;
  /** Expiry date printed on the delivery (YYYY-MM-DD). Creates a batch with the received units. */
  expiryDate?: string;
  batchNumber?: string;
}

export interface PurchaseOrderSummaryResponse {
  id: string;
  supplierId: string;
  branchId: string;
  orderNumber: string;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDate: string | null;
  totalAmount: number;
  totalItems: number;
  createdAt: string;
}

export interface PurchaseOrderItemResponse {
  id: string;
  drugId: string;
  drugName: string;
  quantityOrdered: number;
  quantityReceived: number;
  unitPrice: number;
  lineTotal: number;
}

export interface PurchaseOrderResponse {
  id: string;
  pharmacyId: string;
  supplierId: string;
  branchId: string;
  orderNumber: string;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDate: string | null;
  notes: string | null;
  totalAmount: number;
  items: PurchaseOrderItemResponse[];
  createdAt: string;
  updatedAt: string;
}

// ─── Reports ──────────────────────────────────────────────────────────────────

export interface SalesSummaryReport {
  totalSales: number;
  totalRevenue: number;
  totalDiscount: number;
  avgSaleValue: number;
  activeBranches: number;
}

export interface DailySalesRow {
  date: string;
  salesCount: number;
  grossRevenue: number;
  totalDiscount: number;
  netRevenue: number;
  /** alias for netRevenue used in charts */
  revenue: number;
}

export interface TopDrugRow {
  drugId: string;
  drugName: string;
  totalQuantitySold: number;
  /** alias for totalQuantitySold */
  totalQuantity: number;
  totalRevenue: number;
}

export interface PaymentBreakdownRow {
  paymentMethod: SalePaymentMethod;
  count: number;
  total: number;
  /** alias for total */
  totalAmount: number;
  percentage: number;
}

export interface InventorySummaryReport {
  totalDrugs: number;
  totalUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface PurchaseSummaryReport {
  pharmacyId: string;
  from: string;
  to: string;
  totalOrders: number;
  totalSpend: number;
}

// ─── Notification ─────────────────────────────────────────────────────────────

export type NotificationType =
  | "LowStock"
  | "ExpiryAlert"
  | "SaleProcessed"
  | "OrderReceived"
  | "SystemAlert"
  | "StockShortfall"
  /** The day is still open and the system will close it soon without a cash count. */
  | "DayNotClosed";

export type NotificationStatus = "Pending" | "Sent" | "Failed";

export interface NotificationResponse {
  id: string;
  pharmacyId: string;
  type: NotificationType;
  channel: string;
  status: NotificationStatus;
  title: string;
  message: string | null;
  referenceId: string | null;
  createdAt: string;
}

export interface NotificationSummaryResponse {
  unreadCount: number;
  /** What the server actually sends: notifications still waiting to be read. */
  pendingCount?: number;
  totalCount: number;
  latestUnread: Array<{
    id: string;
    type: NotificationType;
    title: string;
    status: string;
    createdAt: string;
  }>;
  latestItems: Array<{
    id: string;
    type: NotificationType;
    title: string;
    status: string;
    createdAt: string;
  }>;
}

// ─── Audit Log ────────────────────────────────────────────────────────────────

/**
 * What happened, as the backend records it (e.g. "SaleVoided", "DrugUpdated", "Login"). The list of
 * values that really exist comes from the facets endpoint, not from a fixed list here.
 */
export type AuditAction = string;

export interface AuditLogResponse {
  id: string;
  /** null for platform-level events (a SuperAdmin signing in, a plan price changing). */
  pharmacyId: string | null;
  /** Only on the platform-wide (SuperAdmin) listing. */
  pharmacyName?: string | null;
  actorId: string | null;
  /** null when the system itself did it (e.g. a confirmed payment extending a subscription). */
  actorEmail: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string | null;
  description: string;
  ipAddress: string | null;
  /** Why a platform admin did it (typed by them), when the action needs one. */
  reason?: string | null;
  /** What it looked like before / after, for sensitive changes. */
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  createdAt: string;
}

export interface AuditLogSummaryResponse {
  totalCount: number;
  latestItems: AuditLogResponse[];
}

/** The actions and entity types that exist in the log, for filter dropdowns. */
export interface AuditFacets {
  actions: string[];
  entityTypes: string[];
}

export type SystemWarningLevel = "critical" | "warning" | "info";

/** Live measurements from GET /admin/system. Nothing in it is a fixed claim. */
/** Platform-wide numbers for the admin dashboard. Money arrives as decimal strings. */
export interface AdminOverview {
  sales: { todayCount: number; todayRevenue: string; last30Count: number; last30Revenue: string; allTimeCount: number; allTimeRevenue: string };
  inventory: { drugs: number; branches: number };
  topPharmacies: { pharmacyId: string; name: string; sales: number; revenue: string }[];
  signups: { month: string; label: string; count: number }[];
  attention: { pharmacyId: string; name: string; city: string | null; reason: string }[];
  actions: AdminActions;
}

export interface AdminActionPharmacy {
  pharmacyId: string;
  name: string;
  city: string | null;
  since: string | null;
  detail?: string;
  plan?: string;
}

/** Everything waiting for a decision, each with the first few items and a count. */
export interface AdminActions {
  pendingPharmacies: { count: number; items: AdminActionPharmacy[] };
  paymentRequests: {
    count: number;
    items: { paymentId: string; pharmacyId: string; name: string; amount: string; planType: string | null; since: string | null }[];
  };
  expiringSubscriptions: { count: number; items: AdminActionPharmacy[] };
  endedSubscriptions: { count: number; items: AdminActionPharmacy[] };
  suspendedPharmacies: { count: number; items: AdminActionPharmacy[] };
  systemProblems: { count: number; items: { level: string; message: string }[] };
  security: {
    twoFactorEnabled: boolean | null;
    recentEvents: { id: string; action: string; actorEmail: string | null; description: string; ipAddress: string | null; createdAt: string | null }[];
  };
}

export interface TwoFactorStatus {
  enabled: boolean;
  recoveryCodesLeft: number;
}

export interface TwoFactorChallenge {
  twoFactorRequired: true;
  challengeToken: string;
  email: string;
}

export interface SupportSession {
  id: string;
  pharmacyId: string;
  pharmacyName: string | null;
  adminEmail: string;
  reason: string;
  startedAt: string;
  expiresAt: string;
  endedAt: string | null;
  active: boolean;
  writeCount: number;
}

export interface BulkResult {
  action: string;
  done: number;
  skipped: number;
  results: { id: string; name: string | null; ok: boolean; message: string }[];
}

export interface BusinessReport {
  range: { from: string; to: string };
  revenue: {
    total: string;
    payments: number;
    allTime: string;
    byMonth: { month: string; label: string; amount: string; payments: number }[];
    byMethod: { method: string; payments: number; amount: string }[];
  };
  customers: { payingNow: number; onTrialNow: number; estimatedMonthlyRecurring: string; averagePerPayingPharmacy: string };
  growth: { newPharmacies: number; newApproved: number; totalPharmacies: number; activePharmacies: number };
  churn: {
    lostPharmacies: number;
    lostPaying: number;
    closedOrSuspended: number;
    items: { pharmacyId: string; name: string; endedOn: string; plan: string; wasPaying: boolean }[];
  };
  trials: { started: number; converted: number; conversionPercent: number | null; convertedNames: string[] };
  topPayers: { pharmacyId: string; name: string; amount: string; payments: number }[];
}

export interface BackupRunInfo {
  status: "success" | "failed" | "partial" | string;
  at: string;
  /** For a restore test: full = loaded into a scratch database, structural = the file was read and checked. */
  method: string | null;
  message: string | null;
  offServer: boolean;
  sizeKb: number | null;
}

export interface SystemStatus {
  checkedAt: string;
  application: {
    environment: string;
    debug: boolean;
    laravel: string;
    php: string;
    timezone: string;
    url: string;
  };
  database: { reachable: boolean; driver: string; version: string | null; latencyMs: number | null };
  migrations: { applied: number | null; pending: number | null; latest: string | null };
  cache: { store: string; working: boolean };
  scheduler: { lastRunAt: string | null; running: boolean };
  backups: {
    latestAt: string | null;
    latestSizeKb: number | null;
    count: number;
    offServerCopy: boolean;
    lastRun: BackupRunInfo | null;
    lastRestoreTest: BackupRunInfo | null;
  };
  payments: {
    gateway: string;
    configured: boolean;
    checksumEnabled: boolean;
    webhookUrl: string;
    pendingCount: number | null;
    oldestPendingAt: string | null;
  };
  errorTracking: { configured: boolean };
  security: { https: boolean; trustedProxiesConfigured: boolean; frontendProxySecretConfigured: boolean };
  authentication: { accessTokenMinutes: number; refreshTokenDays: number };
  platform: {
    pharmacies: Record<string, number>;
    users: { total: number; enabled: number; disabled: number };
    subscriptions: Record<string, number>;
    plans: { planType: string; active: boolean }[];
  } | null;
  warnings: { level: SystemWarningLevel; message: string }[];
}

// ─── Subscription ─────────────────────────────────────────────────────────────

export type PlanType = "Basic" | "Standard" | "Premium" | "Trial";
export type SubscriptionStatus =
  | "Trial"
  | "Active"
  | "GracePeriod"
  | "Expired"
  | "Suspended";

export interface SubscriptionResponse {
  id: string;
  pharmacyId: string;
  planType: PlanType;
  status: SubscriptionStatus;
  startDate: string;
  endDate: string;
  graceEndDate: string | null;
  paymentReference: string | null;
  /** Whole days left until endDate (0 once it has passed). */
  daysRemaining?: number;
  accessGranted: boolean;
  createdAt: string;
  updatedAt: string;
}

// ─── Expiry & Batches ─────────────────────────────────────────────────────────

export type BatchStatus = "Active" | "Depleted" | "Expired" | "Quarantined";

export interface StockBatchResponse {
  id: string;
  pharmacyId: string;
  drugId: string;
  drugName: string;
  branchId: string;
  branchName: string;
  batchNumber: string;
  expiryDate: string;
  initialQuantity: number;
  remainingQuantity: number;
  status: BatchStatus;
  createdAt: string;
}

export interface CreateStockBatchRequest {
  drugId: string;
  branchId: string;
  /** Generated when left empty. */
  batchNumber?: string;
  expiryDate: string;
  initialQuantity: number;
}

export interface NearExpiryItemResponse {
  drugId: string;
  drugName: string;
  branchName: string;
  batchNumber: string;
  expiryDate: string;
  daysUntilExpiry: number;
  remainingQuantity: number;
  suggestedMarkdownPrice: number;
  originalPrice: number;
}

export interface ExpiryDashboardResponse {
  expiredCount: number;
  expiringIn7Days: number;
  expiringIn30Days: number;
  expiringIn90Days: number;
  totalAtRiskValue: number;
  nearExpiryItems: NearExpiryItemResponse[];
}

export type ReorderUrgency = "Critical" | "High" | "Medium" | "Low";
export type RecommendationStatus = "Pending" | "Accepted" | "Dismissed" | "Superseded";

export interface ReorderRecommendationResponse {
  id: string;
  drugId: string;
  drugName: string;
  branchName: string;
  currentStock: number;
  avgDailyUsage: number;
  daysOfStockRemaining: number;
  suggestedQuantity: number;
  urgency: ReorderUrgency;
  status: RecommendationStatus;
  createdAt: string;
}

// ─── Customer ─────────────────────────────────────────────────────────────────

export interface CustomerResponse {
  id: string;
  pharmacyId: string;
  name: string;
  phone: string | null;
  email: string | null;
  smsOptIn: boolean;
  whatsappOptIn: boolean;
  notes: string | null;
  createdAt: string;
}

export interface CreateCustomerRequest {
  name: string;
  phone?: string;
  email?: string;
  smsOptIn?: boolean;
  whatsappOptIn?: boolean;
  notes?: string;
}

export interface UpdateCustomerRequest {
  name?: string;
  phone?: string;
  email?: string;
  smsOptIn?: boolean;
  whatsappOptIn?: boolean;
  notes?: string;
}

export interface CustomerFavoriteResponse {
  drugId: string;
  drugName: string;
  purchaseCount: number;
  usualQuantity: number;
  lastPurchasedAt: string;
}

export interface RefillHistoryResponse {
  id: string;
  drugId: string;
  drugName: string;
  quantity: number;
  dosagePerDay: number;
  purchasedAt: string;
  nextRefillDate: string;
  reminderSent: boolean;
}

// ─── Loyalty ──────────────────────────────────────────────────────────────────

export type LoyaltyTier = "Bronze" | "Silver" | "Gold" | "Platinum";
export type LoyaltyTransactionType = "Earn" | "Redeem" | "Bonus" | "Expiry" | "Adjustment";

export interface LoyaltyAccountResponse {
  id: string;
  customerId: string;
  customerName: string;
  pharmacyId: string;
  pointsBalance: number;
  lifetimePointsEarned: number;
  tier: LoyaltyTier;
  pointsToNextTier: number;
  createdAt: string;
}

export interface LoyaltyTransactionResponse {
  id: string;
  loyaltyAccountId: string;
  type: LoyaltyTransactionType;
  points: number;
  balanceAfter: number;
  description: string;
  referenceId: string | null;
  createdAt: string;
}

export interface RedeemPointsRequest {
  points: number;
  description?: string;
}

// ─── Analytics ────────────────────────────────────────────────────────────────

/** Money values are decimal strings from the API (e.g. "2000.00"); convert with Number() to display. */
export interface DailySummaryResponse {
  date: string;
  sales: {
    todayCount: number;
    yesterdayCount: number;
    todayRevenue: string;
    yesterdayRevenue: string;
    revenueChange: string;
    totalCost: string;
    grossProfit: string;
    marginPct: string;
    voidedCount: number;
    discounts: string;
  };
  inventory: {
    lowStockCount: number;
    outOfStockCount: number;
    nearExpiryCount: number;
    expiredCount: number;
    expiryLoss: string;
  };
  alerts: {
    criticalReorderCount: number;
    marginLeakageCount: number;
    discountAbuseCount: number;
  };
}

export interface DeadStockItemResponse {
  drugId: string;
  drugName: string;
  genericName: string | null;
  branchId: string;
  branchName: string | null;
  currentStock: number;
  daysSinceLastSale: number;
  lastSoldAt: string | null;
  stockValue: string;
  sellingPrice: string;
  buyingPrice: string | null;
}

export interface MarginLeakageAlertResponse {
  saleId: string;
  receiptNumber: string;
  drugId: string;
  drugName: string;
  quantity: number;
  unitPrice: string;
  buyingPrice: string;
  lossPerUnit: string;
  totalLoss: string;
  soldBy: string | null;
  saleDate: string;
}

export interface BranchScorecardResponse {
  branchId: string;
  branchName: string;
  totalRevenue: string;
  totalCost: string;
  grossProfit: string;
  marginPct: string;
  totalTransactions: number;
  lowStockCount: number;
  outOfStockCount: number;
  stockoutEvents: number;
  averageTransactionValue: string;
}

export interface SellerPerformanceResponse {
  sellerId: string | null;
  sellerName: string;
  role: string | null;
  branchId: string;
  branchName: string | null;
  totalTransactions: number;
  totalRevenue: string;
  totalCost: string;
  grossProfit: string;
  marginPct: string;
  averageTransactionValue: string;
  discounts: string;
  voidedCount: number;
}

// ─── Payment ──────────────────────────────────────────────────────────────────

// Billing: the pharmacy's own Gene Pharmacy subscription, paid for with ClickPesa mobile money.
// (ClickPesa is never used at the till.)
export type BillingPlan = "Basic" | "Standard" | "Premium";
/** Requested = the owner asked for a plan and says they paid; Rejected = Gene Pharmacy declined it. */
export type PaymentStatus = "Pending" | "Requested" | "Completed" | "Failed" | "Cancelled" | "Reversed" | "Rejected";
/** A subscription is bought by the week or by the month. */
export type BillingPeriodUnit = "week" | "month";

/** A plan as the SuperAdmin sees it (including plans that are switched off). */
export interface AdminBillingPlan {
  planType: BillingPlan;
  /** Whole TZS per month, as a string. */
  monthlyPrice: string;
  /** Whole TZS per week; null when the plan is not sold weekly. */
  weeklyPrice: string | null;
  /** Most active accounts (owner included) the plan allows; null means unlimited. */
  maxUsers: number | null;
  /** Most active branches the plan allows; null means unlimited. */
  maxBranches: number | null;
  /** Whether the plan includes expense management. */
  expensesEnabled: boolean;
  active: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface BillingPlanOffer {
  planType: BillingPlan;
  /** Whole TZS per month, as a string. */
  monthlyPrice: string;
  /** Whole TZS per week, as a string; null when this plan is only sold monthly. */
  weeklyPrice: string | null;
  /** Most active accounts (owner included) the plan allows; null means unlimited. */
  maxUsers: number | null;
  /** Most active branches the plan allows; null means unlimited. */
  maxBranches: number | null;
  /** Whether the plan includes expense management. */
  expensesEnabled: boolean;
}

export interface BillingOverview {
  subscription: SubscriptionResponse | null;
  plans: BillingPlanOffer[];
  /** How many weeks / months can be bought in one payment. */
  durations: Record<BillingPeriodUnit, number[]>;
  currency: string;
  /** False until ClickPesa credentials and at least one plan price are configured on the server. */
  paymentsEnabled: boolean;
  /** Where to pay by hand (Lipa number) when the ClickPesa prompt cannot be used; null if none is configured. */
  manualPayment: { lipaNumber: string; accountName: string; network: string } | null;
}

/** How a subscription was paid: mobile money in the app, cash recorded by Gene Pharmacy, or a free promotion. */
export type PaymentMethod = "ClickPesa" | "MobileMoney" | "Cash" | "Promotion";

export interface SubscriptionPaymentResponse {
  id: string;
  pharmacyId: string;
  purpose: "Subscription" | null;
  planType: BillingPlan | null;
  periodUnit: BillingPeriodUnit;
  periodCount: number | null;
  /** Ready to show, e.g. "2 weeks" or "5 months". */
  periodLabel: string;
  method: PaymentMethod | null;
  /** Mobile network chosen by ClickPesa, e.g. "TIGO-PESA". */
  channel: string | null;
  status: PaymentStatus;
  /** Whole TZS, as a string. */
  amount: string;
  currency: string;
  phoneNumber: string | null;
  internalReference: string;
  /** The owner's own reference: mobile-money transaction ID or cash receipt number. */
  externalReference: string | null;
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
}

/** A payment as the SuperAdmin sees it: with the pharmacy, who recorded it, and any private note. */
export interface AdminPaymentResponse extends SubscriptionPaymentResponse {
  pharmacyName: string | null;
  /** Receipt / reference written down when the entry was made. */
  externalReference: string | null;
  note: string | null;
  recordedBy: string | null;
}

export interface AdminPaymentSummary {
  from: string;
  to: string;
  /** Whole TZS actually received (cash + mobile money). Promotions are free and failed/voided entries do not count. */
  received: string;
  completedCount: number;
  byMethod: { method: PaymentMethod; count: number; total: string }[];
  pendingCount: number;
  /** Plan requests waiting for a SuperAdmin to confirm the money arrived. */
  requestedCount: number;
  failedCount: number;
  voidedCount: number;
}

/** A subscription row on the SuperAdmin list, with the pharmacy's name and what it has paid. */
export interface AdminSubscriptionRow extends SubscriptionResponse {
  pharmacyName: string | null;
  payments: {
    totalPaid: string;
    paymentCount: number;
    lastPayment: {
      method: PaymentMethod;
      amount: string;
      planType: BillingPlan | null;
      periodUnit: BillingPeriodUnit;
      periodCount: number | null;
      at: string | null;
    } | null;
  };
}

export interface GrantAccessRequest {
  pharmacyId: string;
  kind: "Cash" | "Promotion";
  planType: BillingPlan;
  periodUnit: BillingPeriodUnit;
  /** 1 to 52 weeks, or 1 to 24 months. */
  periodCount: number;
  /** Cash only. Leave out to use the plan's list price for that period. */
  amount?: number;
  /** Receipt number for cash. */
  reference?: string;
  /** Required for a promotion (why); optional for cash. Private to Gene Pharmacy staff. */
  note?: string;
}

/** The owner picks a plan and says how they paid; a SuperAdmin confirms before access starts. */
export interface RequestSubscriptionRequest {
  planType: BillingPlan;
  periodUnit: BillingPeriodUnit;
  periodCount: number;
  method: "MobileMoney" | "Cash";
  /** Mobile-money transaction ID or cash receipt number, if they have one. */
  reference?: string;
  note?: string;
}

export interface PayForSubscriptionRequest {
  planType: BillingPlan;
  periodUnit: BillingPeriodUnit;
  periodCount: number;
  phoneNumber: string;
}

// ─── POS ──────────────────────────────────────────────────────────────────────

export interface BarcodeLookupResponse {
  drugId: string;
  name: string;
  genericName: string | null;
  barcode: string;
  unit: string;
  unitSize: string | null;
  sellingPrice: number;
  allowsHalfDose?: boolean;
  halfDosePrice?: number | null;
  stockAvailable: number;
  requiresPrescription: boolean;
}

export interface RepeatPrescriptionResponse {
  previousSaleId: string;
  receiptNumber: string;
  saleDate: string;
  items: Array<{
    drugId: string;
    drugName: string;
    quantity: number;
    unitPrice: number;
    inStock: boolean;
  }>;
}

// ─── Admin Stats ──────────────────────────────────────────────────────────────

export interface AdminUserStats {
  total: number;
  owners: number;
  managers: number;
  sellers: number;
  enabled: number;
  disabled: number;
}

export interface AdminSubscriptionStats {
  total: number;
  trial: number;
  active: number;
  gracePeriod: number;
  expired: number;
  suspended: number;
}

/** What limits apply to one pharmacy: its plan's, any override the SuperAdmin set, and current usage. Null limit = unlimited. */
export interface PharmacyLimits {
  planType: BillingPlan | null;
  plan: { maxUsers: number | null; maxBranches: number | null };
  overrides: { maxUsers: boolean; maxBranches: boolean };
  effective: { maxUsers: number | null; maxBranches: number | null };
  usage: { users: number; branches: number };
}


// ─── Expenses ─────────────────────────────────────────────────────────────────

export type ExpensePaymentMethod = "Cash" | "MobileMoney" | "Bank" | "Other";
export type ExpenseStatus = "Recorded" | "Voided";

export interface ExpenseCategory {
  id: string;
  name: string;
  active: boolean;
}

export interface ExpenseResponse {
  id: string;
  branchId: string;
  branchName: string | null;
  categoryId: string;
  categoryName: string | null;
  /** Decimal string, e.g. "25000.00". */
  amount: string;
  /** YYYY-MM-DD */
  expenseDate: string;
  description: string | null;
  paymentMethod: ExpensePaymentMethod;
  reference: string | null;
  status: ExpenseStatus;
  voidReason: string | null;
  voidedBy: string | null;
  voidedAt: string | null;
  recordedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateExpenseRequest {
  /** Omit for a seller or branch manager: it defaults to their own branch. */
  branchId?: string;
  categoryId: string;
  amount: number;
  expenseDate?: string;
  description?: string;
  paymentMethod?: ExpensePaymentMethod;
  reference?: string;
}

export type UpdateExpenseRequest = Partial<CreateExpenseRequest>;

export interface ExpenseBucket {
  id: string | null;
  name: string;
  total: string;
  count: number;
  sharePct: string;
}

export interface ExpenseSummary {
  from: string;
  to: string;
  total: string;
  count: number;
  previousTotal: string;
  byCategory: ExpenseBucket[];
  byBranch: ExpenseBucket[];
  byPaymentMethod: ExpenseBucket[];
  byDay: { date: string; total: string }[];
}

export interface ProfitReport {
  from: string;
  to: string;
  revenue: string;
  costOfGoods: string;
  grossProfit: string;
  /** Null when the plan does not include expense management. */
  expenses: string | null;
  netProfit: string | null;
  netMarginPct: string | null;
  byBranch: {
    branchId: string;
    branchName: string;
    revenue: string;
    costOfGoods: string;
    grossProfit: string;
    expenses: string | null;
    netProfit: string | null;
  }[];
}

/** Platform-wide switches a SuperAdmin controls from Admin > Settings. */
export interface AdminPlatformSettings {
  /** "auto": a new pharmacy is approved at once. "manual": it waits for a SuperAdmin. */
  pharmacyApprovalMode: "auto" | "manual";
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface CashFlowDay {
  date: string;
  moneyIn: { cash: string; mobileMoney: string; card: string; other: string; total: string };
  /** Sold on credit or insurance: income, but the money has not arrived yet. */
  onAccount: string;
  /** Null when the plan does not include expense management. */
  moneyOut: { cash: string; mobileMoney: string; bank: string; other: string; total: string } | null;
  net: string | null;
  /** Cash sales less expenses paid in cash: what the drawer gained or lost. */
  netCash: string | null;
}

export interface CashFlowReport {
  from: string;
  to: string;
  expensesIncluded: boolean;
  totals: Omit<CashFlowDay, "date">;
  days: CashFlowDay[];
}

// ─── Sales by day, profit breakdown, stock insights ─────────────────────────
// Money arrives as decimal strings ("3000.00"); wrap in Number() before arithmetic.

export interface SalesDayRow {
  /** YYYY-MM-DD in the shop's timezone. */
  date: string;
  salesCount: number;
  voidedCount: number;
  revenue: string;
  /** Null for Sellers. */
  cost: string | null;
  /** Null for Sellers. */
  profit: string | null;
}

export interface SalesDaysResponse {
  from: string;
  to: string;
  timezone: string;
  totals: Omit<SalesDayRow, "date">;
  /** Newest day first; only days that had sales. */
  days: SalesDayRow[];
}

export type ProfitGroup = "day" | "week" | "month";

export interface ProfitPeriodRow {
  /** A date, the Monday a week starts on, or "YYYY-MM". */
  period: string;
  group: ProfitGroup;
  salesCount: number;
  revenue: string;
  cost: string;
  profit: string;
}

export interface ProfitProductRow {
  drugId: string;
  drugName: string;
  unit: string | null;
  unitsSold: number;
  revenue: string;
  cost: string;
  profit: string;
  marginPct: string | number | null;
}

export interface ProfitBreakdownResponse {
  from: string;
  to: string;
  group: ProfitGroup;
  revenue: string;
  cost: string;
  profit: string;
  marginPct: string | number | null;
  /** Newest first. */
  periods: ProfitPeriodRow[];
  /** Best profit first. */
  products: ProfitProductRow[];
}

export interface InventoryInsightsResponse {
  branchId: string | null;
  products: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  totalUnits: number;
  costValue: string;
  retailValue: string;
  expectedProfit: string;
  missingBuyingPrice: number;
  missingSellingPrice: number;
  expiringSoon: { batches: number; costValue: string; days: number };
  expired: { batches: number; costValue: string };
  runningOut: { drugId: string; drugName: string; unit: string | null; quantity: number; soldPerDay: number | string; daysLeft: number | string | null }[];
  topValue: { drugId: string; drugName: string; unit: string | null; quantity: number; costValue: string; retailValue: string }[];
  categories: { category: string | null; products: number; lowOrOut: number; costValue: string }[];
}

export type StockStatusFilter = "low" | "out" | "ok";

// ─── Owner dashboard ─────────────────────────────────────────────────────────
// GET dashboard/owner — one cached response for the Owner/Manager home screen. Money values are
// decimal strings ("4000.00"); counts are integers.

export interface DashboardDay {
  date: string;
  revenue: string;
  salesCount: number;
  voidedCount: number;
  cost: string;
  profit: string;
  avgSale: string;
}

export interface DashboardSpan {
  from: string;
  to: string;
  revenue: string;
  profit: string;
  salesCount: number;
}

export interface DashboardTopProduct {
  drugId: string;
  drugName: string;
  unit: string | null;
  unitsSold: number;
  revenue: string;
  profit: string;
}

/** A product that sells often: ranked by how many sales it was in, with units, its share of the period's sales and what is left. */
export interface DashboardFastProduct {
  drugId: string;
  drugName: string;
  unit: string | null;
  /** In how many sales the product was sold. */
  timesSold: number;
  unitsSold: number;
  revenue: string;
  /** Share of the period's sales that included the product, in percent. */
  sharePercent: number;
  stockLeft: number;
}

export interface DashboardSetupItem {
  key: "branch" | "drugs" | "stock" | "sellingPrices" | "buyingPrices" | "firstSale" | "secondUser" | string;
  label: string;
  done: boolean;
}

export interface OwnerDashboardResponse {
  generatedAt: string;
  timezone: string;
  /** "Today" is the business day: it stays on the open day past midnight until the shop closes it. */
  businessDay?: { date: string; calendarDate: string; stillOpenPastDayEnd: boolean; cutoffTime: string };
  branchId: string | null;
  cacheSeconds: number;
  today: DashboardDay;
  yesterday: DashboardDay;
  sameDayLastWeek: { date: string; revenue: string; salesCount: number };
  /** Always 24 entries, hour 0 to 23 in the shop's timezone. */
  hourly: { hour: number; revenue: string; salesCount: number }[];
  week: { thisWeek: DashboardSpan; lastWeek: DashboardSpan };
  month: { thisMonth: DashboardSpan; lastMonth: DashboardSpan };
  /** Always 14 entries, oldest first; the last one is today. */
  daily: { date: string; revenue: string; profit: string; salesCount: number }[];
  topProducts: { today: DashboardTopProduct[]; last7Days: DashboardTopProduct[] };
  /** Absent when the server is older than this feature. */
  fastMoving?: { today: DashboardFastProduct[]; last7Days: DashboardFastProduct[]; last30Days: DashboardFastProduct[] };
  /** Empty when one branch is shown or the pharmacy has a single branch. */
  branches: { branchId: string; branchName: string; revenue: string; salesCount: number; profit: string }[];
  sellers: {
    userId: string | null;
    name: string;
    branchId: string | null;
    branchName: string | null;
    revenue: string;
    salesCount: number;
    voidedCount: number;
    profit: string;
  }[];
  attention: {
    outOfStockSelling: { count: number; top: { drugId: string; drugName: string; soldLast30: number }[] };
    runningOut: { drugId: string; drugName: string; unit: string | null; quantity: number; daysLeft: number }[];
    lowStockCount: number;
    outOfStockCount: number;
    expiringSoon: { batches: number; costValue: string; days: number };
    expired: { batches: number; costValue: string };
    belowCostSales: number;
    missingBuyingPrice: number;
    voidedToday: number;
    unusualDiscountCount: number;
    openShifts: { shiftId: string; branchName: string | null; userName: string | null; openedAt: string }[];
  };
  stock: { costValue: string; retailValue: string; products: number; inStock: number };
  setup: { items: DashboardSetupItem[]; doneCount: number; total: number };
  records: {
    bestDayRevenue: { date: string; revenue: string } | null;
    isBestDayThisMonth: boolean;
    isBestDayLast90: boolean;
  };
  streak: { daysWithSales: number };
}

// ─── End-of-day report, help requests and Gene Pharmacy notices ─────────────

/** GET /shifts/{id}/report. Money values are decimal strings. */
export interface ShiftReport {
  shift: ShiftResponse;
  branchName: string | null;
  pharmacyName: string | null;
  openedByName: string | null;
  closedByName: string | null;
  salesCount: number;
  salesTotal: string;
  byPaymentMethod: { method: string; count: number; amount: string }[];
  voidedCount: number;
  voidedAmount: string;
  expensesCount: number;
  expensesTotal: string;
  topItems: { name: string; quantity: number; amount: string }[];
  /** Sales recorded after the day was counted (late requests, back-entries, delayed tills), inside this shift's hours. */
  lateAfterCloseCount?: number;
  lateAfterCloseTotal?: string;
  lateAfterCloseCash?: string;
  /** The cash the drawer should hold once the late cash sales are counted in. */
  expectedCashWithLate?: string | null;
}

export interface LateSaleRequest {
  id: string;
  branchId: string;
  requestedBy: string;
  requestedByName: string | null;
  receiptNumber: string;
  saleDate: string;
  /** The day the sale will be counted on (Y-m-d). */
  businessDay: string;
  paymentMethod: SalePaymentMethod | null;
  totalAmount: string;
  items: { drugId: string; drugName: string; quantity: number; isHalfDose: boolean; unitPrice: string; lineTotal: string }[];
  notes: string | null;
  status: "Pending" | "Approved" | "Rejected";
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  saleId: string | null;
  createdAt: string;
}

export type SupportRequestKind = "MoveSales" | "ShiftCash" | "Other";
export type SupportRequestStatus = "Open" | "Resolved" | "Rejected";

export interface SupportRequest {
  id: string;
  pharmacyId: string;
  pharmacyName: string | null;
  branchId: string | null;
  kind: SupportRequestKind;
  message: string;
  businessDate: string | null;
  saleIds: string[];
  shiftId: string | null;
  status: SupportRequestStatus;
  requestedByName: string | null;
  adminNote: string | null;
  resolvedByEmail: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  level: "info" | "warning";
  startsAt: string;
  endsAt: string | null;
  /** Admin view only. */
  pharmacyIds?: string[];
  live?: boolean;
  createdByEmail?: string | null;
}
