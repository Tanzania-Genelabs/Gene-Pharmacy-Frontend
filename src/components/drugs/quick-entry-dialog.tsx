"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, CircleAlert, Loader2, Trash2 } from "lucide-react";
import { openingStockApi, type MatchCandidate, type OpeningDraft, type OpeningLine, type OpeningLineInput, type PriceBasis } from "@/api/opening-stock.api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiErrorMessage } from "@/lib/errors";
import { UNIT_OPTIONS } from "@/lib/drug-units";
import { PACK_TYPES, useStockBranches } from "./drug-stock-fields";
import { selectClass } from "./format";

/** One row of the grid: what is typed, and the saved draft line it belongs to. */
interface Row {
  key: string;
  clientId: string;
  lineId: string | null;
  /** The catalogue product or pharmacy drug picked from the suggestions; none means a new medicine. */
  link: { kind: "drug" | "catalog"; id: string } | null;
  name: string;
  unit: string;
  packUnit: string;
  unitsPerPack: string;
  packCount: string;
  looseUnits: string;
  basis: PriceBasis;
  selling: string;
  buying: string;
  expiry: string;
  batch: string;
  line: OpeningLine | null;
  saving: boolean;
  dirty: boolean;
  error: string | null;
}

/** What a new row starts with: the choices of the row before (a delivery is often the same kind of pack). */
type Defaults = Pick<Row, "unit" | "packUnit" | "unitsPerPack" | "basis" | "expiry">;

const DEFAULTS_KEY = "gene:quick-entry-defaults";
const FALLBACK: Defaults = { unit: "tablet", packUnit: "", unitsPerPack: "", basis: "unit", expiry: "" };

let counter = 0;
const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `row-${Date.now()}-${++counter}`);

function loadDefaults(): Defaults {
  try {
    return { ...FALLBACK, ...JSON.parse(localStorage.getItem(DEFAULTS_KEY) ?? "{}") };
  } catch {
    return FALLBACK;
  }
}

function emptyRow(d: Defaults): Row {
  return { key: newId(), clientId: newId(), lineId: null, link: null, name: "", packCount: "", looseUnits: "", selling: "", buying: "", batch: "", line: null, saving: false, dirty: false, error: null, ...d };
}

function rowFromLine(line: OpeningLine): Row {
  const str = (v: number | string | null | undefined) => (v === null || v === undefined ? "" : String(Number(v)));
  return {
    key: line.id, clientId: line.clientId, lineId: line.id,
    link: line.drugId ? { kind: "drug", id: line.drugId } : line.catalogItemId ? { kind: "catalog", id: line.catalogItemId } : null,
    name: line.name ?? "", unit: line.unit ?? "tablet", packUnit: (line.unitsPerPack ?? 1) > 1 ? line.packUnit || "box" : "",
    unitsPerPack: (line.unitsPerPack ?? 1) > 1 ? String(line.unitsPerPack) : "",
    packCount: str(line.packCount), looseUnits: str(line.looseUnits), basis: line.sellingPriceBasis,
    selling: str(line.sellingPrice), buying: str(line.buyingPrice), expiry: line.expiryDate ?? "", batch: line.batchNumber ?? "",
    line, saving: false, dirty: false, error: null,
  };
}

const num = (text: string) => (text.trim() === "" ? null : Number(text));

/** Single units on the row, or null when nothing is counted / NaN when it cannot be worked out. */
function rowTotal(r: Row): number | null {
  const packs = num(r.packCount);
  const loose = num(r.looseUnits);
  if (packs === null && loose === null) return null;
  const size = r.packUnit ? Number(r.unitsPerPack) : 1;
  if (packs && (!Number.isInteger(size) || size < 2)) return NaN;
  return (packs ?? 0) * (packs ? size : 1) + (loose ?? 0);
}

function bodyOf(r: Row): OpeningLineInput {
  const packed = r.packUnit !== "";
  return {
    source: r.link ? "search" : "manual",
    ...(r.link ? { [r.link.kind === "drug" ? "drugId" : "catalogItemId"]: r.link.id, matchConfirmed: true } : { name: r.name.trim(), unit: r.unit }),
    unitsPerPack: packed && r.unitsPerPack ? Number(r.unitsPerPack) : null,
    packUnit: packed ? r.packUnit : null,
    packCount: packed ? num(r.packCount) : null,
    looseUnits: num(r.looseUnits),
    sellingPrice: num(r.selling),
    sellingPriceBasis: packed ? r.basis : "unit",
    buyingPrice: num(r.buying),
    buyingPriceBasis: packed ? r.basis : "unit",
    expiryDate: r.expiry || null,
    batchNumber: r.batch.trim() || null,
  };
}

/** One-click answers to the questions the review asks about a line. */
const FIXES: Record<string, { label: string; body: OpeningLineInput }[]> = {
  EXISTING_STOCK_DECISION: [{ label: "Add to recorded stock", body: { existingStockAction: "add" } }, { label: "Replace recorded stock", body: { existingStockAction: "replace" } }],
  PRICE_CHANGE_UNCONFIRMED: [{ label: "Yes, change the price", body: { priceChangeConfirmed: true } }],
  POSSIBLE_DUPLICATE: [{ label: "It is a different medicine", body: { duplicateAcknowledged: true } }],
  DUPLICATE_IN_DRAFT: [{ label: "It is another batch", body: { additionalBatch: true } }],
  MATCH_NOT_CONFIRMED: [{ label: "Confirm product", body: { matchConfirmed: true } }],
};

/**
 * Quick entry: many medicines in one grid, the way a stock sheet is filled in. Every row is saved into the branch's
 * opening stock draft as you go; stock, prices and batches change only when "Save to stock" is confirmed.
 */
export function QuickEntryDialog({ pharmacyId, open, onClose }: { pharmacyId: string; open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[98vw] max-w-[98vw] sm:max-w-[98vw] h-[94vh] flex flex-col gap-3 p-4">
        <DialogHeader>
          <DialogTitle>Quick entry: many medicines at once</DialogTitle>
          <p className="text-sm text-muted-foreground">
            One row per medicine. Rows are saved as you go; stock only changes when you press <strong>Save to stock</strong>.
            Enter moves to the next row, which starts with the pack and expiry of the row above.
          </p>
        </DialogHeader>
        {open && <QuickEntryBody pharmacyId={pharmacyId} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function QuickEntryBody({ pharmacyId, onClose }: { pharmacyId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const { branches, initial, remember } = useStockBranches(pharmacyId);
  const [branchId, setBranchId] = useState("");
  const activeBranch = branchId || initial;
  const [draft, setDraft] = useState<OpeningDraft | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const rowsRef = useRef(rows);
  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  // Open (or resume) the branch's draft.
  useEffect(() => {
    if (!activeBranch) return;
    let cancelled = false;
    (async () => {
      try {
        const found = (await openingStockApi.current(pharmacyId, activeBranch)) ?? (await openingStockApi.start(pharmacyId, activeBranch));
        if (cancelled) return;
        setDraft(found);
        setRows([...found.lines.map(rowFromLine), emptyRow(loadDefaults())]);
        setLoadError(null);
      } catch (err) {
        if (!cancelled) setLoadError(apiErrorMessage(err, "Could not open the quick entry list"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pharmacyId, activeBranch]);

  const update = (key: string, patch: Partial<Row>) =>
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch, dirty: patch.line === undefined && patch.saving === undefined && patch.error === undefined ? true : r.dirty } : r)));

  async function save(key: string) {
    const row = rowsRef.current.find((r) => r.key === key);
    if (!row || !draft || row.saving || !row.dirty) return;
    if (!row.link && row.name.trim() === "") return;
    update(key, { saving: true, error: null });
    try {
      const line = row.lineId
        ? await openingStockApi.updateLine(pharmacyId, draft.id, row.lineId, bodyOf(row))
        : await openingStockApi.addLine(pharmacyId, draft.id, { ...bodyOf(row), clientId: row.clientId });
      setRows((current) => current.map((r) => (r.key === key ? { ...r, lineId: line.id, line, saving: false, dirty: false } : r)));
      // Remember this row's choices for the next rows, on this computer.
      const d: Defaults = { unit: row.unit, packUnit: row.packUnit, unitsPerPack: row.unitsPerPack, basis: row.basis, expiry: row.expiry };
      try {
        localStorage.setItem(DEFAULTS_KEY, JSON.stringify(d));
      } catch {
        /* private mode */
      }
    } catch (err) {
      update(key, { saving: false, error: apiErrorMessage(err, "Not saved") });
    }
  }

  async function fix(row: Row, body: OpeningLineInput) {
    if (!draft || !row.lineId) return;
    try {
      const line = await openingStockApi.updateLine(pharmacyId, draft.id, row.lineId, body);
      setRows((current) => current.map((r) => (r.key === row.key ? { ...r, line } : r)));
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not save"));
    }
  }

  async function remove(row: Row) {
    if (row.lineId && draft) {
      try {
        await openingStockApi.removeLine(pharmacyId, draft.id, row.lineId);
      } catch (err) {
        toast.error(apiErrorMessage(err, "Could not remove the row"));
        return;
      }
    }
    setRows((current) => {
      const left = current.filter((r) => r.key !== row.key);
      return left.length ? left : [emptyRow(loadDefaults())];
    });
    // Another row of the same medicine may now be the main one: refresh the reviews.
    if (draft) {
      const fresh = await openingStockApi.get(pharmacyId, draft.id);
      setRows((current) => current.map((r) => ({ ...r, line: fresh.lines.find((l) => l.id === r.lineId) ?? r.line })));
    }
  }

  /** Enter: save the row and go to the next one, adding it when this was the last. */
  function next(key: string) {
    void save(key);
    const at = rowsRef.current.findIndex((r) => r.key === key);
    const row = rowsRef.current[at];
    if (at === rowsRef.current.length - 1) {
      const fresh = emptyRow({ unit: row.unit, packUnit: row.packUnit, unitsPerPack: row.unitsPerPack, basis: row.basis, expiry: row.expiry });
      setRows((current) => [...current, fresh]);
      setTimeout(() => document.getElementById(`qe-name-${fresh.key}`)?.focus(), 30);
    } else {
      document.getElementById(`qe-name-${rowsRef.current[at + 1].key}`)?.focus();
    }
  }

  const saved = rows.filter((r) => r.line);
  const ready = saved.filter((r) => r.line?.review?.status === "ready" && !r.dirty).length;
  const attention = saved.length - ready;
  const unsaved = rows.filter((r) => r.dirty && (r.name.trim() !== "" || r.link)).length;
  const totalUnits = saved.reduce((sum, r) => sum + (r.line?.quantity ?? 0), 0);

  async function submit() {
    if (!draft) return;
    setSubmitting(true);
    try {
      const result = await openingStockApi.submit(pharmacyId, draft.id);
      toast.success(`Saved ${result.products} medicine(s), ${result.unitsCounted} units, ${result.drugsCreated} new drug(s). Ref ${result.reference}`);
      qc.invalidateQueries({ queryKey: ["drugs", pharmacyId] });
      qc.invalidateQueries({ queryKey: ["inventory", pharmacyId] });
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not save. Press Save again: nothing is added twice."));
      const fresh = await openingStockApi.get(pharmacyId, draft.id).catch(() => null);
      if (fresh) setRows((current) => current.map((r) => ({ ...r, line: fresh.lines.find((l) => l.id === r.lineId) ?? r.line })));
    } finally {
      setSubmitting(false);
      setConfirming(false);
    }
  }

  if (loadError) return <p className="text-sm text-destructive">{loadError}</p>;
  if (!draft) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Opening your list…</p>;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {branches.length > 1 && (
          <label className="flex items-center gap-2">
            Branch
            <select className={`${selectClass} w-auto`} value={activeBranch}
              onChange={(e) => { setBranchId(e.target.value); remember(e.target.value); setDraft(null); }}>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
        <span><strong>{saved.length}</strong> medicines</span>
        <span className="text-emerald-600"><strong>{ready}</strong> ready</span>
        <span className={attention ? "text-amber-600" : "text-muted-foreground"}><strong>{attention}</strong> need attention</span>
        {unsaved > 0 && <span className="text-muted-foreground">{unsaved} not saved yet</span>}
        <span className="text-muted-foreground">{totalUnits.toLocaleString()} units counted</span>
      </div>

      <div className="flex-1 overflow-auto rounded-md border">
        <table className="w-full min-w-[1350px] text-sm">
          <thead className="sticky top-0 z-10 bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th className="w-8 p-2">#</th>
              <th className="p-2 w-[22%]">Medicine</th>
              <th className="p-2">Counted as</th>
              <th className="p-2">Pack</th>
              <th className="p-2 w-20">Units / pack</th>
              <th className="p-2 w-20">Full packs</th>
              <th className="p-2 w-20">Loose</th>
              <th className="p-2 w-24">Total</th>
              <th className="p-2">Price per</th>
              <th className="p-2 w-24">Selling</th>
              <th className="p-2 w-24">Buying</th>
              <th className="p-2 w-36">Expiry</th>
              <th className="p-2 w-24">Batch</th>
              <th className="p-2 w-28">Status</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <GridRow key={r.key} index={i} row={r} pharmacyId={pharmacyId} draftId={draft.id}
                onChange={(patch) => update(r.key, patch)} onLeave={() => void save(r.key)} onNext={() => next(r.key)}
                onFix={(body) => void fix(r, body)} onRemove={() => void remove(r)} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" onClick={() => {
          const last = rows[rows.length - 1];
          const fresh = emptyRow(last ? { unit: last.unit, packUnit: last.packUnit, unitsPerPack: last.unitsPerPack, basis: last.basis, expiry: last.expiry } : loadDefaults());
          setRows((current) => [...current, fresh]);
          setTimeout(() => document.getElementById(`qe-name-${fresh.key}`)?.focus(), 30);
        }}>+ Add row</Button>
        {confirming ? (
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary/50 bg-primary/5 p-2 text-sm">
            <span>Add <strong>{totalUnits.toLocaleString()} units</strong> of <strong>{saved.length} medicines</strong> to stock? Prices and batches are saved too, and it is recorded in the audit log.</span>
            <Button variant="outline" size="sm" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button size="sm" disabled={submitting} onClick={() => void submit()}>{submitting ? "Saving…" : "Yes, save to stock"}</Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            {(attention > 0 || unsaved > 0) && <span className="text-sm text-muted-foreground">{unsaved > 0 ? "Finish the unsaved rows first." : `Fix the ${attention} row(s) that need attention first.`}</span>}
            <Button disabled={saved.length === 0 || attention > 0 || unsaved > 0} onClick={() => setConfirming(true)}>Save to stock</Button>
          </div>
        )}
      </div>
    </>
  );
}

function GridRow({
  index, row, pharmacyId, draftId, onChange, onLeave, onNext, onFix, onRemove,
}: {
  index: number;
  row: Row;
  pharmacyId: string;
  draftId: string;
  onChange: (patch: Partial<Row>) => void;
  onLeave: () => void;
  onNext: () => void;
  onFix: (body: OpeningLineInput) => void;
  onRemove: () => void;
}) {
  const trRef = useRef<HTMLTableRowElement>(null);
  const [suggestions, setSuggestions] = useState<MatchCandidate[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [query, setQuery] = useState("");
  const packed = row.packUnit !== "";
  const total = rowTotal(row);
  const locked = row.link?.kind === "drug" && (row.line?.review?.existing?.unitsPerPack ?? 1) > 1;

  // Suggestions from the catalogue and the pharmacy's drugs while a name is typed.
  useEffect(() => {
    if (query.trim().length < 3) return;
    const timer = setTimeout(() => {
      openingStockApi.match(pharmacyId, query.trim(), draftId).then((c) => setSuggestions(c.slice(0, 6))).catch(() => setSuggestions([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, pharmacyId, draftId]);

  const keyNav = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      setShowSuggestions(false);
      onNext();
    }
  };
  // Saving happens when focus leaves the whole row, not every cell.
  const onBlurRow = (e: React.FocusEvent) => {
    if (!trRef.current?.contains(e.relatedTarget as Node)) {
      setShowSuggestions(false);
      onLeave();
    }
  };

  const issues = row.line?.review?.issues ?? [];
  const status = row.saving ? "saving" : row.error ? "error" : row.dirty ? "unsaved" : row.line ? row.line.review?.status ?? "attention" : "empty";
  const cell = "h-8 w-full rounded border border-input bg-transparent px-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";

  return (
    <>
      <tr ref={trRef} onBlur={onBlurRow} className="border-t align-top">
        <td className="p-2 text-xs text-muted-foreground">{index + 1}</td>
        <td className="relative p-1">
          <input id={`qe-name-${row.key}`} className={cell} placeholder="Type to search or add new…" value={row.name}
            onChange={(e) => { onChange({ name: e.target.value, link: null }); setQuery(e.target.value); setShowSuggestions(true); }}
            onFocus={() => row.name && !row.link && setShowSuggestions(true)}
            onKeyDown={(e) => { if (e.key === "Escape") setShowSuggestions(false); else keyNav(e); }} />
          {row.link && <span className="text-[11px] text-emerald-600">{row.link.kind === "drug" ? "Your drug" : "From catalogue"}</span>}
          {!row.link && row.name.trim() !== "" && !showSuggestions && <span className="text-[11px] text-muted-foreground">New medicine (your pharmacy only)</span>}
          {showSuggestions && suggestions.length > 0 && !row.link && (
            <div className="absolute left-1 right-1 top-10 z-20 max-h-72 overflow-auto rounded-md border bg-popover shadow-lg">
              {suggestions.map((c) => (
                <button key={`${c.kind}:${c.id}`} type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-accent"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setShowSuggestions(false);
                    const fromDrug = c.kind === "drug" && (c.unitsPerPack ?? 1) > 1;
                    onChange({
                      link: { kind: c.kind, id: c.id }, name: c.name, unit: c.unit || row.unit,
                      ...(fromDrug ? { packUnit: c.packUnit || "box", unitsPerPack: String(c.unitsPerPack) } : {}),
                    });
                  }}>
                  <span className="font-medium">{c.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {[c.strength, c.form, c.brand, c.kind === "drug" ? "your drug" : "catalogue"].filter(Boolean).join(" · ")}
                    {c.confidence === "conflict" && <span className="text-destructive"> · different strength/form</span>}
                    {c.inDraft && c.inDraft.length > 0 && <span className="text-amber-600"> · already in this list</span>}
                  </span>
                </button>
              ))}
              <button type="button" className="block w-full border-t px-3 py-2 text-left text-xs text-muted-foreground hover:bg-accent"
                onMouseDown={(e) => e.preventDefault()} onClick={() => setShowSuggestions(false)}>
                None of these: add “{row.name.trim()}” as a new medicine
              </button>
            </div>
          )}
        </td>
        <td className="p-1">
          <select className={cell} value={row.unit} disabled={row.link !== null} onChange={(e) => onChange({ unit: e.target.value })} onKeyDown={keyNav}>
            {!UNIT_OPTIONS.some((u) => u.value === row.unit) && <option value={row.unit}>{row.unit}</option>}
            {UNIT_OPTIONS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
          </select>
        </td>
        <td className="p-1">
          <select className={cell} value={row.packUnit} disabled={locked} onChange={(e) => onChange({ packUnit: e.target.value, basis: e.target.value ? row.basis : "unit" })} onKeyDown={keyNav}>
            {!PACK_TYPES.some((p) => p.value === row.packUnit) && <option value={row.packUnit}>{row.packUnit}</option>}
            {PACK_TYPES.map((p) => <option key={p.label} value={p.value}>{p.value ? p.label : "None (single)"}</option>)}
          </select>
        </td>
        <td className="p-1"><input className={cell} type="number" min={2} disabled={!packed || locked} value={row.unitsPerPack} placeholder={packed ? "e.g. 10" : "—"} onChange={(e) => onChange({ unitsPerPack: e.target.value })} onKeyDown={keyNav} /></td>
        <td className="p-1"><input className={cell} type="number" min={0} disabled={!packed} value={row.packCount} placeholder={packed ? "0" : "—"} onChange={(e) => onChange({ packCount: e.target.value })} onKeyDown={keyNav} /></td>
        <td className="p-1"><input className={cell} type="number" min={0} value={row.looseUnits} placeholder="0" onChange={(e) => onChange({ looseUnits: e.target.value })} onKeyDown={keyNav} /></td>
        <td className="p-2 tabular-nums">
          {total === null ? <span className="text-muted-foreground">—</span> : Number.isNaN(total) ? <span className="text-destructive text-xs">Units / pack?</span> : <><strong>{total}</strong> <span className="text-xs text-muted-foreground">{row.unit}</span></>}
        </td>
        <td className="p-1">
          <select className={cell} value={packed ? row.basis : "unit"} disabled={!packed} onChange={(e) => onChange({ basis: e.target.value as PriceBasis })} onKeyDown={keyNav}>
            <option value="unit">{row.unit}</option>
            {packed && <option value="pack">{row.packUnit}</option>}
          </select>
        </td>
        <td className="p-1"><input className={cell} type="number" min={0} step="any" value={row.selling} placeholder={row.line?.review?.existing ? `keep ${Number(row.line.review.existing.sellingPrice)}` : ""} onChange={(e) => onChange({ selling: e.target.value })} onKeyDown={keyNav} /></td>
        <td className="p-1"><input className={cell} type="number" min={0} step="any" value={row.buying} placeholder="optional" onChange={(e) => onChange({ buying: e.target.value })} onKeyDown={keyNav} /></td>
        <td className="p-1"><input className={cell} type="date" min={new Date().toISOString().split("T")[0]} value={row.expiry} onChange={(e) => onChange({ expiry: e.target.value })} onKeyDown={keyNav} /></td>
        <td className="p-1"><input className={cell} value={row.batch} placeholder="optional" onChange={(e) => onChange({ batch: e.target.value })} onKeyDown={keyNav} /></td>
        <td className="p-2 text-xs">
          {status === "saving" && <span className="flex items-center gap-1 text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Saving</span>}
          {status === "unsaved" && <span className="text-muted-foreground">Not saved</span>}
          {status === "error" && <span className="text-destructive">{row.error}</span>}
          {status === "ready" && <span className="flex items-center gap-1 text-emerald-600"><CheckCircle2 className="h-3 w-3" /> Ready</span>}
          {status === "attention" && <span className="flex items-center gap-1 text-amber-600"><CircleAlert className="h-3 w-3" /> Check</span>}
          {packed && row.basis === "pack" && row.line?.review?.unitSellingPrice && !row.dirty && (
            <span className="block text-muted-foreground">= {Number(row.line.review.unitSellingPrice).toLocaleString()} / {row.unit}</span>
          )}
        </td>
        <td className="p-1">
          {(row.lineId || row.name) && (
            <button type="button" aria-label="Remove row" title="Remove row" className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive" onClick={onRemove}>
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </td>
      </tr>
      {!row.dirty && issues.length > 0 && (
        <tr>
          <td />
          <td colSpan={14} className="px-2 pb-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-amber-700 dark:text-amber-400">
              {issues.map((issue) => (
                <span key={issue.code} className="flex flex-wrap items-center gap-1">
                  {issue.message}
                  {(FIXES[issue.code] ?? []).map((f) => (
                    <button key={f.label} type="button" className="rounded border border-amber-500/50 px-1.5 py-0.5 text-[11px] hover:bg-amber-500/10" onClick={() => onFix(f.body)}>
                      {f.label}
                    </button>
                  ))}
                </span>
              ))}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
