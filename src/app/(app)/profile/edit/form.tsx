"use client";

import Link from "next/link";
import { type FormEvent, startTransition, useActionState, useState } from "react";
import { Button, Field, FormError, Input, Select, Textarea } from "@/components/ui";
import { DENOMINATIONS } from "@/lib/denominations";
import { editProfileAction } from "../actions";

const NOT_LISTED = "__not_listed__";
const BIO_MAX = 150;

type Initial = { displayName: string; bio: string; username: string; denomination: string; detail: string };

export function EditProfileForm({
  initial,
  denominations,
  usernameLockedUntil,
  readOnly,
}: {
  initial: Initial;
  denominations: string[];
  usernameLockedUntil: string | null;
  readOnly: boolean;
}) {
  const [state, action, pending] = useActionState(editProfileAction, undefined);
  const [bio, setBio] = useState(initial.bio);
  const [denomination, setDenomination] = useState(initial.denomination);
  const listed = (name: string) => denominations.some((d) => d.toLowerCase() === name.toLowerCase());
  const [choice, setChoice] = useState(
    initial.detail ? (listed(initial.detail) ? initial.detail : NOT_LISTED) : "",
  );
  const [typed, setTyped] = useState(initial.detail && !listed(initial.detail) ? initial.detail : "");
  const other = denomination === "other_protestant";
  const detail = other ? (choice === NOT_LISTED ? typed : choice) : "";

  // Submitted from onSubmit so the fields keep what was typed: React 19 resets a form after `action`.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  }

  return (
    <form onSubmit={submit} className="grid max-w-xl gap-6">
      <Field label="Your name" hint="Shown on your posts.">
        <Input
          name="displayName"
          defaultValue={initial.displayName}
          maxLength={40}
          required
          disabled={readOnly}
        />
      </Field>

      <Field label="Bio" hint={`${bio.length} / ${BIO_MAX}`}>
        <Textarea
          name="bio"
          value={bio}
          onChange={(e) => setBio(e.target.value.slice(0, BIO_MAX))}
          maxLength={BIO_MAX}
          placeholder="A line about you, your church or what you're reading."
          className="min-h-20"
          disabled={readOnly}
        />
      </Field>

      <Field
        label="Username"
        hint={
          usernameLockedUntil
            ? `You changed it recently. You can change it again on ${usernameLockedUntil}.`
            : "You can change your username once every 30 days."
        }
      >
        <div className="flex items-center gap-2">
          <span aria-hidden className="text-muted font-mono">
            @
          </span>
          <Input
            name="username"
            defaultValue={initial.username}
            pattern="[A-Za-z0-9_]{3,24}"
            autoCapitalize="none"
            autoComplete="off"
            readOnly={Boolean(usernameLockedUntil)}
            disabled={readOnly}
            className="font-mono read-only:opacity-60"
            required
          />
        </div>
      </Field>

      <Field label="Denomination (optional)">
        <Select
          name="denomination"
          value={denomination}
          onChange={(e) => setDenomination(e.target.value)}
          disabled={readOnly}
        >
          <option value="">Prefer not to say</option>
          {DENOMINATIONS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </Select>
      </Field>

      {other && (
        <div className="border-sun-300 bg-wash grid gap-4 rounded-2xl border p-4">
          <Field label="Which one?">
            <Select value={choice} onChange={(e) => setChoice(e.target.value)} disabled={readOnly}>
              <option value="">Just &ldquo;Other Protestant&rdquo;</option>
              {denominations.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
              <option value={NOT_LISTED}>It&apos;s not listed</option>
            </Select>
          </Field>
          {choice === NOT_LISTED && (
            <Field
              label="Your denomination's name"
              hint="New names are checked by a moderator before they show on your profile."
            >
              <Input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                maxLength={80}
                placeholder="Free Presbyterian Church of Scotland"
                disabled={readOnly}
              />
            </Field>
          )}
        </div>
      )}
      <input type="hidden" name="denominationDetail" value={detail} />

      <FormError message={state?.error} />
      {state?.ok && (
        <p role="status" className="text-sm">
          Saved.
          {state.pendingDenomination &&
            ` "${state.pendingDenomination}" has been sent to a moderator. It will show on your profile once it's approved.`}{" "}
          <Link href="/profile" className="text-accent underline underline-offset-4">
            Back to your profile
          </Link>
        </p>
      )}
      <div>
        <Button disabled={pending || readOnly} title={readOnly ? "The demo is read-only" : undefined}>
          {pending ? "Saving…" : "Save profile"}
        </Button>
      </div>
    </form>
  );
}
