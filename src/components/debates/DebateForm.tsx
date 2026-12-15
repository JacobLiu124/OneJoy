"use client";

import Link from "next/link";
import {
  type FormEvent,
  type ReactNode,
  useActionState,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import { createDebateAction, similarDebatesAction, type SimilarDebate } from "@/app/(app)/debates/actions";
import { SideTag } from "@/components/debates/SideTag";
import { Button, cx, FormError, Input, Textarea } from "@/components/ui";
import { LIMITS, SIDES, zonedToUtc } from "@/lib/debates";
import { formatWhen } from "@/lib/format";
import { countWords } from "@/lib/words";

const PHASE: Record<string, string> = {
  upcoming: "Open",
  running: "Running",
  closing: "Running",
  closed: "Closed",
};

function Labelled({
  label,
  hint,
  children,
}: {
  label: string;
  hint: ReactNode;
  children: (id: string, hintId: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-2 block font-semibold">
        {label}
      </label>
      {children(id, `${id}-hint`)}
      <p id={`${id}-hint`} className="text-muted mt-1.5 text-sm">
        {hint}
      </p>
    </div>
  );
}

/** A row of choices: radio buttons drawn as buttons. */
function Choices({
  legend,
  name,
  value,
  onChange,
  options,
}: {
  legend: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: ReactNode }[];
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={cx(
              "border-line hover:border-sun-300 relative grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-xl border px-4 py-2 text-[0.90625rem]",
              "has-focus-visible:outline-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2",
              name === "side"
                ? "has-checked:border-ink has-checked:ring-ink has-checked:ring-1"
                : "has-checked:border-sun-600 has-checked:bg-soft has-checked:font-semibold",
            )}
          >
            <input
              type="radio"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Debates close to what's being typed. They never stop anyone starting their own. */
function useSimilar(statement: string): SimilarDebate[] {
  const [found, setFound] = useState<SimilarDebate[]>([]);
  const text = statement.trim();
  const enough = text.length >= 8;
  useEffect(() => {
    if (!enough) return;
    let current = true;
    const timer = setTimeout(async () => {
      const debates = await similarDebatesAction(text).catch(() => []);
      if (current) setFound(debates);
    }, 500);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text, enough]);
  return enough ? found : [];
}

export function DebateForm({
  earliest,
  latest,
  suggested,
}: {
  /** All three are times in the viewer's own timezone, as a date and time field holds them. */
  earliest: string;
  latest: string;
  suggested: string;
}) {
  const [state, action, pending] = useActionState(createDebateAction, undefined);
  const [, startSubmit] = useTransition();
  const [statement, setStatement] = useState("");
  const [background, setBackground] = useState("");
  const [side, setSide] = useState("affirmative");
  const [teamSize, setTeamSize] = useState("2");
  const [turnHours, setTurnHours] = useState("12");
  const [startsAt, setStartsAt] = useState(suggested);
  const [access, setAccess] = useState("public");
  const [readers, setReaders] = useState("everyone");
  const similar = useSimilar(statement);
  const invited = access === "invited";

  // Submitted by hand, so a refused form keeps what was typed (React resets a form after its action).
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startSubmit(() => action(data));
  }

  // The field holds the viewer's own wall clock, so its sums are done as if it were UTC.
  const start = zonedToUtc(startsAt, "UTC");
  const words = countWords(background);
  const end = start && new Date(Date.parse(start) + 7 * Number(turnHours) * 3_600_000).toISOString();
  const summary: [string, string][] = [
    ["Starts", start ? formatWhen(start, "UTC") : "Pick a time"],
    ["Rounds", "3 points a side"],
    ["Closing statements", "Both at once"],
    ["Ends by", end ? formatWhen(end, "UTC") : "Pick a time"],
  ];

  return (
    <form
      onSubmit={submit}
      className="mt-7 grid gap-x-14 gap-y-7 @min-[53.75rem]:grid-cols-[minmax(0,1fr)_18.75rem] @min-[53.75rem]:*:col-start-1"
    >
      <div className="min-w-0">
        <Labelled
          label="What's the statement?"
          hint={
            <>
              Something people can be for or against.{" "}
              <span className="tabular-nums">
                {statement.length} of {LIMITS.statement}
              </span>{" "}
              characters.
            </>
          }
        >
          {(id, hintId) => (
            <Textarea
              id={id}
              name="statement"
              required
              maxLength={LIMITS.statement}
              value={statement}
              onChange={(e) => setStatement(e.target.value.replace(/\n/g, " "))}
              aria-describedby={hintId}
              className="min-h-19"
            />
          )}
        </Labelled>
        {similar.length > 0 && (
          <section
            aria-label="Debates like this one"
            className="bg-surface-2 mt-2.5 rounded-xl px-4 py-3.5 text-[0.90625rem]"
          >
            <h2 className="font-bold">Debates like this one</h2>
            <ul className="divide-line divide-y">
              {similar.map((d) => (
                <li key={d.id} className="flex justify-between gap-3 py-2">
                  <Link
                    href={`/debates/${d.id}`}
                    target="_blank"
                    className="decoration-sun-500 min-w-0 font-semibold wrap-anywhere underline decoration-[0.1875rem] underline-offset-[0.1875rem]"
                  >
                    {d.statement}
                  </Link>
                  <span className="text-muted">{PHASE[d.phase]}</span>
                </li>
              ))}
            </ul>
            <p className="text-muted mt-1.5">You can still start yours.</p>
          </section>
        )}
      </div>

      <Labelled
        label="Background (optional)"
        hint={
          <span className={cx("tabular-nums", words > LIMITS.background && "text-danger font-semibold")}>
            {words} of {LIMITS.background} words
          </span>
        }
      >
        {(id, hintId) => (
          <Textarea
            id={id}
            name="background"
            value={background}
            onChange={(e) => setBackground(e.target.value)}
            aria-describedby={hintId}
          />
        )}
      </Labelled>

      <Choices
        legend="Your side"
        name="side"
        value={side}
        onChange={setSide}
        options={SIDES.map((s) => ({ value: s, label: <SideTag side={s} /> }))}
      />
      <div className="grid gap-7 @min-[35rem]:grid-cols-2 @min-[35rem]:gap-5">
        <Choices
          legend="People per side"
          name="teamSize"
          value={teamSize}
          onChange={setTeamSize}
          options={["1", "2", "3", "4"].map((n) => ({ value: n, label: n }))}
        />
        <Choices
          legend="Time for each turn"
          name="turnHours"
          value={turnHours}
          onChange={setTurnHours}
          options={[
            { value: "12", label: "12 hours" },
            { value: "24", label: "24 hours" },
          ]}
        />
      </div>

      <Labelled
        label="When does it start?"
        hint="1 to 7 days from now. If nobody takes the other side by then, it closes."
      >
        {(id, hintId) => (
          <Input
            id={id}
            type="datetime-local"
            name="startsAt"
            required
            min={earliest}
            max={latest}
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            aria-describedby={hintId}
          />
        )}
      </Labelled>

      <div className="grid gap-7 @min-[35rem]:grid-cols-2 @min-[35rem]:gap-5">
        <Choices
          legend="Who can join"
          name="access"
          value={access}
          onChange={setAccess}
          options={[
            { value: "public", label: "Anyone" },
            { value: "invited", label: "Invited people" },
          ]}
        />
        {invited && (
          <Choices
            legend="Who can read"
            name="readers"
            value={readers}
            onChange={setReaders}
            options={[
              { value: "everyone", label: "Everyone" },
              { value: "invited", label: "Only people in it" },
            ]}
          />
        )}
      </div>

      <Labelled
        label="Call someone out to captain the other side (optional)"
        hint={
          invited
            ? "We'll ask them. They can say no, and you can invite others later."
            : "Everyone will see you've called them out. They can say no."
        }
      >
        {(id, hintId) => (
          <Input
            id={id}
            name="callOut"
            placeholder="@username"
            autoCapitalize="none"
            autoComplete="off"
            aria-describedby={hintId}
          />
        )}
      </Labelled>
      {teamSize !== "1" && (
        <Labelled
          label="Invite your own teammates (optional)"
          hint={
            teamSize === "2"
              ? "You have room for one."
              : `You have room for ${Number(teamSize) - 1}. Put a space between names.`
          }
        >
          {(id, hintId) => (
            <Input
              id={id}
              name="teammates"
              placeholder="@username"
              autoCapitalize="none"
              autoComplete="off"
              aria-describedby={hintId}
            />
          )}
        </Labelled>
      )}

      <aside
        aria-label="How it will run"
        className="bg-surface-2 self-start rounded-2xl p-5 text-[0.90625rem] @min-[53.75rem]:sticky @min-[53.75rem]:top-10 @min-[53.75rem]:col-start-2! @min-[53.75rem]:row-span-9 @min-[53.75rem]:row-start-1"
      >
        <h2 className="font-display mb-3 text-[1.375rem] leading-tight">How it will run</h2>
        <dl>
          {summary.map(([what, when]) => (
            <div key={what} className="flex justify-between gap-4 py-1.5">
              <dt>{what}</dt>
              <dd className="text-right tabular-nums">{when}</dd>
            </div>
          ))}
        </dl>
        <p className="text-muted mt-2.5">
          Answering early starts the next turn straight away, so most finish sooner. The statement can&apos;t
          be changed once it&apos;s posted.
        </p>
      </aside>

      <div className="grid justify-items-start gap-3">
        <FormError message={state?.error} />
        <Button disabled={pending}>{pending ? "Posting…" : "Post debate"}</Button>
      </div>
    </form>
  );
}
