"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink, Send, Radio } from "lucide-react";
import { useNotifications, useMarkRead, useMarkAllRead, useBroadcastNotification } from "@/features/notifications/hooks";
import { useAuth } from "@/lib/auth/context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { NotificationObject, NotificationType } from "@/types";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ENTITY_HREF: Partial<Record<NotificationType, (id: string) => string>> = {
  TASK_ASSIGNED:                (id) => `/tasks/${id}`,
  TASK_FEEDBACK:                (id) => `/tasks/${id}`,
  SUBMISSION_APPROVED:          (id) => `/tasks/${id}`,
  SUBMISSION_CHANGES_REQUESTED: (id) => `/tasks/${id}`,
  EVALUATION_SUBMITTED:         (id) => `/evaluations/${id}`,
  DOCUMENT_STATUS_CHANGED:      () => `/documents/generate`,
  REPORT_REVIEWED:              (id) => `/reports/${id}`,
  NEW_INTERN_PENDING:           () => `/verification`,
  FACE_PHOTO_SUBMITTED:         () => `/verification?tab=face`,
  ATTENDANCE_FLAGGED:           (id) => `/attendance/${id}`,
  DOCUMENT_UPLOADED:            () => `/documents/generate`,
  REPORT_SUBMITTED:             (id) => `/reports/${id}`,
  BROADCAST:                    () => `/notifications`,
  TIME_OFF_REQUESTED:           () => `/time-off`,
  TIME_OFF_DECIDED:             () => `/time-off?tab=requests`,
  ABSENCE_ALERT:                () => `/time-off?tab=absences`,
  QUERY_ANSWERED:               () => `/time-off?tab=queries`,
};

function getEntityHref(n: NotificationObject): string | null {
  const fn = ENTITY_HREF[n.type];
  // Links that don't need the entity (fn takes no id) work without one
  if (!fn || (!n.relatedEntity?.id && fn.length > 0)) return null;
  return fn(n.relatedEntity?.id ?? "");
}

function fmtRelative(iso: string): string {
  const diff  = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days  = Math.floor(diff / 86_400_000);
  if (mins  < 1)  return "Just now";
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days  < 7)  return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

const TYPE_LABELS: Partial<Record<NotificationType, string>> = {
  ACCOUNT_APPROVED:             "Account approved",
  ACCOUNT_REJECTED:             "Account rejected",
  SUPERVISOR_ASSIGNED:          "Supervisor assigned",
  TASK_ASSIGNED:                "Task assigned",
  TASK_FEEDBACK:                "Task feedback",
  SUBMISSION_APPROVED:          "Submission approved",
  SUBMISSION_CHANGES_REQUESTED: "Changes requested",
  EVALUATION_SUBMITTED:         "Evaluation submitted",
  DOCUMENT_STATUS_CHANGED:      "Document update",
  REPORT_REVIEWED:              "Report reviewed",
  NEW_INTERN_PENDING:           "New applicant",
  FACE_PHOTO_SUBMITTED:         "Face photo to approve",
  ATTENDANCE_FLAGGED:           "Attendance flagged",
  DOCUMENT_UPLOADED:            "Document uploaded",
  REPORT_SUBMITTED:             "Report submitted",
  BROADCAST:                    "Broadcast",
};

// ─── Single notification row ──────────────────────────────────────────────────

function NotificationRow({
  notification,
  onRead,
}: {
  notification: NotificationObject;
  onRead: (id: string) => void;
}) {
  const href = getEntityHref(notification);

  const inner = (
    <div
      className={`group flex items-start gap-4 rounded-xl border px-4 py-4 transition-all hover:shadow-sm cursor-pointer ${
        !notification.read
          ? "border-primary/20 bg-primary/5 hover:bg-primary/10"
          : "bg-card hover:bg-accent/50"
      }`}
      onClick={() => { if (!notification.read) onRead(notification._id); }}
    >
      {/* Unread indicator */}
      <div className="mt-2 flex h-2 w-2 shrink-0">
        {!notification.read
          ? <span className="h-2 w-2 rounded-full bg-primary" />
          : <span className="h-2 w-2 rounded-full bg-transparent" />}
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className={`text-sm leading-snug ${!notification.read ? "font-semibold" : "font-medium"}`}>
            {notification.title}
          </p>
          <Badge variant="outline" className="text-[10px] px-1.5">
            {TYPE_LABELS[notification.type] ?? notification.type}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground line-clamp-2">{notification.body}</p>
        <p className="text-[11px] text-muted-foreground/60">{fmtRelative(notification.createdAt)}</p>
      </div>

      {href && (
        <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground/40 transition-colors group-hover:text-primary" />
      )}
    </div>
  );

  return href ? (
    <Link href={href} className="block">{inner}</Link>
  ) : (
    <div>{inner}</div>
  );
}

// ─── Broadcast Dialog (HR only) ───────────────────────────────────────────────

function BroadcastDialog() {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<"INTERNS" | "SUPERVISORS" | "BOTH">("BOTH");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const broadcastMut = useBroadcastNotification(() => {
    setTitle("");
    setBody("");
    setOpen(false);
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    broadcastMut.mutate({ target, title: title.trim(), body: body.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2 cursor-pointer">
          <Radio className="h-4 w-4" />
          Broadcast Announcement
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Radio className="h-4 w-4 text-primary" />
            Send Broadcast Notification
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Instantly dispatch an official notification and push alert to selected audiences.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSend} className="space-y-4 pt-2">
          {/* Target Audience */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Target Audience</Label>
            <Select value={target} onValueChange={(v) => setTarget(v as typeof target)}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BOTH">All Users (Interns &amp; Supervisors)</SelectItem>
                <SelectItem value="INTERNS">Interns Only</SelectItem>
                <SelectItem value="SUPERVISORS">Supervisors Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="broadcast-title" className="text-xs font-semibold">Notification Title</Label>
            <Input
              id="broadcast-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Monthly Review Meeting Schedule"
              className="h-9 text-sm"
              maxLength={120}
              required
            />
          </div>

          {/* Message Body */}
          <div className="space-y-1.5">
            <Label htmlFor="broadcast-body" className="text-xs font-semibold">Message Body</Label>
            <Textarea
              id="broadcast-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Type your message details here..."
              rows={4}
              className="text-sm"
              maxLength={1000}
              required
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={broadcastMut.isPending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={broadcastMut.isPending || !title.trim() || !body.trim()}
              className="gap-1.5"
            >
              <Send className="h-4 w-4" />
              {broadcastMut.isPending ? "Sending…" : "Send Broadcast"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

type ReadFilter = "ALL" | "UNREAD" | "READ";

export default function NotificationsPage() {
  const { user } = useAuth();
  const isHR = user?.role === "HR";
  const [filter, setFilter] = useState<ReadFilter>("ALL");
  const [page,   setPage]   = useState(1);

  const queryParams = {
    page,
    limit: 20,
    ...(filter === "UNREAD" ? { read: false } : {}),
    ...(filter === "READ"   ? { read: true }  : {}),
  };

  const { data, isLoading } = useNotifications(queryParams);
  const markReadMut         = useMarkRead();
  const markAllMut          = useMarkAllRead();

  const notifications = data?.data ?? [];
  const total         = data?.total ?? 0;
  const totalPages    = data?.totalPages ?? 1;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">Notifications</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {!isLoading && `${total} notification${total !== 1 ? "s" : ""}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isHR && <BroadcastDialog />}
          <Button
            variant="outline"
            size="sm"
            disabled={markAllMut.isPending}
            onClick={() => markAllMut.mutate()}
          >
            <CheckCheck className="mr-2 h-4 w-4" />
            Mark all read
          </Button>
        </div>
      </div>

      {/* Filter */}
      <div className="flex gap-3">
        <Select value={filter} onValueChange={(v) => { setFilter(v as ReadFilter); setPage(1); }}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All</SelectItem>
            <SelectItem value="UNREAD">Unread</SelectItem>
            <SelectItem value="READ">Read</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* List */}
      {isLoading ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Loading…</p>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16 text-center">
          <Bell className="mb-3 h-8 w-8 text-muted-foreground/40" />
          <p className="text-sm font-medium">
            {filter === "UNREAD" ? "No unread notifications" : "No notifications yet"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <NotificationRow
              key={n._id}
              notification={n}
              onRead={(id) => markReadMut.mutate(id)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
