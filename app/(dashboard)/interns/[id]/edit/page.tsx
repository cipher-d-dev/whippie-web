"use client";

import { TypeLabel } from "@/components/shared/TypeLabel";
import { use, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useIntern, useUpdateIntern } from "@/features/interns/hooks";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// ─── Schema ───────────────────────────────────────────────────────────────────

const schema = z.object({
  // HR fields
  status:              z.enum(["SCREENED", "ONBOARDING", "ACTIVE", "COMPLETED"]).optional(),
  internshipType:      z.enum(["INTERNSHIP", "NYSC_IT"]).optional(),
  startDate:           z.string().optional(),
  endDate:             z.string().optional(),
  // Shared fields
  firstName:           z.string().optional(),
  middleName:          z.string().optional(),
  lastName:            z.string().optional(),
  gender:              z.enum(["MALE", "FEMALE"], { required_error: "Choose male or female (letters use it for his/her)" }),
  phone:               z.string().optional(),
  address:             z.string().optional(),
  institution:         z.string().optional(),
  institutionLocation: z.string().optional(),
  course:              z.string().optional(),
  level:               z.string().optional(),
  stateCode:           z.string().optional(),
  callUpNumber:        z.string().optional(),
  // From the intern's onboarding form (HR can correct them)
  dateOfBirth:         z.string().optional(),
  stateOfOrigin:       z.string().optional(),
  preferredStation:    z.string().optional(),
  kinName:             z.string().optional(),
  kinRelationship:     z.string().optional(),
  kinPhone:            z.string().optional(),
  gName:               z.string().optional(),
  gPhone:              z.string().optional(),
  gNin:                z.string().regex(/^(\d{11})?$/, "A NIN is 11 digits").optional(),
  gAddress:            z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

// ─── Field helper ─────────────────────────────────────────────────────────────

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function EditInternPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router  = useRouter();

  const { data, isLoading } = useIntern(id);
  const intern = data?.data?.intern;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
    setError,
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  // Pre-fill once the intern loads
  useEffect(() => {
    if (!intern) return;
    reset({
      status:              intern.status,
      internshipType:      intern.internshipType,
      startDate:           intern.startDate?.slice(0, 10) ?? "",
      endDate:             intern.endDate?.slice(0, 10) ?? "",
      firstName:           intern.firstName,
      middleName:          intern.middleName ?? "",
      lastName:            intern.lastName,
      gender:              intern.gender,
      phone:               intern.phone ?? "",
      address:             intern.address ?? "",
      institution:         intern.institution,
      institutionLocation: intern.institutionLocation ?? "",
      course:              intern.course,
      level:               intern.level ?? "",
      stateCode:           intern.stateCode ?? "",
      callUpNumber:        intern.callUpNumber ?? "",
      dateOfBirth:         intern.dateOfBirth?.slice(0, 10) ?? "",
      stateOfOrigin:       intern.stateOfOrigin ?? "",
      preferredStation:    intern.preferredStation ?? "",
      kinName:             intern.nextOfKin?.name ?? "",
      kinRelationship:     intern.nextOfKin?.relationship ?? "",
      kinPhone:            intern.nextOfKin?.phone ?? "",
      gName:               intern.guarantor?.name ?? "",
      gPhone:              intern.guarantor?.phone ?? "",
      gNin:                intern.guarantor?.nin ?? "",
      gAddress:            intern.guarantor?.address ?? "",
    });
  }, [intern, reset]);

  const mutation = useUpdateIntern(id, () =>
    router.push(`/interns/${id}`), setError as (field: string, error: { type: string; message: string }) => void
  );

  const onSubmit = ({ kinName, kinRelationship, kinPhone, gName, gPhone, gNin, gAddress, ...values }: FormValues) => {
    // Only send fields that have a value
    const cleaned = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v !== "" && v !== undefined)
    ) as Record<string, unknown>;
    if (kinName || kinRelationship || kinPhone) {
      cleaned.nextOfKin = Object.fromEntries(Object.entries({ name: kinName, relationship: kinRelationship, phone: kinPhone }).filter(([, v]) => v));
    }
    if (gName || gPhone || gNin || gAddress) {
      cleaned.guarantor = Object.fromEntries(Object.entries({ name: gName, phone: gPhone, nin: gNin, address: gAddress }).filter(([, v]) => v));
    }
    mutation.mutate(cleaned as never);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (!intern) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <p className="text-sm text-destructive">Intern not found.</p>
        <Button variant="outline" size="sm" asChild>
          <Link href="/interns">Back to interns</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href={`/interns/${id}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to intern
          </Link>
        </Button>
        <h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.02em]">
          Edit — {intern.firstName} {intern.lastName}
        </h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* HR-only fields */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
              Internship details (HR)
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Status" error={errors.status?.message}>
              <Select
                value={watch("status") ?? ""}
                onValueChange={(v) =>
                  setValue("status", v as FormValues["status"])
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SCREENED">Screened</SelectItem>
                  <SelectItem value="ONBOARDING">Onboarding</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            <Field label="Type" error={errors.internshipType?.message}>
              <Select
                value={watch("internshipType") ?? ""}
                onValueChange={(v) =>
                  setValue("internshipType", v as FormValues["internshipType"])
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INTERNSHIP"><TypeLabel type="INTERNSHIP" /> (SIWES / IT)</SelectItem>
                  <SelectItem value="NYSC_IT"><TypeLabel type="NYSC_IT" /> (NYSC)</SelectItem>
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

        {/* Personal info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
              Personal information
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Surname / Last name" error={errors.lastName?.message}>
              <Input placeholder="e.g. Abubakar" {...register("lastName")} />
            </Field>
            <Field label="First name" error={errors.firstName?.message}>
              <Input placeholder="e.g. Tolani" {...register("firstName")} />
            </Field>
            <Field label="Middle name" error={errors.middleName?.message}>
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
              <Field label="Date of birth">
                <Input type="date" {...register("dateOfBirth")} />
              </Field>
              <Field label="State of origin">
                <Input placeholder="e.g. Ogun" {...register("stateOfOrigin")} />
              </Field>
              <Field label="Preferred station">
                <Input placeholder="e.g. AIT" {...register("preferredStation")} />
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Next of kin</CardTitle>
            <CardDescription>Only HR sees this.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Name"><Input {...register("kinName")} /></Field>
              <Field label="Relationship"><Input placeholder="e.g. Mother" {...register("kinRelationship")} /></Field>
              <Field label="Phone"><Input type="tel" {...register("kinPhone")} /></Field>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Guarantor</CardTitle>
            <CardDescription>Only HR sees this.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name"><Input {...register("gName")} /></Field>
              <Field label="Phone"><Input type="tel" {...register("gPhone")} /></Field>
              <Field label="NIN" error={errors.gNin?.message}><Input inputMode="numeric" maxLength={11} placeholder="11 digits" {...register("gNin")} /></Field>
              <Field label="Address"><Input {...register("gAddress")} /></Field>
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
            <Field label="Institution" error={errors.institution?.message}>
              <Input {...register("institution")} />
            </Field>
            <Field label="Institution Location" error={errors.institutionLocation?.message}>
              <Input placeholder="e.g. OJO, LAGOS STATE" {...register("institutionLocation")} />
            </Field>
            <Field label="Course of Study/Discipline" error={errors.course?.message}>
              <Input {...register("course")} />
            </Field>
            <Field label="Qualification/Level of Study" error={errors.level?.message}>
              <Input placeholder="300L" {...register("level")} />
            </Field>
            <Field label="NYSC State Code (Optional)" error={errors.stateCode?.message}>
              <Input placeholder="e.g. LA/25A/14362" {...register("stateCode")} />
            </Field>
            <Field label="NYSC Call-Up Number (Optional)" error={errors.callUpNumber?.message}>
              <Input placeholder="e.g. NYSC/CUO/2025/182518" {...register("callUpNumber")} />
            </Field>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button variant="outline" asChild>
            <Link href={`/interns/${id}`}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Save changes
          </Button>
        </div>
      </form>
    </div>
  );
}
