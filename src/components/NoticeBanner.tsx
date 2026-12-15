"use client";

import { Info, TriangleAlert } from "lucide-react";
import { useTransition } from "react";
import { acknowledgeNoticeAction } from "@/app/(app)/actions";
import { Button } from "@/components/ui";

type Notice = { id: string; message: string; kind: string };

/** Moderator warnings in red; information (review requests and outcomes) in soft yellow. */
export function NoticeBanner({ notices }: { notices: Notice[] }) {
  const [pending, start] = useTransition();
  if (!notices.length) return null;
  return (
    <div className="space-y-2">
      {notices.map((n) => {
        const info = n.kind === "info";
        const Icon = info ? Info : TriangleAlert;
        return (
          <div
            key={n.id}
            role={info ? "status" : "alert"}
            className={`flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between ${info ? "bg-wash border-sun-300 border" : "bg-danger/10"}`}
          >
            <p className="text-ink flex gap-2 text-sm">
              <Icon
                size={18}
                className={`mt-0.5 shrink-0 ${info ? "text-ink" : "text-danger"}`}
                aria-hidden
              />
              {n.message}
            </p>
            <Button
              variant="secondary"
              className="shrink-0"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await acknowledgeNoticeAction(n.id);
                })
              }
            >
              {info ? "Got it" : "I understand"}
            </Button>
          </div>
        );
      })}
    </div>
  );
}
