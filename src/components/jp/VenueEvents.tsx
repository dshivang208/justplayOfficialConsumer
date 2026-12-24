import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Trophy, Users } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

type Row = {
  id: string; title: string; date: string; time_label: string | null; sport: string;
  format: string | null; kind: string; entry_fee: number; fee_unit: string | null;
  participant_limit: number; participant_count: number;
};

/** Upcoming published events hosted by this venue (tournaments, leagues, classes…). Renders nothing if none. */
export function VenueEvents({ venueId }: { venueId: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    let active = true;
    const today = new Date().toISOString().slice(0, 10);
    void supabase
      .from("events")
      .select("id,title,date,time_label,sport,format,kind,entry_fee,fee_unit,participant_limit,participant_count")
      .eq("venue_id", venueId)
      .gte("date", today)
      .order("date", { ascending: true })
      .limit(6)
      .then(({ data }) => { if (active) setRows((data as Row[]) ?? []); });
    return () => { active = false; };
  }, [venueId]);

  if (rows.length === 0) return null;
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
        <Trophy className="h-4 w-4 text-primary" /> Upcoming events here
      </h2>
      <div className="mt-3 space-y-2.5">
        {rows.map((e) => {
          const left = Math.max(0, e.participant_limit - e.participant_count);
          return (
            <Link key={e.id} to="/events/$eventId" params={{ eventId: e.id }}
              className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 transition-colors hover:border-primary">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-foreground">{e.title}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {new Date(e.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    {e.time_label ? ` · ${e.time_label}` : ""}
                  </span>
                  <span>{e.format ?? e.kind} · {e.sport}</span>
                </div>
              </div>
              <div className="shrink-0 text-right text-xs">
                <div className="font-semibold text-foreground">{e.entry_fee > 0 ? `₹${e.entry_fee}` : "Free"}</div>
                <div className="inline-flex items-center gap-1 text-muted-foreground">
                  <Users className="h-3 w-3" />{left > 0 ? `${left} spots left` : "Full"}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
