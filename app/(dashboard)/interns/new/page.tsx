"use client";

import { TypeLabel } from "@/components/shared/TypeLabel";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Loader2, UserCheck } from "lucide-react";
import Link from "next/link";
import { useCreateIntern } from "@/features/interns/hooks";
import { useUnlinkedInternUsers } from "@/features/users/hooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// ─── Schema ───────────────────────────────────────────────────────────────────

const schema = z.object({
  firstName:           z.string().min(1, "First name is required"),
  middleName:          z.string().optional(),
  lastName:            z.string().min(1, "Last name is required"),
  gender:              z.enum(["MALE", "FEMALE"], { required_error: "Choose male or female (letters use it for his/her)" }),
  institution:         z.string().optional(),
  institutionLocation: z.string().optional(),
  course:              z.string().optional(),
  level:               z.string().optional(),
  stateCode:           z.string().optional(),
  callUpNumber:        z.string().optional(),
  internshipType:      z.enum(["INTERNSHIP", "NYSC_IT"]),
  status:              z.enum(["SCREENED", "ONBOARDING", "ACTIVE", "COMPLETED"]).optional(),
  phone:               z.string().optional(),
  address:             z.string().optional(),
  startDate:           z.string().optional(),
  endDate:             z.string().optional(),
  userId:              z.string().optional(),
}).refine(
  (data) => {
    if (data.internshipType === "INTERNSHIP") {
      return !!data.institution && data.institution.trim().length > 0;
    }
    return true;
  },
  {
    message: "Institution is required for students on industrial training",
    path: ["institution"],
  }
).refine(
  (data) => data.internshipType !== "INTERNSHIP" || !!data.course?.trim(),
  { message: "Course of study/discipline is required for students on industrial training", path: ["course"] },
);

type FormValues = z.infer<typeof schema>;

// ─── Field helper ─────────────────────────────────────────────────────────────

function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required && <span className="ml-1 text-destructive">*</span>}
      </Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function NewInternPage() {
  return (
    <Suspense>
      <NewInternForm />
    </Suspense>
  );
}

function NewInternForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    setError,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { internshipType: "INTERNSHIP", status: "SCREENED" },
  });

  const mutation = useCreateIntern(() => router.push("/interns"), setError as (field: string, error: { type: string; message: string }) => void);
  const { data: unlinkedData, isLoading: isLoadingUnlinked } = useUnlinkedInternUsers();
  const unlinkedUsers = unlinkedData?.data?.users ?? [];

  // Pre-fill userId from query param (e.g. /interns/new?userId=abc123)
  // Used by the verification queue's "Add intern record" link after approval
  const userIdFromQuery = searchParams.get("userId");
  const selectedUserId = watch("userId");

  useEffect(() => {
    if (userIdFromQuery) {
      setValue("userId", userIdFromQuery);
    }
  }, [userIdFromQuery, setValue]);

  // When selected user changes, auto-fill name fields if not already populated
  useEffect(() => {
    if (selectedUserId && unlinkedUsers.length > 0) {
      const matched = unlinkedUsers.find((u) => u._id === selectedUserId);
      if (matched) {
        if (!watch("firstName")) setValue("firstName", matched.firstName);
        if (!watch("lastName")) setValue("lastName", matched.lastName);
      }
    }
  }, [selectedUserId, unlinkedUsers, setValue, watch]);

  const onSubmit = (values: FormValues) => {
    // Strip empty optional strings so the API doesn't receive ""
    const cleaned = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v !== "" && v !== undefined)
    ) as FormValues;
    mutation.mutate(cleaned);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Back nav */}
      <div>
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/interns">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to interns
          </Link>
        </Button>
        <h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.02em]">Add new intern</h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Personal info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
              Personal information
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Surname / Last name" required error={errors.lastName?.message}>
              <Input placeholder="e.g. Abubakar" {...register("lastName")} />
            </Field>
            <Field label="First name" required error={errors.firstName?.message}>
              <Input placeholder="e.g. Tolani" {...register("firstName")} />
            </Field>
            <Field label="Middle name (Optional)" error={errors.middleName?.message}>
              <Input placeholder="e.g. Chiamaka" {...register("middleName")} />
            </Field>
            <Field label="Sex / Gender" error={errors.gender?.message}>
              <Select
                value={watch("gender") ?? ""}
                onValueChange={(v) => setValue("gender", v as "MALE" | "FEMALE")}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FEMALE">Female</SelectItem>
                  <SelectItem value="MALE">Male</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Phone" error={errors.phone?.message}>
              <Input placeholder="08012345678" {...register("phone")} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Address" error={errors.address?.message}>
                <Textarea
                  placeholder="12 Marina, Lagos"
                  className="resize-none"
                  rows={2}
                  {...register("address")}
                />
              </Field>
            </div>
          </CardContent>
        </Card>

        {/* Academic info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
              Academic information
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Institution"
              required={watch("internshipType") !== "NYSC_IT"}
              error={errors.institution?.message}
            >
              <Input
                placeholder={
                  watch("internshipType") === "NYSC_IT"
                    ? "Optional for Corps members"
                    : "Lagos State University"
                }
                {...register("institution")}
              />
            </Field>
            <Field label="Institution Location" error={errors.institutionLocation?.message}>
              <Input placeholder="e.g. OJO, LAGOS STATE" {...register("institutionLocation")} />
            </Field>
            <Field
              label={watch("internshipType") === "NYSC_IT" ? "Course of Study/Discipline (Optional)" : "Course of Study/Discipline"}
              required={watch("internshipType") !== "NYSC_IT"}
              error={errors.course?.message}
            >
              <Input placeholder="e.g. Mass Communication" {...register("course")} />
            </Field>
            <Field
              label={watch("internshipType") === "NYSC_IT" ? "Qualification/Level of Study (Optional)" : "Qualification/Level of Study"}
              error={errors.level?.message}
            >
              <Input
                placeholder={
                  watch("internshipType") === "NYSC_IT"
                    ? "Optional (e.g. Batch A)"
                    : "300L"
                }
                {...register("level")}
              />
            </Field>
            <Field label="NYSC State Code (Optional)" error={errors.stateCode?.message}>
              <Input placeholder="e.g. LA/25A/14362" {...register("stateCode")} />
            </Field>
            <Field label="NYSC Call-Up Number (Optional)" error={errors.callUpNumber?.message}>
              <Input placeholder="e.g. NYSC/CUO/2025/182518" {...register("callUpNumber")} />
            </Field>
          </CardContent>
        </Card>

        {/* Internship info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
              Internship details
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" required error={errors.internshipType?.message}>
              <Select
                value={watch("internshipType")}
                onValueChange={(v) =>
                  setValue("internshipType", v as "INTERNSHIP" | "NYSC_IT")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INTERNSHIP"><TypeLabel type="INTERNSHIP" /> (SIWES / IT)</SelectItem>
                  <SelectItem value="NYSC_IT"><TypeLabel type="NYSC_IT" /> (NYSC)</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            <Field label="Initial status" error={errors.status?.message}>
              <Select
                value={watch("status") ?? "SCREENED"}
                onValueChange={(v) =>
                  setValue(
                    "status",
                    v as "SCREENED" | "ONBOARDING" | "ACTIVE" | "COMPLETED"
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SCREENED">Screened</SelectItem>
                  <SelectItem value="ONBOARDING">Onboarding</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            <Field label="Start date" error={errors.startDate?.message}>
              <Input type="date" {...register("startDate")} />
            </Field>
            <Field label="End date" error={errors.endDate?.message}>
              <Input type="date" {...register("endDate")} />
            </Field>
          </CardContent>
        </Card>

        {/* Linked account (optional) */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
              Linked account (optional)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Approved Intern Account" error={errors.userId?.message}>
              {unlinkedUsers.length > 0 ? (
                <Select
                  value={selectedUserId ?? "none"}
                  onValueChange={(val) => {
                    const finalVal = val === "none" ? "" : val;
                    setValue("userId", finalVal);
                    if (finalVal) {
                      const found = unlinkedUsers.find((u) => u._id === finalVal);
                      if (found) {
                        setValue("firstName", found.firstName);
                        setValue("lastName", found.lastName);
                      }
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select an approved user account..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Standalone (No user account) --</SelectItem>
                    {unlinkedUsers.map((u) => (
                      <SelectItem key={u._id} value={u._id}>
                        {u.firstName} {u.lastName} ({u.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : isLoadingUnlinked ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading approved accounts...
                </div>
              ) : (
                <div className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                  No unlinked approved accounts found. You can enter an account ID manually below or leave empty.
                </div>
              )}
            </Field>

            <div className="pt-2">
              <Label className="text-xs text-muted-foreground">Or Enter User ID Manually</Label>
              <Input
                placeholder="MongoDB User ID (optional)"
                className="mt-1.5 text-xs font-mono"
                {...register("userId")}
              />
            </div>

            <p className="text-xs text-muted-foreground">
              Linking an account associates this intern profile with their verified login credentials.
            </p>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <Button variant="outline" asChild>
            <Link href="/interns">Cancel</Link>
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Create intern
          </Button>
        </div>
      </form>
    </div>
  );
}
