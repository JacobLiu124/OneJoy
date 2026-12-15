"use client";

import { startTransition, useActionState, useMemo, useState, useSyncExternalStore } from "react";
import { Button, Field, FormError, Input, Select } from "@/components/ui";
import { deleteAccountAction, setDebateEmailsAction, updateReadingSettingsAction } from "./actions";

const noopSubscribe = () => () => {};
let zoneCache: string[] | undefined;
const clientZones = () => (zoneCache ??= Intl.supportedValuesOf("timeZone"));
const NO_ZONES: string[] = [];
const serverZones = () => NO_ZONES;

type ReadingInit = { timezone: string; weeklyGoal: number };

/** Timezone and weekly goal. Name, bio, username and denomination are in Edit Profile. */
export function ReadingSettingsForm({ initial, readOnly }: { initial: ReadingInit; readOnly: boolean }) {
  const [state, action, pending] = useActionState(updateReadingSettingsAction, undefined);
  // The browser's zone list can differ from the server's, so read it on the client only.
  const all = useSyncExternalStore(noopSubscribe, clientZones, serverZones);
  const zones = useMemo(
    () => (all.includes(initial.timezone) ? all : [initial.timezone, ...all]),
    [all, initial.timezone],
  );
  return (
    <form
      // Submitted from onSubmit rather than `action`: React 19 calls the browser's form.reset() after a
      // form action, which puts every select back to the value it was first served with, so a
      // just-saved weekly goal would jump back to the old one. These fields should keep their values.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-4"
    >
      <Field label="Timezone" hint="Decides when your day (and week) starts.">
        <Select name="timezone" defaultValue={initial.timezone} disabled={readOnly}>
          {zones.map((z) => (
            <option key={z} value={z}>
              {z.replaceAll("_", " ")}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Weekly goal" hint="How many days a week you aim to read. Changes apply from this week.">
        <Select name="weeklyGoal" defaultValue={String(initial.weeklyGoal)} disabled={readOnly}>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? "day" : "days"} a week
            </option>
          ))}
        </Select>
      </Field>
      <FormError message={state?.error} />
      {state?.ok && <p className="text-ok text-sm">Saved</p>}
      <Button disabled={pending || readOnly}>{pending ? "Saving…" : "Save"}</Button>
    </form>
  );
}

/** Saves as soon as it's clicked. */
export function DebateEmailsSetting({ initial, readOnly }: { initial: boolean; readOnly: boolean }) {
  const [on, setOn] = useState(initial);
  const [state, save, pending] = useActionState(async (_: unknown, wanted: boolean) => {
    const result = await setDebateEmailsAction(wanted).catch(() => ({
      error: "That didn't save. Check your connection and try again.",
      ok: false,
    }));
    if (result?.error) setOn(!wanted);
    return result;
  }, undefined);
  return (
    <div className="space-y-2">
      <label className="flex min-h-11 items-start gap-3">
        <input
          type="checkbox"
          checked={on}
          disabled={pending || readOnly}
          aria-describedby="debate-emails-hint"
          onChange={(e) => {
            const wanted = e.target.checked;
            setOn(wanted);
            startTransition(() => save(wanted));
          }}
          className="accent-sun-500 mt-1 size-4 shrink-0"
        />
        <span>Email me when my team is running out of time in a debate</span>
      </label>
      <p id="debate-emails-hint" className="text-muted pl-7 text-sm">
        One email each turn, when 3 hours are left and your team hasn&apos;t sent its point.
      </p>
      <FormError message={state?.error} />
      {state?.ok && !pending && (
        <p role="status" className="text-ok text-sm">
          Saved
        </p>
      )}
    </div>
  );
}

export function DeleteAccountForm({ username, readOnly }: { username: string; readOnly: boolean }) {
  const [state, action, pending] = useActionState(deleteAccountAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <Field label={`Type ${username} to confirm`}>
        <Input name="confirm" autoComplete="off" autoCapitalize="none" disabled={readOnly} />
      </Field>
      <FormError message={state?.error} />
      <Button variant="danger" disabled={pending || readOnly}>
        {pending ? "Deleting…" : "Delete my account"}
      </Button>
    </form>
  );
}
