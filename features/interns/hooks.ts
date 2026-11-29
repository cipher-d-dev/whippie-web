import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { listInterns, getIntern, createIntern, updateIntern, reviewOnboarding, getInternHistory } from "./api";
import { ApiError, applyApiErrors, errorText } from "@/lib/api/client";
import type {
  InternsListParams,
  CreateInternInput,
  UpdateInternInput,
} from "@/types";

type SetError = (field: string, error: { type: string; message: string }) => void;

// ─── Query keys ───────────────────────────────────────────────────────────────

export const internKeys = {
  all:    () => ["interns"] as const,
  list:   (params: InternsListParams) => ["interns", "list", params] as const,
  detail: (id: string)                => ["interns", "detail", id] as const,
};

// ─── List ─────────────────────────────────────────────────────────────────────

export function useInterns(params: InternsListParams = {}) {
  return useQuery({
    queryKey: internKeys.list(params),
    queryFn:  () => listInterns(params),
  });
}

// ─── Single ───────────────────────────────────────────────────────────────────

export function useIntern(id: string) {
  return useQuery({
    queryKey: internKeys.detail(id),
    queryFn:  () => getIntern(id),
    enabled:  Boolean(id),
  });
}

// ─── Create ───────────────────────────────────────────────────────────────────

export function useCreateIntern(onSuccess?: () => void, setError?: SetError) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInternInput) => createIntern(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: internKeys.all() });
      toast.success("Intern created successfully.");
      onSuccess?.();
    },
    onError: (err: Error) => {
      if (err instanceof ApiError && setError) {
        applyApiErrors(err, setError);
      }
      toast.error(errorText(err, "Failed to create intern."));
    },
  });
}

// ─── Update ───────────────────────────────────────────────────────────────────

export function useUpdateIntern(id: string, onSuccess?: () => void, setError?: SetError) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateInternInput) => updateIntern(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: internKeys.all() });
      qc.invalidateQueries({ queryKey: internKeys.detail(id) });
      toast.success("Intern updated successfully.");
      onSuccess?.();
    },
    onError: (err: Error) => {
      if (err instanceof ApiError && setError) {
        applyApiErrors(err, setError);
      }
      toast.error(errorText(err, "Failed to update intern."));
    },
  });
}

export function useOnboardingQueue() {
  return useQuery({
    queryKey: [...internKeys.all(), "onboarding-queue"],
    queryFn: () => listInterns({ onboarding: "SUBMITTED", limit: 200 }),
    refetchInterval: 60_000,
  });
}

export function useReviewOnboarding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & ({ action: "APPROVE" } | { action: "REQUEST_CHANGES"; note: string })) => reviewOnboarding(id, body),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: internKeys.all() });
      toast.success(v.action === "APPROVE" ? "Approved. They've been told." : "Sent back with your note.");
    },
    onError: (err: Error) => toast.error(errorText(err, "Couldn't save the review.")),
  });
}

export function useInternHistory(id: string, enabled = true) {
  return useQuery({
    queryKey: [...internKeys.detail(id), "history"],
    queryFn: async () => (await getInternHistory(id)).data?.history ?? [],
    enabled: Boolean(id) && enabled,
  });
}
