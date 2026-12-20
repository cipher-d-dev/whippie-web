"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorText } from "@/lib/api/client";
import * as api from "./api";

export function useTimeOff(status?: api.TimeOffStatus) {
  return useQuery({ queryKey: ["time-off", status ?? "all"], queryFn: async () => (await api.listTimeOff(status)).data });
}

/** Sidebar badge: requests waiting for HR. Shares the cache with the Time off tab, so deciding one updates it. */
export function usePendingTimeOffCount(enabled: boolean) {
  return useQuery({
    queryKey: ["time-off", "PENDING"],
    queryFn: async () => (await api.listTimeOff("PENDING")).data,
    select: (page) => page?.total ?? 0,
    enabled,
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
  });
}

/** Sidebar badge: queries the intern has answered, waiting for HR's outcome. */
export function useAnsweredQueryCount(enabled: boolean) {
  return useQuery({
    queryKey: ["queries", "ANSWERED"],
    queryFn: async () => (await api.listQueries("ANSWERED")).data,
    select: (page) => page?.total ?? 0,
    enabled,
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
  });
}

export function useAbsences(from: string, to: string, enabled = true) {
  return useQuery({ queryKey: ["absences", from, to], queryFn: async () => (await api.getAbsences(from, to)).data, enabled });
}

export function useQueries(status?: api.QueryStatus, enabled = true) {
  return useQuery({ queryKey: ["queries", status ?? "all"], queryFn: async () => (await api.listQueries(status)).data, enabled });
}

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["time-off"] });
    qc.invalidateQueries({ queryKey: ["absences"] });
    qc.invalidateQueries({ queryKey: ["queries"] });
    qc.invalidateQueries({ queryKey: ["stipends"] });
  };
}

export function useDecideTimeOff() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; action: "APPROVE" | "REJECT"; note?: string }) => api.decideTimeOff(id, body),
    onSuccess: (res, v) => {
      refresh();
      const n = res.data?.supervisorsTold ?? 0;
      toast.success(
        v.action === "APPROVE"
          ? n ? `Approved. ${n === 1 ? "Their supervisor has" : `${n} supervisors have`} been sent a message.` : "Approved. They have no supervisor or department yet, so nobody else was told."
          : "Refused. The intern has been told why.",
      );
    },
    onError: (e) => toast.error(errorText(e)),
  });
}

export function useRecordTimeOff() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: api.recordTimeOff,
    onSuccess: () => { refresh(); toast.success("Time off recorded. Their supervisor has been told."); },
    onError: (e) => toast.error(errorText(e)),
  });
}

export function useCancelTimeOff() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: api.cancelTimeOff,
    onSuccess: () => { refresh(); toast.success("Time off cancelled."); },
    onError: (e) => toast.error(errorText(e)),
  });
}

export function useSendQuery() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: api.sendQuery,
    onSuccess: () => { refresh(); toast.success("Query sent. The intern has been notified."); },
    onError: (e) => toast.error(errorText(e)),
  });
}

export function useCloseQuery() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; outcome: api.QueryOutcome; note?: string; cutAmount?: number }) => api.closeQuery(id, body),
    onSuccess: () => { refresh(); toast.success("Query closed. The intern has been told the outcome."); },
    onError: (e) => toast.error(errorText(e)),
  });
}
