"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { branchApi } from "@/api/branch.api";
import { inventoryApi } from "@/api/inventory.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiErrorMessage } from "@/lib/errors";
import { useAuthStore } from "@/store/auth.store";
import { selectClass } from "./format";
import type { BranchResponse } from "@/types";

/** How a drug is packed: the pack the units come in, if any. "none" means it is only sold as single units. */
export const PACK_TYPES = [
  { value: "", label: "Single units only" },
  { value: "strip", label: "Strip" },
  { value: "blister", label: "Blister" },
  { value: "box", label: "Box" },
  { value: "bottle", label: "Bottle" },
  { value: "tin", label: "Tin" },
  { value: "packet", label: "Packet" },
] as const;

/** The stock typed on the drug form: packs and loose units at one branch, with the batch they belong to. */
export interface StockForm {
  branchId: string;
  packCount: string;
  looseUnits: string;
  batchNumber: string;
  expiryDate: string;
}

export const emptyStockForm = (branchId = ""): StockForm => ({ branchId, packCount: "", looseUnits: "", batchNumber: "", expiryDate: "" });

const todayIso = () => new Date().toISOString().split("T")[0];

/** Single units from packs and loose units; null when nothing was typed, NaN when a value is unusable. */
export function stockUnits(form: StockForm, unitsPerPack: number, allowsHalf: boolean): number | null {
  const packsText = form.packCount.trim();
  const looseText = form.looseUnits.trim();
  if (packsText === "" && looseText === "") return null;
  const packs = packsText === "" ? 0 : Number(packsText);
  const loose = looseText === "" ? 0 : Number(looseText);
  if (!Number.isInteger(packs) || packs < 0) return NaN;
  if (!Number.isFinite(loose) || loose < 0 || !(allowsHalf ? Number.isInteger(loose * 2) : Number.isInteger(loose))) return NaN;
  if (packs > 0 && unitsPerPack < 2) return NaN;
  return packs * unitsPerPack + loose;
}

/** "5 box × 10 tablet = 50 tablet + 3 tablet = 53 tablet". */
export function conversionText(form: StockForm, unitsPerPack: number, packName: string, unit: string): string {
  const packs = Number(form.packCount || 0);
  const loose = Number(form.looseUnits || 0);
  if (unitsPerPack < 2 || !packs) return loose ? `${loose} ${unit}` : "";
  const inPacks = packs * unitsPerPack;
  const head = `${packs} ${packName} × ${unitsPerPack} ${unit} = ${inPacks} ${unit}`;
  return loose ? `${head} + ${loose} ${unit} = ${inPacks + loose} ${unit}` : head;
}

/** The pharmacy's active branches, and the one to start with: the last used here, else the main branch. */
export function useStockBranches(pharmacyId: string) {
  const user = useAuthStore((s) => s.user);
  const key = `gene:inventory-branch:${pharmacyId}:${user?.id ?? ""}`;
  const { data } = useQuery({ queryKey: ["branches", pharmacyId], queryFn: () => branchApi.list(pharmacyId), staleTime: 60_000 });
  const branches = (data ?? []).filter((b: BranchResponse) => b.status === "Active");
  // A Seller works at one branch only; everyone else may pick.
  const own = user?.branchId ? branches.filter((b) => b.id === user.branchId) : branches;
  let remembered = "";
  try {
    remembered = typeof window !== "undefined" ? localStorage.getItem(key) ?? "" : "";
  } catch {
    /* private mode */
  }
  const initial = own.find((b) => b.id === remembered)?.id ?? own.find((b) => b.isMain)?.id ?? own[0]?.id ?? "";
  const remember = (branchId: string) => {
    try {
      localStorage.setItem(key, branchId);
    } catch {
      /* private mode */
    }
  };
  return { branches: own, initial, remember };
}

/**
 * The stock part of the drug form: which branch, how many full packs and loose units are on the shelf (with the
 * conversion spelled out), and the batch and expiry printed on them.
 */
export function StockFields({
  idPrefix,
  form,
  onChange,
  branches,
  unit,
  unitsPerPack,
  packName,
  allowsHalf,
  onBranchChosen,
  hideBranch,
}: {
  idPrefix: string;
  form: StockForm;
  onChange: (next: StockForm) => void;
  branches: BranchResponse[];
  unit: string;
  unitsPerPack: number;
  packName: string;
  allowsHalf: boolean;
  onBranchChosen?: (branchId: string) => void;
  hideBranch?: boolean;
}) {
  const set = (patch: Partial<StockForm>) => onChange({ ...form, ...patch });
  const packed = unitsPerPack >= 2;
  const total = stockUnits(form, unitsPerPack, allowsHalf);
  const text = conversionText(form, unitsPerPack, packName, unit);
  return (
    <div className="space-y-3">
      {!hideBranch && branches.length > 1 && (
        <div className="space-y-1">
          <Label htmlFor={`${idPrefix}-branch`}>Branch</Label>
          <select id={`${idPrefix}-branch`} className={selectClass} value={form.branchId}
            onChange={(e) => { set({ branchId: e.target.value }); onBranchChosen?.(e.target.value); }}>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
      )}
      <div className={`grid gap-3 ${packed ? "grid-cols-2" : "grid-cols-1"}`}>
        {packed && (
          <div className="space-y-1">
            <Label htmlFor={`${idPrefix}-packs`}>Number of full packs ({packName})</Label>
            <Input id={`${idPrefix}-packs`} type="number" min={0} step={1} inputMode="numeric" placeholder="0"
              value={form.packCount} onChange={(e) => set({ packCount: e.target.value })} />
          </div>
        )}
        <div className="space-y-1">
          <Label htmlFor={`${idPrefix}-loose`}>{packed ? `Loose ${unit}s (opened ${packName})` : `How many ${unit}s`}</Label>
          <Input id={`${idPrefix}-loose`} type="number" min={0} step={allowsHalf ? 0.5 : 1} inputMode="decimal" placeholder="0"
            value={form.looseUnits} onChange={(e) => set({ looseUnits: e.target.value })} />
        </div>
      </div>
      <p className={`rounded-md px-3 py-2 text-sm ${total !== null && Number.isNaN(total) ? "bg-destructive/10 text-destructive" : "bg-muted"}`}>
        {total === null
          ? "Nothing counted yet: leave empty if you have none."
          : Number.isNaN(total)
            ? packed ? `Use whole numbers${allowsHalf ? " (halves for loose units)" : ""}.` : "Enter how many units are in one pack to count full packs."
            : <><strong>{text || `${total} ${unit}`}</strong> · {total} {unit} in stock</>}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor={`${idPrefix}-batch`}>Batch number</Label>
          <Input id={`${idPrefix}-batch`} placeholder="optional" value={form.batchNumber} onChange={(e) => set({ batchNumber: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${idPrefix}-expiry`}>Expiry date</Label>
          <Input id={`${idPrefix}-expiry`} type="date" min={todayIso()} value={form.expiryDate} onChange={(e) => set({ expiryDate: e.target.value })} />
        </div>
      </div>
      {form.expiryDate === "" && total !== null && !Number.isNaN(total) && total > 0 && (
        <p className="text-xs text-muted-foreground">No expiry date: expiry alerts will not cover these units.</p>
      )}
    </div>
  );
}

/**
 * Stock of an existing drug, on its own edit form: what the branch records now, and a shelf count that sets it
 * (recorded as a stock count in the movement history and the audit log).
 */
export function DrugStockPanel({
  pharmacyId,
  drugId,
  unit,
  unitsPerPack,
  packName,
  allowsHalf,
}: {
  pharmacyId: string;
  drugId: string;
  unit: string;
  unitsPerPack: number;
  packName: string;
  allowsHalf: boolean;
}) {
  const qc = useQueryClient();
  const { branches, initial, remember } = useStockBranches(pharmacyId);
  const [form, setForm] = useState<StockForm>(() => emptyStockForm());
  const branchId = form.branchId || initial;

  const { data: current, isLoading } = useQuery({
    queryKey: ["stock", pharmacyId, drugId, branchId],
    queryFn: () => inventoryApi.getByDrugAndBranch(pharmacyId, drugId, branchId).catch(() => null),
    enabled: Boolean(branchId),
  });
  const recorded = current?.quantity ?? 0;
  const counted = stockUnits(form, unitsPerPack, allowsHalf);
  const valid = counted !== null && !Number.isNaN(counted);
  const difference = valid ? counted - recorded : 0;

  const save = useMutation({
    mutationFn: () => inventoryApi.count(pharmacyId, {
      drugId,
      branchId,
      quantity: counted as number,
      batchNumber: form.batchNumber.trim() || undefined,
      expiryDate: form.expiryDate || undefined,
    }),
    onSuccess: (stock) => {
      toast.success(`Stock is now ${stock.quantity} ${unit}`);
      setForm(emptyStockForm(branchId));
      qc.invalidateQueries({ queryKey: ["stock", pharmacyId, drugId] });
      qc.invalidateQueries({ queryKey: ["drugs", pharmacyId] });
      qc.invalidateQueries({ queryKey: ["inventory", pharmacyId] });
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Could not save the count")),
  });

  if (branches.length === 0) {
    return <p className="text-sm text-muted-foreground">Add a branch first to keep stock.</p>;
  }

  return (
    <div className="space-y-3">
      <p className="text-sm">
        Recorded now{branches.length > 1 ? "" : ` at ${branches[0]?.name}`}:{" "}
        <strong>{isLoading ? "…" : `${recorded} ${unit}`}</strong>
        {unitsPerPack >= 2 && recorded > 0 && !isLoading && (
          <span className="text-muted-foreground"> ({Math.floor(recorded / unitsPerPack)} {packName}{recorded % unitsPerPack ? ` + ${recorded % unitsPerPack} ${unit}` : ""})</span>
        )}
      </p>
      <StockFields
        idPrefix="count"
        form={{ ...form, branchId }}
        onChange={setForm}
        branches={branches}
        unit={unit}
        unitsPerPack={unitsPerPack}
        packName={packName}
        allowsHalf={allowsHalf}
        onBranchChosen={remember}
      />
      {valid && (
        <p className="text-sm">
          {difference === 0
            ? "Same as recorded: saving just confirms the count."
            : difference > 0
              ? <>The count adds <strong>{difference} {unit}</strong> ({recorded} → {counted}).</>
              : <>The count removes <strong>{-difference} {unit}</strong> ({recorded} → {counted}).</>}
          {form.expiryDate && difference <= 0 && <span className="text-destructive"> An expiry date can only go with units the count adds.</span>}
        </p>
      )}
      <Button type="button" variant="secondary" disabled={!valid || save.isPending || (Boolean(form.expiryDate) && difference <= 0)} onClick={() => save.mutate()}>
        {save.isPending ? "Saving…" : "Save stock count"}
      </Button>
    </div>
  );
}
