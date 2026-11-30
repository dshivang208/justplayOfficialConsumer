import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

/** One admin-controlled charge line (platform fee, service charge, GST...). */
export type Charge = {
  code: string;
  label: string;
  kind: "percent" | "flat";
  value: number;
  applyOn: "base" | "running";
  sortOrder: number;
};

export type FeeItem = { code: string; label: string; amount: number; kind: "percent" | "flat"; value: number };

/** Used only until the live config loads / if it can't be fetched. Matches the
 *  original hard-coded pricing. The server always recomputes the real total. */
const FALLBACK: Charge[] = [
  { code: "platform_fee", label: "Platform fee", kind: "percent", value: 5, applyOn: "base", sortOrder: 10 },
  { code: "gst", label: "GST", kind: "percent", value: 18, applyOn: "running", sortOrder: 900 },
];

let cache: Charge[] = FALLBACK;
let loaded = false;
let inflight: Promise<void> | null = null;
const listeners = new Set<(c: Charge[]) => void>();

export function getCachedCharges(): Charge[] {
  return cache;
}

/** Mirrors public.compute_fees() on the server, rounding included. */
export function computeFees(base: number, charges: Charge[] = cache) {
  const b = Math.max(0, base || 0);
  let running = b;
  const items: FeeItem[] = [];
  let platformFee = 0;
  let gst = 0;
  for (const c of [...charges].sort((x, y) => x.sortOrder - y.sortOrder || x.code.localeCompare(y.code))) {
    const basis = c.applyOn === "base" ? b : running;
    const amount = Math.round(c.kind === "percent" ? (basis * c.value) / 100 : c.value);
    if (amount <= 0) continue;
    items.push({ code: c.code, label: c.label, amount, kind: c.kind, value: c.value });
    running += amount;
    if (c.code === "platform_fee") platformFee = amount;
    if (c.code === "gst") gst = amount;
  }
  return { items, platformFee, gst, total: running };
}

export function loadCharges(force = false): Promise<void> {
  if (loaded && !force) return Promise.resolve();
  if (inflight) return inflight;
  inflight = Promise.resolve(
    supabase
      .from("pricing_charges")
      .select("code, label, kind, value, apply_on, sort_order")
      .eq("enabled", true),
  )
    .then(({ data, error }) => {
      if (error || !data) return; // keep fallback
      cache = data.map((r) => ({
        code: r.code as string,
        label: r.label as string,
        kind: r.kind as "percent" | "flat",
        value: Number(r.value),
        applyOn: r.apply_on as "base" | "running",
        sortOrder: r.sort_order as number,
      }));
      loaded = true;
      listeners.forEach((l) => l(cache));
    })
    .catch(() => undefined)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Live charges for rendering; re-renders when the config arrives. */
export function usePricingCharges(): Charge[] {
  const [charges, setCharges] = useState<Charge[]>(cache);
  useEffect(() => {
    listeners.add(setCharges);
    void loadCharges(true);
    return () => {
      listeners.delete(setCharges);
    };
  }, []);
  return charges;
}

if (typeof window !== "undefined") void loadCharges();
