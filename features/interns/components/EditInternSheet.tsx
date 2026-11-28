"use client";

import { TypeLabel } from "@/components/shared/TypeLabel";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { useUpdateIntern } from "@/features/interns/hooks";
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Intern } from "@/types";

const schema = z.object({
  status:              z.enum(["SCREENED", "ONBOARDING", "ACTIVE", "COMPLETED"]).optional(),
  internshipType:      z.enum(["INTERNSHIP", "NYSC_IT"]).optional(),
  startDate:           z.string().optional(),
  endDate:             z.string().optional(),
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
});

type FormValues = z.infer<typeof schema>;

function toInputDate(iso?: string | null): string {
  if (!iso) return "";
  return iso.split("T")[0];
}

interface EditInternSheetProps {
  intern: Intern | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditInternSheet({ intern, open, onOpenChange }: EditInternSheetProps) {
  const updateIntern = useUpdateIntern(intern?._id ?? "");

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (intern) {
      reset({
        status:              intern.status,
        internshipType:      intern.internshipType,
        startDate:           toInputDate(intern.startDate),
        endDate:             toInputDate(intern.endDate),
        firstName:           intern.firstName ?? "",
        middleName:          intern.middleName ?? "",
        lastName:            intern.lastName ?? "",
        gender:              intern.gender,
        phone:               intern.phone ?? "",
        address:             intern.address ?? "",
        institution:         intern.institution ?? "",
        institutionLocation: intern.institutionLocation ?? "",
        course:              intern.course ?? "",
        level:               intern.level ?? "",
        stateCode:           intern.stateCode ?? "",
        callUpNumber:        intern.callUpNumber ?? "",
      });
    }
  }, [intern, reset]);

  const onSubmit = (values: FormValues) => {
    if (!intern) return;

    // Helper to sanitize values: omit empty strings for optional fields or trim them
    const cleanString = (val?: string) => {
      if (val === undefined) return undefined;
      const trimmed = val.trim();
      return trimmed === "" ? undefined : trimmed;
    };

    updateIntern.mutate(
      {
        ...(values.status && { status: values.status }),
        ...(values.internshipType && { internshipType: values.internshipType }),
        ...(cleanString(values.startDate) && { startDate: values.startDate }),
        ...(cleanString(values.endDate) && { endDate: values.endDate }),
        ...(cleanString(values.firstName) && { firstName: cleanString(values.firstName) }),
        ...(values.middleName !== undefined && { middleName: values.middleName.trim() }),
        ...(cleanString(values.lastName) && { lastName: cleanString(values.lastName) }),
        ...(values.gender && { gender: values.gender }),
        ...(values.phone !== undefined && { phone: values.phone.trim() }),
        ...(values.address !== undefined && { address: values.address.trim() }),
        ...(cleanString(values.institution) && { institution: cleanString(values.institution) }),
        ...(values.institutionLocation !== undefined && { institutionLocation: values.institutionLocation.trim() }),
        ...(cleanString(values.course) && { course: cleanString(values.course) }),
        ...(values.level !== undefined && { level: values.level.trim() }),
        ...(values.stateCode !== undefined && { stateCode: values.stateCode.trim() }),
        ...(values.callUpNumber !== undefined && { callUpNumber: values.callUpNumber.trim() }),
      },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      }
    );
  };

  const status = watch("status");
  const internshipType = watch("internshipType");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex flex-col sm:max-w-lg w-full p-0">
        <SheetHeader className="px-6 pt-6 pb-2 border-b">
          <SheetTitle>Edit Intern Details</SheetTitle>
          <SheetDescription>
            Update status, academic details, and internship duration for{" "}
            <span className="font-semibold text-foreground">
              {intern?.firstName} {intern?.lastName}
            </span>.
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1 px-6 py-4">
          <form id="edit-intern-sheet-form" onSubmit={handleSubmit(onSubmit)} className="space-y-6 pb-4">
            {/* Program Status */}
            <div className="space-y-4">
              <h4 className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                Program & Status
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select
                    value={status}
                    onValueChange={(val) =>
                      setValue("status", val as FormValues["status"], { shouldDirty: true })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SCREENED">Screened</SelectItem>
                      <SelectItem value="ONBOARDING">Onboarding</SelectItem>
                      <SelectItem value="ACTIVE">Active</SelectItem>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Type</Label>
                  <Select
                    value={internshipType}
                    onValueChange={(val) =>
                      setValue("internshipType", val as FormValues["internshipType"], {
                        shouldDirty: true,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="INTERNSHIP"><TypeLabel type="INTERNSHIP" /> (SIWES / IT)</SelectItem>
                      <SelectItem value="NYSC_IT"><TypeLabel type="NYSC_IT" /> (NYSC)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-start-date">Start Date</Label>
                  <Input id="sheet-start-date" type="date" {...register("startDate")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-end-date">End Date</Label>
                  <Input id="sheet-end-date" type="date" {...register("endDate")} />
                </div>
              </div>
            </div>

            {/* Academic Info */}
            <div className="space-y-4 border-t pt-4">
              <h4 className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                Academic & Placement Information
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-institution">Institution</Label>
                  <Input
                    id="sheet-institution"
                    placeholder="e.g. University of Lagos"
                    {...register("institution")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-inst-location">University Location</Label>
                  <Input
                    id="sheet-inst-location"
                    placeholder="e.g. OJO, LAGOS STATE"
                    {...register("institutionLocation")}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-course">Course of Study/Discipline</Label>
                  <Input
                    id="sheet-course"
                    placeholder="e.g. Mass Communication"
                    {...register("course")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-level">Qualification/Level of Study</Label>
                  <Input id="sheet-level" placeholder="e.g. 400L" {...register("level")} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-state-code">NYSC State Code</Label>
                  <Input id="sheet-state-code" placeholder="e.g. LA/25A/14362" {...register("stateCode")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-callup">NYSC Call-Up No.</Label>
                  <Input id="sheet-callup" placeholder="e.g. NYSC/CUO/2025/..." {...register("callUpNumber")} />
                </div>
              </div>
            </div>

            {/* Contact & Personal Info */}
            <div className="space-y-4 border-t pt-4">
              <h4 className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                Personal & Contact Details
              </h4>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-lastname">Surname / Last Name</Label>
                  <Input id="sheet-lastname" placeholder="UDUKA" {...register("lastName")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-firstname">First Name</Label>
                  <Input id="sheet-firstname" placeholder="GRACE" {...register("firstName")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-middlename">Middle Name</Label>
                  <Input id="sheet-middlename" placeholder="EZINNE" {...register("middleName")} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-gender">Sex / Gender</Label>
                  <Select
                    value={watch("gender") ?? ""}
                    onValueChange={(val) =>
                      setValue("gender", val as "MALE" | "FEMALE", { shouldDirty: true })
                    }
                  >
                    <SelectTrigger id="sheet-gender">
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FEMALE">Female</SelectItem>
                      <SelectItem value="MALE">Male</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sheet-phone">Phone Number</Label>
                  <Input id="sheet-phone" placeholder="08012345678" {...register("phone")} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sheet-address">Residential Address</Label>
                <Textarea
                  id="sheet-address"
                  rows={2}
                  placeholder="Full residential address"
                  {...register("address")}
                />
              </div>
            </div>
          </form>
        </ScrollArea>

        <SheetFooter className="px-6 py-4 border-t gap-2 bg-muted/20">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={updateIntern.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="edit-intern-sheet-form"
            disabled={!isDirty || updateIntern.isPending}
          >
            {updateIntern.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
