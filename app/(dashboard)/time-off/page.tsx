"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarOff, Check, FileText, MailWarning, Paperclip, Plus, X } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { apiGetBlob, errorText } from "@/lib/api/client";
import { useInterns } from "@/features/interns/hooks";
import { useTypeLabel } from "@/features/settings/hooks";
import {
  useAbsences, useCancelTimeOff, useCloseQuery, useDecideTimeOff, useQueries, useRecordTimeOff, useSendQuery, useTimeOff,
} from "@/features/timeoff/hooks";
import {
  OUTCOME_LABEL, TIME_OFF_LABEL, timeOffPath,
  type AbsenceRow, type InternQuery, type QueryOutcome, type TimeOff, type TimeOffStatus, type TimeOffType,
} from "@/features/timeoff/api";
import { PageHeader, Section } from "@/components/shared/PageHeader";
import { PersonCell } from "@/components/shared/PersonAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils/cn";
import { toast } from "sonner";

type Tab = "requests" | "absences" | "queries";

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;
const day = (iso: string, withYear = true) =>
  new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso).toLocaleDateString("en-GB", {
    weekday: "short", day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: iso.length === 10 || iso.endsWith("T00:00:00.000Z") ? "UTC" : "Africa/Lagos",
  });
function weekdays(from: string, to: string) {
  let n = 0;
  for (let t = Date.parse(from.slice(0, 10)); t <= Date.parse(to.slice(0, 10)); t += 86_400_000) {
    const wd = new Date(t).getUTCDay();
    if (wd !== 0 && wd !== 6) n++;
  }
  return n;
}
const range = (t: { startDate: string; endDate: string }) =>
  t.startDate.slice(0, 10) === t.endDate.slice(0, 10) ? day(t.startDate) : `${day(t.startDate, false)} – ${day(t.endDate)}`;
function thisMonth() {
  return new Date(Date.now() + 60 * 60_000).toISOString().slice(0, 7);
}
function monthRange(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  return { from: `${ym}-01`, to: `${ym}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}` };
}
/** Three working days from now, 5pm Lagos, as a datetime-local value. */
function defaultDue() {
  const d = new Date(Date.now() + 60 * 60_000);
  let added = 0;
  while (added < 3) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) added++;
  }
  return `${d.toISOString().slice(0, 10)}T17:00`;
}

const STATUS_PILL: Record<string, string> = {
  PENDING: "bg-warning-soft text-warning-foreground",
  APPROVED: "bg-success-soft text-success-foreground",
  REJECTED: "bg-danger-soft text-danger-foreground",
  CANCELLED: "bg-muted text-muted-foreground",
  OPEN: "bg-warning-soft text-warning-foreground",
  ANSWERED: "bg-info-soft text-info-foreground",
  CLOSED: "bg-muted text-muted-foreground",
};
const STATUS_TEXT: Record<string, string> = {
  PENDING: "Waiting for you", APPROVED: "Approved", REJECTED: "Refused", CANCELLED: "Cancelled",
  OPEN: "Waiting for reply", ANSWERED: "Replied", CLOSED: "Closed",
};
function Pill({ status, label }: { status: string; label?: string }) {
  return <span className={cn("inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-medium", STATUS_PILL[status])}>{label ?? STATUS_TEXT[status]}</span>;
}

async function openDocument(id: string) {
  const w = window.open("", "_blank");
  try {
    const blob = await apiGetBlob(timeOffPath(id));
    const url = URL.createObjectURL(blob);
    if (w) w.location.href = url; else window.location.href = url;
  } catch (e) {
    w?.close();
    toast.error(errorText(e, "Couldn't open the document."));
  }
}

export default function TimeOffPage() {
  const { user } = useAuth();
  const isHR = user?.role === "HR";
  const [tab, setTab] = useState<Tab>("requests");
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "absences" || t === "queries") setTab(t);
  }, []);
  const choose = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, "", t === "requests" ? "/time-off" : `/time-off?tab=${t}`);
  };

  const pending = useTimeOff("PENDING");
  const answered = useQueries("ANSWERED", isHR);
  const [recording, setRecording] = useState(false);

  const tabs: { key: Tab; label: string; count?: number; hrOnly?: boolean }[] = [
    { key: "requests", label: "Time off", count: isHR ? pending.data?.total : undefined },
    { key: "absences", label: "Absences", hrOnly: true },
    { key: "queries", label: "Queries", count: answered.data?.total, hrOnly: true },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={isHR ? "Time off & queries" : "Time off"}
        description={
          isHR
            ? "Approve interns' time off (their supervisor gets a message when you do), see who missed work without approval, and send formal queries."
            : "Time off HR has approved for interns in your department(s), and requests still waiting."
        }
        actions={isHR && <Button onClick={() => setRecording(true)}><Plus /> Record time off</Button>}
      />

      {isHR && (
        <div role="tablist" aria-label="Sections" className="flex gap-1 border-b">
          {tabs.filter((t) => isHR || !t.hrOnly).map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => choose(t.key)}
              className={cn(
                "-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium",
                tab === t.key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              {!!t.count && <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{t.count}</span>}
            </button>
          ))}
        </div>
      )}

      {tab === "requests" && <Requests isHR={isHR} />}
      {tab === "absences" && isHR && <Absences />}
      {tab === "queries" && isHR && <Queries />}

      {isHR && <RecordDialog open={recording} onOpenChange={setRecording} />}
    </div>
  );
}

// ─── Time off requests ───────────────────────────────────────────────────────

function Requests({ isHR }: { isHR: boolean }) {
  const [status, setStatus] = useState<TimeOffStatus | undefined>(isHR ? "PENDING" : undefined);
  const { data, isLoading, isError, refetch } = useTimeOff(status);
  const decide = useDecideTimeOff();
  const cancel = useCancelTimeOff();
  const [refusing, setRefusing] = useState<TimeOff | null>(null);
  const [note, setNote] = useState("");
  const rows = data?.data ?? [];
  const filters: { key?: TimeOffStatus; label: string }[] = isHR
    ? [{ key: "PENDING", label: "Waiting" }, { key: "APPROVED", label: "Approved" }, { label: "All" }]
    : [{ label: "All" }, { key: "APPROVED", label: "Approved" }, { key: "PENDING", label: "Waiting for HR" }];

  return (
    <Section bodyClassName="p-0" title={undefined}>
      <div className="flex flex-wrap gap-1.5 border-b px-4 py-3">
        {filters.map((f) => (
          <button
            key={f.label}
            onClick={() => setStatus(f.key)}
            className={cn("h-8 rounded-full border px-3 text-[13px] font-medium", status === f.key ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
          >
            {f.label}
          </button>
        ))}
      </div>
      {isLoading ? (
        <div className="space-y-2 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : isError ? (
        <div className="p-10 text-center">
          <p className="font-medium">Couldn&apos;t load time off</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>Try again</Button>
        </div>
      ) : !rows.length ? (
        <div className="flex flex-col items-center py-14 text-center">
          <CalendarOff className="h-7 w-7 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">{status === "PENDING" ? "No requests waiting" : "Nothing here yet"}</p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">Interns ask for time off in the app, under Me → Time off. {isHR && "You can also record it for them with Record time off."}</p>
        </div>
      ) : (
        <ul className="divide-y">
          {rows.map((t) => {
            const n = weekdays(t.startDate, t.endDate);
            return (
              <li key={t._id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/interns/${t.intern?._id}`}>
                      <PersonCell firstName={t.intern?.firstName ?? "?"} lastName={t.intern?.lastName ?? ""} sub={t.intern?.department?.name ?? "No department yet"} />
                    </Link>
                    <Pill status={t.status} />
                  </div>
                  <p className="text-sm">
                    <span className="font-medium">{TIME_OFF_LABEL[t.type]}</span>
                    <span className="text-muted-foreground"> · {range(t)} · {n} working day{n === 1 ? "" : "s"}</span>
                  </p>
                  <p className="whitespace-pre-wrap text-sm text-secondary-foreground">{t.reason}</p>
                  {t.attachment && (
                    <button onClick={() => openDocument(t._id)} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline">
                      <Paperclip className="h-3.5 w-3.5" /> {t.attachment.name}
                    </button>
                  )}
                  {t.decisionNote && t.status !== "PENDING" && (
                    <p className="text-xs text-muted-foreground">HR note: {t.decisionNote}</p>
                  )}
                </div>
                {isHR && (
                  <div className="flex shrink-0 gap-2">
                    {t.status === "PENDING" && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => { setRefusing(t); setNote(""); }} disabled={decide.isPending}><X /> Refuse</Button>
                        <Button size="sm" onClick={() => decide.mutate({ id: t._id, action: "APPROVE" })} disabled={decide.isPending}><Check /> Approve</Button>
                      </>
                    )}
                    {t.status === "APPROVED" && (
                      <Button variant="ghost" size="sm" onClick={() => confirm("Cancel this time off? Those days will count as absences again.") && cancel.mutate(t._id)} disabled={cancel.isPending}>
                        Cancel
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={!!refusing} onOpenChange={(o) => !o && setRefusing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Refuse {refusing?.intern?.firstName}&apos;s time off</DialogTitle>
            <DialogDescription>They&apos;ll see your reason in the app. If they stay away anyway, those days count as unexplained absences.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="refuse-note">Reason</Label>
            <Textarea id="refuse-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Please bring your NYSC approval letter first." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRefusing(null)}>Back</Button>
            <Button
              variant="destructive"
              disabled={note.trim().length < 3 || decide.isPending}
              onClick={() => refusing && decide.mutate({ id: refusing._id, action: "REJECT", note: note.trim() }, { onSuccess: () => setRefusing(null) })}
            >
              Refuse
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

function RecordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data: interns } = useInterns({ status: "ACTIVE", limit: 100 });
  const record = useRecordTimeOff();
  const blank = { internId: "", type: "SICK" as TimeOffType, startDate: "", endDate: "", reason: "" };
  const [f, setF] = useState(blank);
  useEffect(() => { if (open) setF(blank); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const people = [...(interns?.data ?? [])].sort((a, b) => a.lastName.localeCompare(b.lastName));
  const ok = f.internId && f.startDate && f.endDate && f.endDate >= f.startDate && f.reason.trim().length >= 3;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record time off</DialogTitle>
          <DialogDescription>For an intern who came to you directly. It&apos;s approved straight away and their supervisor gets a message.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Intern</Label>
            <Select value={f.internId} onValueChange={(v) => setF({ ...f, internId: v })}>
              <SelectTrigger><SelectValue placeholder="Choose an intern" /></SelectTrigger>
              <SelectContent>
                {people.map((i) => <SelectItem key={i._id} value={i._id}>{i.firstName} {i.lastName}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Type</Label>
            <Select value={f.type} onValueChange={(v) => setF({ ...f, type: v as TimeOffType })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(TIME_OFF_LABEL) as TimeOffType[]).map((k) => <SelectItem key={k} value={k}>{TIME_OFF_LABEL[k]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rec-from">First day off</Label>
            <Input id="rec-from" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value, endDate: f.endDate && f.endDate >= e.target.value ? f.endDate : e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rec-to">Last day off</Label>
            <Input id="rec-to" type="date" min={f.startDate} value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="rec-reason">Reason</Label>
            <Textarea id="rec-reason" rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} maxLength={1000} placeholder="e.g. Hospital admission; medical report seen by HR." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!ok || record.isPending} onClick={() => record.mutate({ ...f, reason: f.reason.trim() }, { onSuccess: () => onOpenChange(false) })}>
            Record and approve
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Unexplained absences ────────────────────────────────────────────────────

function Absences() {
  const typeLabel = useTypeLabel();
  const [month, setMonth] = useState(thisMonth);
  const period = monthRange(month);
  const { data, isLoading, isError, refetch } = useAbsences(period.from, period.to);
  const [querying, setQuerying] = useState<AbsenceRow | null>(null);
  const rows = data?.rows ?? [];
  const totalCut = rows.reduce((s, r) => s + r.recommendedCut, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <Label htmlFor="abs-month" className="text-xs">Month</Label>
          <Input id="abs-month" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-9 w-[180px]" />
        </div>
        {!!totalCut && <p className="text-[13px] text-muted-foreground">Recommended cuts this month: <span className="font-mono font-medium text-foreground">{naira(totalCut)}</span></p>}
      </div>

      <p className="flex items-start gap-2 rounded-lg border bg-card px-4 py-3 text-[13px] text-muted-foreground">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        <span>
          Weekdays with no check-in and no approved or pending time off, up to yesterday. Corps members get one free weekday a week for CDS, and{" "}
          <Link href="/configuration?tab=holidays" className="font-medium text-primary hover:underline">public holidays</Link> don&apos;t count.
          You&apos;re notified as new absences appear. The recommended cut is one day&apos;s allowance for each day; the{" "}
          <Link href="/stipends" className="font-medium text-primary hover:underline">Stipends</Link> report already leaves these days out of the suggested amount.
        </span>
      </p>

      <Section bodyClassName="p-0">
        {isLoading ? (
          <div className="space-y-2 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : isError ? (
          <div className="p-10 text-center">
            <p className="font-medium">Couldn&apos;t load absences</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>Try again</Button>
          </div>
        ) : !rows.length ? (
          <p className="p-10 text-center text-sm text-muted-foreground">Nobody missed work without approval this month.</p>
        ) : (
          <ul className="divide-y">
            {rows.map((r) => {
              const open = r.days.filter((d) => !r.queriedDays.includes(d));
              return (
                <li key={r.internId} className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-center">
                  <div className="w-[220px] shrink-0">
                    <Link href={`/interns/${r.internId}`}>
                      <PersonCell firstName={r.firstName} lastName={r.lastName} sub={`${typeLabel(r.internshipType)}${r.department ? ` · ${r.department}` : ""}`} />
                    </Link>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-sm font-medium">{r.days.length} day{r.days.length === 1 ? "" : "s"} missed without approval</p>
                    <div className="flex flex-wrap gap-1.5">
                      {r.days.map((d) => (
                        <span key={d} className={cn("rounded-md border px-1.5 py-0.5 font-mono text-[11px]", r.queriedDays.includes(d) ? "text-muted-foreground line-through" : "")} title={r.queriedDays.includes(d) ? "Already in a query" : undefined}>
                          {day(d, false)}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="w-[220px] shrink-0 text-[13px]">
                    {r.onAllowance ? (
                      <>
                        <p className="font-medium text-danger-foreground">Recommend cutting {naira(r.recommendedCut)}</p>
                        <p className="text-xs text-muted-foreground">{r.days.length} × {naira(r.dailyRate)} a day</p>
                      </>
                    ) : (
                      <p className="text-muted-foreground">Not on allowance</p>
                    )}
                  </div>
                  <div className="shrink-0">
                    {open.length ? (
                      <Button size="sm" variant="outline" onClick={() => setQuerying(r)}><MailWarning /> Send query</Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Queried</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <QueryDialog row={querying} onClose={() => setQuerying(null)} />
    </div>
  );
}

function QueryDialog({ row, onClose }: { row: AbsenceRow | null; onClose: () => void }) {
  const send = useSendQuery();
  const [f, setF] = useState({ subject: "", body: "", dueAt: "" });
  const days = useMemo(() => (row ? row.days.filter((d) => !row.queriedDays.includes(d)) : []), [row]);
  useEffect(() => {
    if (!row) return;
    const list = days.map((d) => day(d)).join(", ");
    setF({
      subject: `Absence without approval (${days.length} day${days.length === 1 ? "" : "s"})`,
      body:
        `Dear ${row.firstName},\n\nOur records show you were absent from work without approved time off on: ${list}.\n\n` +
        `Please explain in writing why you were absent and why you did not get approval beforehand.\n\n` +
        `Unauthorised absence may attract disciplinary action, which can include losing part of your allowance.`,
      dueAt: defaultDue(),
    });
  }, [row, days]);

  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Query {row?.firstName} {row?.lastName}</DialogTitle>
          <DialogDescription>They get a notification and must reply in writing in the app by the deadline.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="q-subject">Subject</Label>
            <Input id="q-subject" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} maxLength={150} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="q-body">Query</Label>
            <Textarea id="q-body" rows={8} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} maxLength={4000} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="q-due">Reply by</Label>
            <Input id="q-due" type="datetime-local" value={f.dueAt} onChange={(e) => setF({ ...f, dueAt: e.target.value })} className="w-[240px]" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!row || f.subject.trim().length < 3 || f.body.trim().length < 10 || !f.dueAt || send.isPending}
            onClick={() =>
              row &&
              send.mutate(
                { internId: row.internId, subject: f.subject.trim(), body: f.body.trim(), dates: days, dueAt: new Date(`${f.dueAt}:00+01:00`).toISOString() },
                { onSuccess: onClose },
              )
            }
          >
            Send query
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Queries ─────────────────────────────────────────────────────────────────

function Queries() {
  const [status, setStatus] = useState<"OPEN" | "ANSWERED" | "CLOSED" | undefined>(undefined);
  const { data, isLoading, isError, refetch } = useQueries(status);
  const [closing, setClosing] = useState<InternQuery | null>(null);
  const rows = data?.data ?? [];
  const now = Date.now();

  return (
    <Section bodyClassName="p-0">
      <div className="flex flex-wrap gap-1.5 border-b px-4 py-3">
        {([[undefined, "All"], ["ANSWERED", "Replied"], ["OPEN", "Waiting for reply"], ["CLOSED", "Closed"]] as const).map(([k, label]) => (
          <button
            key={label}
            onClick={() => setStatus(k)}
            className={cn("h-8 rounded-full border px-3 text-[13px] font-medium", status === k ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
          >
            {label}
          </button>
        ))}
      </div>
      {isLoading ? (
        <div className="space-y-2 p-5">{[0, 1].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : isError ? (
        <div className="p-10 text-center">
          <p className="font-medium">Couldn&apos;t load queries</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>Try again</Button>
        </div>
      ) : !rows.length ? (
        <div className="flex flex-col items-center py-14 text-center">
          <FileText className="h-7 w-7 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">No queries</p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">Send one from the Absences tab.</p>
        </div>
      ) : (
        <ul className="divide-y">
          {rows.map((q) => {
            const overdue = q.status === "OPEN" && Date.parse(q.dueAt) < now;
            return (
              <li key={q._id} className="space-y-3 px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/interns/${q.intern?._id}`} className="text-sm font-medium hover:underline">{q.intern?.firstName} {q.intern?.lastName}</Link>
                      <Pill status={q.status} label={q.status === "CLOSED" && q.outcome ? OUTCOME_LABEL[q.outcome] : overdue ? "Overdue" : undefined} />
                    </div>
                    <p className="text-sm font-medium">{q.subject}</p>
                    <p className="text-xs text-muted-foreground">Sent {day(q.createdAt)} · reply by {day(q.dueAt)}</p>
                  </div>
                  {q.status !== "CLOSED" && <Button size="sm" variant={q.status === "ANSWERED" ? "default" : "outline"} onClick={() => setClosing(q)}>Decide outcome</Button>}
                </div>
                <details className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
                  <summary className="cursor-pointer text-[13px] text-muted-foreground">The query</summary>
                  <p className="mt-2 whitespace-pre-wrap">{q.body}</p>
                </details>
                {q.response ? (
                  <div className="rounded-lg border-l-2 border-primary bg-card px-3 py-2">
                    <p className="text-xs text-muted-foreground">Their reply · {day(q.respondedAt!)}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{q.response}</p>
                  </div>
                ) : q.status !== "CLOSED" && <p className="text-[13px] text-muted-foreground">No reply yet.</p>}
                {q.status === "CLOSED" && (
                  <p className="text-[13px] text-muted-foreground">
                    Outcome: <span className="font-medium text-foreground">{q.outcome && OUTCOME_LABEL[q.outcome]}</span>
                    {q.cutAmount ? ` (${naira(q.cutAmount)})` : ""}{q.outcomeNote ? ` · ${q.outcomeNote}` : ""}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <CloseDialog query={closing} onClose={() => setClosing(null)} />
    </Section>
  );
}

function CloseDialog({ query, onClose }: { query: InternQuery | null; onClose: () => void }) {
  const close = useCloseQuery();
  const [outcome, setOutcome] = useState<QueryOutcome>("EXPLANATION_ACCEPTED");
  const [note, setNote] = useState("");
  const [cut, setCut] = useState("");
  const month = query?.dates?.[0]?.slice(0, 7) ?? thisMonth();
  const { data: abs } = useAbsences(monthRange(month).from, monthRange(month).to, !!query);
  const rate = abs?.rows.find((r) => r.internId === query?.intern?._id)?.dailyRate ?? 0;
  useEffect(() => {
    if (!query) return;
    setOutcome(query.status === "OPEN" && Date.parse(query.dueAt) < Date.now() ? "ALLOWANCE_CUT" : "EXPLANATION_ACCEPTED");
    setNote("");
    setCut("");
  }, [query]);
  useEffect(() => {
    if (query && outcome === "ALLOWANCE_CUT" && !cut && rate) setCut(String(rate * (query.dates?.length || 1)));
  }, [outcome, rate, query]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Dialog open={!!query} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Decide: {query?.subject}</DialogTitle>
          <DialogDescription>The intern is told the outcome. Nothing is deducted automatically; use the amount when paying stipends.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Outcome</Label>
            <Select value={outcome} onValueChange={(v) => setOutcome(v as QueryOutcome)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(OUTCOME_LABEL) as QueryOutcome[]).map((k) => <SelectItem key={k} value={k}>{OUTCOME_LABEL[k]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {outcome === "ALLOWANCE_CUT" && (
            <div className="space-y-1.5">
              <Label htmlFor="cut">Amount to cut (₦)</Label>
              <Input id="cut" inputMode="numeric" value={cut} onChange={(e) => setCut(e.target.value.replace(/[^\d]/g, ""))} className="w-[180px] font-mono" />
              {!!rate && <p className="text-xs text-muted-foreground">Recommended: {query?.dates?.length || 1} day{(query?.dates?.length ?? 1) === 1 ? "" : "s"} × {naira(rate)}</p>}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="close-note">Note to the intern (optional)</Label>
            <Textarea id="close-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={close.isPending || (outcome === "ALLOWANCE_CUT" && !cut)}
            onClick={() => query && close.mutate({ id: query._id, outcome, note: note.trim() || undefined, cutAmount: outcome === "ALLOWANCE_CUT" ? Number(cut) : undefined }, { onSuccess: onClose })}
          >
            Close query
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
