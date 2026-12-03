"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Copy } from "lucide-react";
import { drugApi } from "@/api/drug.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiErrorMessage } from "@/lib/errors";
import { UNIT_OPTIONS } from "@/lib/drug-units";
import { useDebounced } from "@/lib/use-debounced";
import { money } from "@/components/expenses/format";
import { DUPLICATE_REASONS, selectClass } from "./format";
import { DrugStockPanel, PACK_TYPES, StockFields, emptyStockForm, stockUnits, useStockBranches, type StockForm } from "./drug-stock-fields";
import type { CategoryResponse, CreateDrugRequest, DrugResponse, PriceMode, UpdateDrugRequest } from "@/types";

/** Form fields are text so they can be emptied while typing; they are converted on submit. */
interface DrugForm {
  /** A service (injection, wound dressing...) has no stock, packs or doses. */
  isService: boolean;
  /** Services only: the saved price is filled in at the till, or the seller types it when selling. */
  priceMode: PriceMode;
  name: string;
  brand: string;
  genericName: string;
  barcode: string;
  categoryId: string;
  unit: string;
  unitsPerPack: string;
  packUnit: string;
  sellingPrice: string;
  allowsHalfDose: boolean;
  /** Empty means half of the selling price; type a higher number to add something on top. */
  halfDosePrice: string;
  buyingPrice: string;
  /** Prices are typed per single unit or per pack; they are always saved per unit. */
  priceBasis: "unit" | "pack";
  reorderLevel: string;
  requiresPrescription: boolean;
}

/** The packing and price choices of the last drug added on this computer: the next one usually comes the same way. */
const LAST_KEY = "gene:add-drug-defaults";
type Remembered = Pick<DrugForm, "unit" | "packUnit" | "unitsPerPack" | "priceBasis">;
function lastChoices(): Partial<Remembered> {
  try {
    return typeof window === "undefined" ? {} : JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}");
  } catch {
    return {};
  }
}
function rememberChoices(form: DrugForm) {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify({ unit: form.unit, packUnit: form.packUnit, unitsPerPack: form.unitsPerPack, priceBasis: form.priceBasis }));
  } catch {
    /* private mode */
  }
}

const emptyForm = (): DrugForm => ({
  isService: false, priceMode: "Fixed",
  name: "", brand: "", genericName: "", barcode: "", categoryId: "", unit: "tablet",
  unitsPerPack: "", packUnit: "",
  sellingPrice: "", allowsHalfDose: false, halfDosePrice: "", buyingPrice: "", priceBasis: "unit", reorderLevel: "10", requiresPrescription: false,
  ...lastChoices(),
});

const formFromDrug = (drug: DrugResponse): DrugForm => ({
  isService: drug.isService ?? false,
  priceMode: drug.priceMode ?? "Fixed",
  name: drug.name,
  brand: drug.brand ?? "",
  genericName: drug.genericName ?? "",
  barcode: drug.barcode ?? "",
  categoryId: drug.categoryId ?? "",
  unit: drug.unit,
  unitsPerPack: (drug.unitsPerPack ?? 1) > 1 ? String(drug.unitsPerPack) : "",
  // A drug sold in packs without a pack name is shown as a box, the usual case.
  packUnit: (drug.unitsPerPack ?? 1) > 1 ? drug.packUnit || "box" : "",
  sellingPrice: String(drug.sellingPrice),
  allowsHalfDose: drug.allowsHalfDose ?? false,
  halfDosePrice: drug.halfDosePrice == null ? "" : String(drug.halfDosePrice),
  buyingPrice: drug.buyingPrice === null ? "" : String(drug.buyingPrice),
  priceBasis: "unit",
  reorderLevel: String(drug.reorderLevel),
  requiresPrescription: drug.requiresPrescription,
});

interface DrugFormDialogProps {
  pharmacyId: string;
  open: boolean;
  /** The drug being changed, or null when adding a new one. */
  editing: DrugResponse | null;
  categories: CategoryResponse[];
  onClose: () => void;
  /** "This looks like one you already have": open that drug instead. */
  onOpenExisting: (drugId: string) => void;
  /** Open with the stock part in view (from the Stock column). */
  focusStock?: boolean;
}

export function DrugFormDialog({ pharmacyId, open, editing, categories, onClose, onOpenExisting, focusStock }: DrugFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${editing.name}` : "Add Drug or Service"}</DialogTitle>
        </DialogHeader>
        {/* Mounted per drug, so each opening starts from that drug's values. */}
        {open && (
          <DrugFormBody
            key={editing?.id ?? "new"}
            pharmacyId={pharmacyId}
            editing={editing}
            categories={categories}
            onClose={onClose}
            onOpenExisting={onOpenExisting}
            focusStock={focusStock}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function DrugFormBody({ pharmacyId, editing, categories, onClose, onOpenExisting, focusStock }: Omit<DrugFormDialogProps, "open">) {
  const qc = useQueryClient();
  const [form, setForm] = useState<DrugForm>(() => (editing ? formFromDrug(editing) : emptyForm()));
  // The stock on the shelf, entered with a new drug (an existing drug has its own count panel below).
  const stockBranches = useStockBranches(pharmacyId);
  const [stock, setStock] = useState<StockForm>(() => emptyStockForm());
  const stockForm = { ...stock, branchId: stock.branchId || stockBranches.initial };
  const activeCategories = categories.filter((c) => c.active || c.id === form.categoryId);

  // Warn (never block) when a new drug looks like one already in the list.
  const name = useDebounced(form.name.trim(), 400);
  const brand = useDebounced(form.brand.trim(), 400);
  const barcode = useDebounced(form.barcode.trim(), 400);
  const { data: similar } = useQuery({
    queryKey: ["drugs", pharmacyId, "similar", name, brand, barcode],
    queryFn: () => drugApi.similar(pharmacyId, { name: name || undefined, brand: brand || undefined, barcode: barcode || undefined }),
    enabled: !editing && (name.length >= 3 || brand.length >= 3 || barcode.length >= 3),
    staleTime: 30_000,
  });

  const saveMutation = useMutation({
    mutationFn: (payload: { create?: CreateDrugRequest; update?: UpdateDrugRequest }) =>
      editing && payload.update
        ? drugApi.update(pharmacyId, editing.id, payload.update)
        : drugApi.create(pharmacyId, payload.create!),
    onSuccess: (saved) => {
      const added = (saved as { openingStock?: { quantity: number } }).openingStock;
      if (!editing && !saved.isService) rememberChoices(form);
      toast.success(editing ? `${saved.name} updated` : saved.isService ? "Service added successfully"
        : added ? `${saved.name} added with ${added.quantity} ${saved.unit} in stock` : "Drug added successfully");
      qc.invalidateQueries({ queryKey: ["inventory", pharmacyId] });
      qc.invalidateQueries({ queryKey: ["drugs", pharmacyId] });
      onClose();
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, editing ? "Failed to update drug" : "Failed to add drug")),
  });

  const selling = Number(form.sellingPrice);
  const buying = form.buyingPrice.trim() === "" ? null : Number(form.buyingPrice);
  const packed = form.packUnit.trim() !== "";
  const unitsPerPack = packed ? Number(form.unitsPerPack) : 1;
  const sellsInPacks = packed && Number.isInteger(unitsPerPack) && unitsPerPack > 1;
  const packName = form.packUnit.trim() || "pack";
  // Prices typed per pack are saved per unit (TZS 15,000 a box of 100 = TZS 150 a tablet).
  const perPack = form.priceBasis === "pack" && sellsInPacks;
  const toUnit = (value: number) => (perPack ? Math.round((value / unitsPerPack) * 100) / 100 : value);
  const unitSelling = toUnit(selling);
  const unitBuying = buying === null ? null : toUnit(buying);
  const sellingRounded = perPack && Number.isFinite(selling) && Math.round(unitSelling * unitsPerPack * 100) !== Math.round(selling * 100);
  const halfDosePrice = form.halfDosePrice.trim() === "" ? unitSelling / 2 : Number(form.halfDosePrice);
  const sellsBelowCost = unitBuying !== null && Number.isFinite(unitSelling) && Number.isFinite(unitBuying) && unitSelling < unitBuying;
  const counted = stockUnits(stockForm, sellsInPacks ? unitsPerPack : 1, form.allowsHalfDose);

  const typedAtTill = form.isService && form.priceMode === "Manual";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // A service is only a name, a price (fixed, or typed when selling) and an optional cost of its materials.
    if (form.isService) {
      if (!form.name.trim()) {
        toast.error("Service name is required");
        return;
      }
      const hasPrice = form.sellingPrice.trim() !== "";
      if (!typedAtTill && (!hasPrice || !Number.isFinite(selling) || selling < 0)) {
        toast.error("Enter the price of this service");
        return;
      }
      if (hasPrice && (!Number.isFinite(selling) || selling < 0)) {
        toast.error("The suggested price must be 0 or more");
        return;
      }
      if (buying !== null && (!Number.isFinite(buying) || buying < 0)) {
        toast.error("The cost must be 0 or more (or left empty)");
        return;
      }
      const price = hasPrice ? selling : 0;
      if (editing) {
        saveMutation.mutate({
          update: {
            name: form.name.trim(),
            priceMode: form.priceMode,
            sellingPrice: price,
            buyingPrice: buying,
            barcode: form.barcode.trim() || null,
            categoryId: form.categoryId || null,
          },
        });
      } else {
        saveMutation.mutate({
          create: {
            isService: true,
            priceMode: form.priceMode,
            name: form.name.trim(),
            sellingPrice: hasPrice ? selling : undefined,
            buyingPrice: buying ?? undefined,
            barcode: form.barcode.trim() || undefined,
            categoryId: form.categoryId || undefined,
          },
        });
      }
      return;
    }

    if (!form.name.trim() || !form.unit.trim()) {
      toast.error("Drug name and unit are required");
      return;
    }
    if (form.sellingPrice.trim() === "" || !Number.isFinite(selling) || selling < 0) {
      toast.error("Enter a selling price of 0 or more");
      return;
    }
    if (buying !== null && (!Number.isFinite(buying) || buying < 0)) {
      toast.error("The buying price must be 0 or more (or left empty)");
      return;
    }
    if (packed && (!Number.isInteger(unitsPerPack) || unitsPerPack < 2)) {
      toast.error(`Enter how many ${form.unit}s are in one ${packName} (2 or more), or choose "Single units only"`);
      return;
    }
    if (!editing && counted !== null && Number.isNaN(counted)) {
      toast.error("Check the stock: whole numbers of packs and units");
      return;
    }
    if (form.allowsHalfDose && (!Number.isFinite(halfDosePrice) || halfDosePrice <= 0)) {
      toast.error("Enter a half-dose price above 0, or leave it empty for half of the selling price");
      return;
    }
    const reorder = Number(form.reorderLevel);
    if (form.reorderLevel.trim() === "" || !Number.isInteger(reorder) || reorder < 0) {
      toast.error("The reorder level must be a whole number, 0 or more");
      return;
    }

    const common = {
      name: form.name.trim(),
      unit: form.unit,
      unitsPerPack: sellsInPacks ? unitsPerPack : 1,
      sellingPrice: unitSelling,
      allowsHalfDose: form.allowsHalfDose,
      halfDosePrice: form.allowsHalfDose ? halfDosePrice : null,
      reorderLevel: reorder,
      requiresPrescription: form.requiresPrescription,
    };

    if (editing) {
      // Optional details are sent as null when emptied, which clears them on the server.
      saveMutation.mutate({
        update: {
          ...common,
          brand: form.brand.trim() || null,
          genericName: form.genericName.trim() || null,
          barcode: form.barcode.trim() || null,
          categoryId: form.categoryId || null,
          packUnit: sellsInPacks ? form.packUnit.trim() || null : null,
          buyingPrice: unitBuying,
        },
      });
    } else {
      saveMutation.mutate({
        create: {
          ...common,
          brand: form.brand.trim() || undefined,
          genericName: form.genericName.trim() || undefined,
          barcode: form.barcode.trim() || undefined,
          categoryId: form.categoryId || undefined,
          packUnit: sellsInPacks ? form.packUnit.trim() || undefined : undefined,
          buyingPrice: unitBuying ?? undefined,
          openingStock: counted !== null && counted > 0 && stockForm.branchId
            ? {
              branchId: stockForm.branchId,
              packCount: sellsInPacks && stockForm.packCount.trim() !== "" ? Number(stockForm.packCount) : undefined,
              looseUnits: stockForm.looseUnits.trim() !== "" ? Number(stockForm.looseUnits) : undefined,
              batchNumber: stockForm.batchNumber.trim() || undefined,
              expiryDate: stockForm.expiryDate || undefined,
            }
            : undefined,
        } as CreateDrugRequest,
      });
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
      {!editing && (
        <div role="radiogroup" aria-label="What are you adding?" className="grid grid-cols-2 gap-2">
          {([[false, "Medicine / product", "Counted in stock"], [true, "Service", "Injection, wound dressing… no stock"]] as const).map(([value, label, hint]) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={form.isService === value}
              onClick={() => setForm((f) => ({ ...f, isService: value }))}
              className={`rounded-md border p-3 text-left text-sm transition-colors ${form.isService === value ? "border-primary bg-primary/10" : "border-input hover:bg-accent"}`}
            >
              <span className="block font-medium">{label}</span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </button>
          ))}
        </div>
      )}
      {!editing && !form.isService && form.packUnit && (
        <p className="text-xs text-muted-foreground">Started with the packing of the last drug you added ({form.unitsPerPack} {form.unit} per {form.packUnit}). Change it if this one differs.</p>
      )}
      <div className="space-y-1">
        <Label htmlFor="d-name">{form.isService ? "Service Name *" : "Drug Name *"}</Label>
        <Input id="d-name" placeholder={form.isService ? "e.g. Injection, Wound dressing, Femi clean" : "e.g. Paracetamol 500mg"} value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
      </div>
      {!editing && !form.isService && similar && similar.length > 0 && (
        <div className="rounded-md border border-amber-400/50 bg-amber-500/10 p-3 text-sm space-y-2">
          <p className="flex items-center gap-2 font-medium text-amber-800 dark:text-amber-300">
            <Copy className="h-4 w-4 shrink-0" />
            This looks like one you already have:
          </p>
          <ul className="space-y-1">
            {similar.slice(0, 3).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 break-words">
                  <strong>{s.name}</strong>
                  <span className="text-xs text-muted-foreground">
                    {" "}· {DUPLICATE_REASONS[s.reason] ?? s.reason} · {money(s.sellingPrice)}{s.active ? "" : " · switched off"}
                  </span>
                </span>
                <Button type="button" size="sm" variant="outline" className="h-7" onClick={() => onOpenExisting(s.id)}>
                  Open it instead
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">If it really is a different product, just carry on and save.</p>
        </div>
      )}
      {form.isService && (
        <>
          <div className="space-y-1">
            <Label htmlFor="d-category">Category</Label>
            <select id="d-category" className={selectClass} value={form.categoryId}
              onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}>
              <option value="">No category</option>
              {activeCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}{c.active ? "" : " (inactive)"}</option>
              ))}
            </select>
          </div>
          <fieldset className="space-y-2 rounded-md border border-border p-3">
            <legend className="px-1 text-sm font-medium">How is the price set?</legend>
            {([
              ["Fixed", "Fixed price", "The price below is filled in at the till. Sellers cannot change it."],
              ["Manual", "Typed when selling", "The seller types the price each time (e.g. wound dressing depends on the wound)."],
            ] as const).map(([value, label, hint]) => (
              <label key={value} className="flex cursor-pointer items-start gap-2 text-sm">
                <input type="radio" name="d-price-mode" className="mt-1 h-4 w-4" checked={form.priceMode === value}
                  onChange={() => setForm((f) => ({ ...f, priceMode: value }))} />
                <span>
                  <span className="block font-medium">{label}</span>
                  <span className="block text-xs text-muted-foreground">{hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="d-sell">{typedAtTill ? "Suggested price (TZS)" : "Price (TZS) *"}</Label>
              <Input id="d-sell" type="number" min={0} step="any" inputMode="decimal" placeholder={typedAtTill ? "optional" : undefined}
                value={form.sellingPrice} onChange={(e) => setForm((f) => ({ ...f, sellingPrice: e.target.value }))} />
              {typedAtTill && <p className="text-xs text-muted-foreground">Shown as a hint at the till; the seller can type any price.</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="d-buy">Cost of materials (TZS)</Label>
              <Input id="d-buy" type="number" min={0} step="any" inputMode="decimal" placeholder="optional" value={form.buyingPrice}
                onChange={(e) => setForm((f) => ({ ...f, buyingPrice: e.target.value }))} />
              <p className="text-xs text-muted-foreground">e.g. the syringe and gloves. Leave empty to count the whole price as profit.</p>
            </div>
          </div>
          {sellsBelowCost && (
            <p className="flex items-start gap-2 rounded-md border border-yellow-500/40 bg-yellow-500/10 p-2 text-xs text-yellow-700 dark:text-yellow-400">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              The price is lower than the cost of materials, so every time you give this service you lose money.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            A service has no stock: it is never counted, never runs out and never expires, but its price is added to the
            receipt and to your takings.
          </p>
        </>
      )}
      {!form.isService && (
        <>
      <div className="space-y-1">
        <Label htmlFor="d-brand">Brand</Label>
        <Input id="d-brand" placeholder="e.g. Panadol (the same medicine can be stocked under several brands)" value={form.brand}
          onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="d-generic">Generic Name</Label>
        <Input id="d-generic" placeholder="e.g. Acetaminophen" value={form.genericName}
          onChange={(e) => setForm((f) => ({ ...f, genericName: e.target.value }))} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="d-category">Category</Label>
          <select id="d-category" className={selectClass} value={form.categoryId}
            onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}>
            <option value="">No category</option>
            {activeCategories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}{c.active ? "" : " (inactive)"}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="d-unit">Unit *</Label>
          <select id="d-unit" className={selectClass} value={form.unit}
            onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}>
            {/* A drug saved with a unit that isn't in the standard list must still show it. */}
            {!UNIT_OPTIONS.some((u) => u.value === form.unit) && <option value={form.unit}>{form.unit}</option>}
            {UNIT_OPTIONS.map((u) => (
              <option key={u.value} value={u.value}>{u.label}</option>
            ))}
          </select>
        </div>
      </div>
      <fieldset className="space-y-2 rounded-md border border-border p-3">
        <legend className="px-1 text-sm font-medium">How is it packed?</legend>
        <div className="flex flex-wrap gap-2">
          {PACK_TYPES.map((p) => (
            <button key={p.label} type="button"
              onClick={() => setForm((f) => ({ ...f, packUnit: p.value, priceBasis: p.value ? f.priceBasis : "unit" }))}
              className={`rounded-full border px-3 py-1 text-sm ${form.packUnit === p.value ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-accent"}`}>
              {p.label}
            </button>
          ))}
          {packed && !PACK_TYPES.some((p) => p.value === form.packUnit) && (
            <span className="rounded-full border border-primary bg-primary px-3 py-1 text-sm text-primary-foreground">{form.packUnit}</span>
          )}
        </div>
        {packed && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="d-upp">Number of {form.unit}s in one {packName} *</Label>
              <Input id="d-upp" type="number" min={2} step={1} inputMode="numeric" placeholder="e.g. 10" value={form.unitsPerPack}
                onChange={(e) => setForm((f) => ({ ...f, unitsPerPack: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="d-pack">Pack name</Label>
              <Input id="d-pack" placeholder="e.g. box, strip" value={form.packUnit}
                onChange={(e) => setForm((f) => ({ ...f, packUnit: e.target.value }))} />
            </div>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          {sellsInPacks
            ? <>One {packName} = {unitsPerPack} {form.unit}. Stock and the till count single {form.unit}s; a whole {packName} can still be sold.</>
            : packed ? <>Enter how many {form.unit}s are in one {packName}.</> : <>Sold and counted only as single {form.unit}s.</>}
          {editing && " Changing this does not change stock already counted."}
        </p>
      </fieldset>
      <div className="space-y-1">
        <Label htmlFor="d-barcode">Barcode</Label>
        <Input id="d-barcode" placeholder="optional" value={form.barcode}
          onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))} />
      </div>
      {sellsInPacks && (
        <div role="radiogroup" aria-label="Prices are per" className="flex gap-2 text-sm">
          <span className="self-center text-muted-foreground">Type prices per:</span>
          {(["unit", "pack"] as const).map((b) => (
            <button key={b} type="button" role="radio" aria-checked={form.priceBasis === b}
              onClick={() => setForm((f) => ({ ...f, priceBasis: b }))}
              className={`rounded-md border px-3 py-1 ${form.priceBasis === b ? "border-primary bg-primary/10 font-medium" : "border-input hover:bg-accent"}`}>
              {b === "unit" ? form.unit : packName}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="d-sell">Selling Price per {perPack ? packName : form.unit} (TZS) *</Label>
          <Input id="d-sell" type="number" min={0} step="any" inputMode="decimal" value={form.sellingPrice}
            onChange={(e) => setForm((f) => ({ ...f, sellingPrice: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="d-buy">Buying Price per {perPack ? packName : form.unit} (TZS)</Label>
          <Input id="d-buy" type="number" min={0} step="any" inputMode="decimal" placeholder="optional" value={form.buyingPrice}
            onChange={(e) => setForm((f) => ({ ...f, buyingPrice: e.target.value }))} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="d-reorder">Reorder Level *</Label>
          <Input id="d-reorder" type="number" min={0} step={1} value={form.reorderLevel}
            onChange={(e) => setForm((f) => ({ ...f, reorderLevel: e.target.value }))} />
        </div>
      </div>
      {sellsInPacks && form.sellingPrice.trim() !== "" && Number.isFinite(selling) && (
        <p className="text-xs text-muted-foreground -mt-2">
          {perPack
            ? <>Each {form.unit} sells at TZS {unitSelling.toLocaleString()}{unitBuying !== null && Number.isFinite(unitBuying) && <> and costs TZS {unitBuying.toLocaleString()}</>}.
              {sellingRounded && <span className="text-amber-700 dark:text-amber-400"> The {packName} price does not divide evenly, so it is rounded per {form.unit}.</span>}</>
            : <>One {packName} sells at TZS {(selling * unitsPerPack).toLocaleString()}{buying !== null && Number.isFinite(buying) && <> (cost TZS {(buying * unitsPerPack).toLocaleString()})</>}.</>}
        </p>
      )}
      <div className="rounded-md border border-border p-3 space-y-2">
        <div className="flex items-center gap-2">
          <input
            id="d-half"
            type="checkbox"
            className="h-4 w-4 rounded border-input"
            checked={form.allowsHalfDose}
            onChange={(e) => setForm((f) => ({ ...f, allowsHalfDose: e.target.checked }))}
          />
          <Label htmlFor="d-half">Can be sold by the half dose</Label>
        </div>
        {form.allowsHalfDose && (
          <div className="space-y-1">
            <Label htmlFor="d-half-price">Half-dose price (TZS)</Label>
            <Input id="d-half-price" type="number" min={0} step="any" inputMode="decimal"
              placeholder={Number.isFinite(unitSelling) && form.sellingPrice.trim() !== "" ? String(unitSelling / 2) : "half of the selling price"}
              value={form.halfDosePrice}
              onChange={(e) => setForm((f) => ({ ...f, halfDosePrice: e.target.value }))} />
            <p className="text-xs text-muted-foreground">
              Leave empty for half of the selling price
              {Number.isFinite(unitSelling) && form.sellingPrice.trim() !== "" && <> (TZS {(unitSelling / 2).toLocaleString()})</>}
              , or type a higher price to add something on top. A half dose takes half a {form.unit} of stock.
            </p>
          </div>
        )}
      </div>
      {sellsBelowCost && (
        <p className="flex items-start gap-2 rounded-md border border-yellow-500/40 bg-yellow-500/10 p-2 text-xs text-yellow-700 dark:text-yellow-400">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          The selling price is lower than the buying price, so every sale of this drug loses money.
        </p>
      )}
      {editing && (
        <p className="text-xs text-muted-foreground">
          Price changes apply to new sales only; past receipts keep the price they were sold at. Every change is
          recorded in the audit log.
        </p>
      )}
      <div className="flex items-center gap-2">
        <input
          id="d-prescription"
          type="checkbox"
          className="h-4 w-4 rounded border-input"
          checked={form.requiresPrescription}
          onChange={(e) => setForm((f) => ({ ...f, requiresPrescription: e.target.checked }))}
        />
        <Label htmlFor="d-prescription">Requires Prescription</Label>
      </div>
        </>
      )}
      {!form.isService && (
        <fieldset ref={(el) => { if (el && focusStock) el.scrollIntoView({ block: "start" }); }} className="space-y-3 rounded-md border border-primary/40 bg-primary/5 p-3">
          <legend className="px-1 text-sm font-medium">{editing ? "Stock" : "Stock you have now"}</legend>
          {editing ? (
            <DrugStockPanel
              pharmacyId={pharmacyId}
              drugId={editing.id}
              unit={editing.unit}
              unitsPerPack={(editing.unitsPerPack ?? 1) > 1 ? editing.unitsPerPack : 1}
              packName={editing.packUnit || "pack"}
              allowsHalf={editing.allowsHalfDose ?? false}
            />
          ) : stockBranches.branches.length === 0 ? (
            <p className="text-sm text-muted-foreground">Add a branch first to keep stock.</p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">Count what is on the shelf and it is saved with the drug. Leave empty to add it later.</p>
              <StockFields
                idPrefix="new-stock"
                form={stockForm}
                onChange={setStock}
                branches={stockBranches.branches}
                unit={form.unit}
                unitsPerPack={sellsInPacks ? unitsPerPack : 1}
                packName={packName}
                allowsHalf={form.allowsHalfDose}
                onBranchChosen={stockBranches.remember}
              />
            </>
          )}
        </fieldset>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? "Saving…" : editing ? "Save changes" : form.isService ? "Add Service" : "Add Drug"}
        </Button>
      </DialogFooter>
    </form>
  );
}
