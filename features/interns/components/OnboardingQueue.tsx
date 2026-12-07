"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ClipboardList, Pencil, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PersonCell } from "@/components/shared/PersonAvatar";
import { useTypeLabel } from "@/features/settings/hooks";
import { useOnboardingQueue, useReviewOnboarding } from "@/features/interns/hooks";
import type { InternObject } from "@/types";

const d = (v?: string) => (v ? new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");
const age = (v?: string) => (v ? Math.floor((Date.now() - new Date(v).getTime()) / (365.25 * 86_400_000)) : null);

/**
 * Interns' own onboarding forms waiting for HR. New interns can't use the app
 * until approved; existing interns who filled in missing details already can.
 */
export function OnboardingQueue() {
  const { data, isLoading, isError, refetch } = useOnboardingQueue();
  const review = useReviewOnboarding();
  const typeLabel = useTypeLabel();
  const [sendingBack, setSendingBack] = useState<InternObject | null>(null);
  const [note, setNote] = useState("");
  const rows = data?.data ?? [];

  if (isLoading) return <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-64 rounded-xl" />)}</div>;
  if (isError) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger-soft px-5 py-4 text-sm text-danger-foreground">
        Couldn&apos;t load onboarding forms.
        <Button variant="outline" size="sm" onClick={() => refetch()}>Try again</Button>
      </div>
    );
  }
  if (!rows.length) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed py-16 text-center">
        <ClipboardList className="h-7 w-7 text-muted-foreground" />
        <p className="mt-3 text-sm font-medium">No forms waiting</p>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">
          Interns fill in their own details in the app once you approve their account. Their forms appear here for you to check.
        </p>
      </div>
    );
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">
        Check each form matches their letter and ID. <span className="font-medium text-foreground">New</span> interns can start using the app once you approve.
        Department and supervisor are still assigned on their profile.
      </p>
      <ul className="space-y-4">
        {rows.map((i) => {
          const isNew = !i.onboarding?.approvedAt;
          const kin = i.nextOfKin;
          const groups: [string, [string, string][]][] = [
            ["About them", [
              ["Sex", i.gender === "MALE" ? "Male" : i.gender === "FEMALE" ? "Female" : "—"],
              ["Date of birth", `${d(i.dateOfBirth)}${age(i.dateOfBirth) !== null ? ` (${age(i.dateOfBirth)})` : ""}`],
              ["State of origin", i.stateOfOrigin ?? "—"],
              ["Phone", i.phone ?? "—"],
              ["Address", i.address ?? "—"],
            ]],
            ["Programme", [
              ["Type", typeLabel(i.internshipType)],
              ["Institution", [i.institution, i.institutionLocation].filter(Boolean).join(", ") || "—"],
              ["Course", [i.course, i.level].filter(Boolean).join(" · ") || "—"],
              ...(i.internshipType === "NYSC_IT" ? [["State code", i.stateCode ?? "—"], ["Call-up no.", i.callUpNumber ?? "—"]] as [string, string][] : []),
              ["Dates", `${d(i.startDate)} – ${d(i.endDate)}`],
              ["Preferred station", i.preferredStation ?? "—"],
            ]],
            ["Next of kin & guarantor", [
              ["Next of kin", kin?.name ? `${kin.name} (${kin.relationship ?? "?"})` : "—"],
              ["Their phone", kin?.phone ?? "—"],
              ["Guarantor", i.guarantor?.name ?? "Not given"],
              ["Guarantor NIN", i.guarantor?.nin ?? "—"],
              ["Guarantor phone", i.guarantor?.phone ?? "—"],
            ]],
          ];
          return (
            <li key={i._id} className="overflow-hidden rounded-xl border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <Link href={`/interns/${i._id}`}><PersonCell firstName={i.firstName} lastName={i.lastName} sub={`${[i.firstName, i.middleName, i.lastName].filter(Boolean).join(" ")} · sent ${d(i.onboarding?.submittedAt)}`} /></Link>
                  <span className={isNew ? "rounded-full bg-info-soft px-2 py-0.5 text-[11px] font-medium text-info-foreground" : "rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"}>
                    {isNew ? "New: waiting to start" : "Updated details"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" size="sm" asChild><Link href={`/interns/${i._id}/edit`}><Pencil /> Correct details</Link></Button>
                  <Button variant="outline" size="sm" onClick={() => { setSendingBack(i); setNote(""); }} disabled={review.isPending}><RotateCcw /> Ask for changes</Button>
                  <Button size="sm" onClick={() => review.mutate({ id: i._id, action: "APPROVE" })} disabled={review.isPending}><Check /> Approve</Button>
                </div>
              </div>
              <div className="grid gap-5 px-5 py-4 md:grid-cols-3">
                {groups.map(([title, rowsOf]) => (
                  <section key={title}>
                    <h3 className="mb-2 text-[12px] font-medium uppercase tracking-wide text-muted-foreground">{title}</h3>
                    <dl className="space-y-1.5 text-sm">
                      {rowsOf.map(([k, v]) => (
                        <div key={k} className="grid grid-cols-[110px_1fr] gap-2">
                          <dt className="text-muted-foreground">{k}</dt>
                          <dd className="min-w-0 break-words">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ))}
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog open={!!sendingBack} onOpenChange={(o) => !o && setSendingBack(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ask {sendingBack?.firstName} to change something</DialogTitle>
            <DialogDescription>They&apos;ll see your note at the top of their form and can&apos;t use the app until they send it again.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="onb-note">What needs changing?</Label>
            <Textarea id="onb-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Your end date should match your posting letter (30 June 2027)." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendingBack(null)}>Cancel</Button>
            <Button
              disabled={note.trim().length < 3 || review.isPending}
              onClick={() => sendingBack && review.mutate({ id: sendingBack._id, action: "REQUEST_CHANGES", note: note.trim() }, { onSuccess: () => setSendingBack(null) })}
            >
              Send back
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
