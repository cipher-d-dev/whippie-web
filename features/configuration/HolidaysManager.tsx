"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useSettings, useUpdateSettings } from "@/features/settings/hooks";
import type { Holiday } from "@/features/settings/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Section } from "@/components/shared/PageHeader";
import { cn } from "@/lib/utils/cn";

const fmt = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const isWeekend = (iso: string) => [0, 6].includes(new Date(`${iso}T00:00:00Z`).getUTCDay());
const today = () => new Date(Date.now() + 60 * 60_000).toISOString().slice(0, 10);

/** Public holidays and office closures: nobody is marked absent on these days. */
export function HolidaysManager() {
  const { settings, isLoading } = useSettings();
  const save = useUpdateSettings();
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [showPast, setShowPast] = useState(false);

  const list = settings.holidays ?? [];
  const now = today();
  const upcoming = list.filter((h) => h.date >= now);
  const past = list.filter((h) => h.date < now);
  const clash = list.some((h) => h.date === date);

  const saveList = (next: Holiday[], onDone?: () => void) =>
    save.mutate({ holidays: [...next].sort((a, b) => a.date.localeCompare(b.date)) }, { onSuccess: onDone });

  const row = (h: Holiday, faded = false) => (
    <li key={h.date} className={cn("flex items-center gap-3 px-5 py-2.5", faded && "text-muted-foreground")}>
      <span className="w-[130px] shrink-0 font-mono text-[13px] tabular">{fmt(h.date)}</span>
      <span className="min-w-0 flex-1 text-sm">{h.name}</span>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-muted-foreground hover:text-danger-foreground"
        disabled={save.isPending}
        onClick={() => confirm(`Remove ${h.name} (${fmt(h.date)})? Interns who don't check in that day will count as absent.`) && saveList(list.filter((x) => x.date !== h.date))}
        aria-label={`Remove ${h.name}`}
      >
        <X className="h-4 w-4" />
      </Button>
    </li>
  );

  return (
    <Section
      title="Public holidays"
      description="Nobody is marked absent, alerted or recommended a cut on these days. Nigeria's fixed holidays and Easter are filled in; holidays on a weekend are moved to the next working day."
      bodyClassName="p-0"
    >
      {isLoading ? (
        <div className="space-y-2 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-9" />)}</div>
      ) : (
        <>
          {upcoming.length ? (
            <ul className="divide-y">{upcoming.map((h) => row(h))}</ul>
          ) : (
            <p className="px-5 py-6 text-sm text-muted-foreground">No upcoming holidays. Add them below.</p>
          )}
          {past.length > 0 && (
            <div className="border-t">
              <button onClick={() => setShowPast(!showPast)} className="px-5 py-2.5 text-[13px] font-medium text-primary hover:underline">
                {showPast ? "Hide" : "Show"} {past.length} past holiday{past.length === 1 ? "" : "s"}
              </button>
              {showPast && <ul className="divide-y border-t">{past.map((h) => row(h, true))}</ul>}
            </div>
          )}
        </>
      )}

      <form
        className="flex flex-wrap items-end gap-2 border-t px-5 py-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!date || !name.trim() || clash) return;
          saveList([...list, { date, name: name.trim() }], () => { setDate(""); setName(""); });
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="hol-date" className="text-xs">Date</Label>
          <Input id="hol-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-[170px]" />
        </div>
        <div className="min-w-[200px] flex-1 space-y-1">
          <Label htmlFor="hol-name" className="text-xs">Name</Label>
          <Input id="hol-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Eid-el-Fitr" maxLength={80} className="h-9" />
        </div>
        <Button type="submit" size="sm" className="h-9" disabled={!date || !name.trim() || clash || save.isPending}><Plus /> Add holiday</Button>
        {clash && <p className="w-full text-xs text-danger-foreground">{fmt(date)} is already on the list.</p>}
        {date && !clash && isWeekend(date) && <p className="w-full text-xs text-muted-foreground">That&apos;s a weekend, which is never counted anyway. Add the working day it moves to instead.</p>}
      </form>
      <p className="border-t px-5 py-3 text-xs text-muted-foreground">
        Eid-el-Fitr, Eid-el-Kabir and Mawlid depend on the moon, so add them when the Federal Government announces the dates. Add any other day the office is closed too.
      </p>
    </Section>
  );
}
