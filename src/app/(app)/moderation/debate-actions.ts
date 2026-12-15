"use server";

import { redirect } from "next/navigation";
import { type ActionResult, runAction } from "@/lib/actions";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

// Site admins only. The database checks that, and that they may moderate this debate.
export async function restartDebateAction(debateId: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("restart_debate", { debate_id: debateId }));
}

export async function rollbackDebateAction(pointId: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("rollback_debate", { point_id: pointId }));
}

export async function stopDebateAction(debateId: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("stop_debate", { debate_id: debateId }));
}

export async function takeDownAction(
  kind: "point" | "comment" | "debate",
  id: string,
): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("take_down_in_debate", { kind, id }));
}

/** From the debate's own page, which is gone once this is done. */
export async function takeDownDebateAction(id: string): Promise<ActionResult> {
  const sb = await createClient();
  const { error } = await sb.rpc("take_down_in_debate", { kind: "debate", id });
  if (error) return { error: friendlyError(error) };
  redirect("/debates");
}

export async function resolveDebateReportAction(
  reportId: string,
  status: "resolved" | "dismissed",
): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("resolve_debate_report", { report_id: reportId, status }));
}

export async function penaliseAction(reportId: string, kind: "probation" | "ban"): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("penalise_from_report", { report_id: reportId, kind }));
}

/** Deletes what was reported, then closes the report: there's nothing left to look at. */
export async function deleteReportedAction(reportId: string): Promise<ActionResult> {
  return runAction(async (sb) => {
    const gone = await sb.rpc("delete_reported", { report_id: reportId });
    if (gone.error) return gone;
    return sb.rpc("resolve_debate_report", { report_id: reportId, status: "resolved" });
  });
}

export async function liftPenaltyAction(userId: string): Promise<ActionResult> {
  return runAction((sb) => sb.rpc("lift_debate_penalty", { uid: userId }));
}
