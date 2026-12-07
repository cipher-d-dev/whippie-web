import { apiGet, apiPatch, apiPost } from "@/lib/api/client";
import type { ApiResponse } from "@/types";

export type TimeOffType = "SICK" | "MATERNITY" | "EXAM" | "MARRIAGE" | "COMPASSIONATE" | "BEREAVEMENT" | "OTHER";
export type TimeOffStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export const TIME_OFF_LABEL: Record<TimeOffType, string> = {
  SICK: "Sick / medical",
  MATERNITY: "Maternity",
  EXAM: "Exam",
  MARRIAGE: "Marriage",
  COMPASSIONATE: "Compassionate",
  BEREAVEMENT: "Bereavement",
  OTHER: "Other",
};

interface InternRef { _id: string; firstName: string; lastName: string; internshipType?: string; department?: { name?: string } | null }

export interface TimeOff {
  _id: string;
  intern: InternRef;
  type: TimeOffType;
  startDate: string;
  endDate: string;
  reason: string;
  attachment?: { name: string; mime: string; size: number };
  status: TimeOffStatus;
  decidedAt?: string;
  decisionNote?: string;
  createdAt: string;
}

export interface AbsenceRow {
  internId: string;
  firstName: string;
  lastName: string;
  internshipType: "INTERNSHIP" | "NYSC_IT";
  department: string | null;
  days: string[];
  queriedDays: string[];
  onAllowance: boolean;
  dailyRate: number;
  recommendedCut: number;
}

export type QueryStatus = "OPEN" | "ANSWERED" | "CLOSED";
export type QueryOutcome = "EXPLANATION_ACCEPTED" | "WARNING" | "ALLOWANCE_CUT" | "WITHDRAWN";
export const OUTCOME_LABEL: Record<QueryOutcome, string> = {
  EXPLANATION_ACCEPTED: "Explanation accepted",
  WARNING: "Warning given",
  ALLOWANCE_CUT: "Allowance cut",
  WITHDRAWN: "Withdrawn",
};

export interface InternQuery {
  _id: string;
  intern: InternRef;
  subject: string;
  body: string;
  dates: string[];
  dueAt: string;
  status: QueryStatus;
  response?: string;
  respondedAt?: string;
  outcome?: QueryOutcome;
  outcomeNote?: string;
  cutAmount?: number;
  closedAt?: string;
  createdAt: string;
}

interface Page<T> { data: T[]; total: number; page: number; limit: number; totalPages: number }

export const timeOffPath = (id: string) => `/api/v1/time-off/${id}/attachment`;

export const listTimeOff = (status?: TimeOffStatus) =>
  apiGet<ApiResponse<Page<TimeOff>>>(`/api/v1/time-off?limit=100${status ? `&status=${status}` : ""}`);
export const recordTimeOff = (body: { internId: string; type: TimeOffType; startDate: string; endDate: string; reason: string }) =>
  apiPost<ApiResponse<{ timeOff: TimeOff }>>("/api/v1/time-off", body);
export const decideTimeOff = (id: string, body: { action: "APPROVE" | "REJECT"; note?: string }) =>
  apiPatch<ApiResponse<{ timeOff: TimeOff; supervisorsTold: number }>>(`/api/v1/time-off/${id}/decide`, body);
export const cancelTimeOff = (id: string) => apiPost<ApiResponse<{ timeOff: TimeOff }>>(`/api/v1/time-off/${id}/cancel`);

export const getAbsences = (from: string, to: string) =>
  apiGet<ApiResponse<{ period: { from: string; to: string }; rows: AbsenceRow[] }>>(`/api/v1/time-off/absences?from=${from}&to=${to}`);

export const listQueries = (status?: QueryStatus) =>
  apiGet<ApiResponse<Page<InternQuery>>>(`/api/v1/queries?limit=100${status ? `&status=${status}` : ""}`);
export const sendQuery = (body: { internId: string; subject: string; body: string; dates?: string[]; dueAt: string }) =>
  apiPost<ApiResponse<{ query: InternQuery }>>("/api/v1/queries", body);
export const closeQuery = (id: string, body: { outcome: QueryOutcome; note?: string; cutAmount?: number }) =>
  apiPost<ApiResponse<{ query: InternQuery }>>(`/api/v1/queries/${id}/close`, body);
