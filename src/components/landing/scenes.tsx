"use client";

import { CHAPTERS } from "@/lib/landing";

/** Each scene starts fresh every time its step becomes active. `reduced` shows its end state. */
export type SceneProps = { reduced: boolean };

const label = "font-mono text-[0.7rem] font-medium tracking-[0.14em] text-muted";

/** 6:40 AM: your own paper Bible, open at Psalm 23. */
export function PaperScene(_: SceneProps) {
  return (
    <>
      <div className="lp-paper">
        <div>
          <h3>PSALM 23</h3>
          <sup>1</sup> The LORD is my shepherd, I lack nothing. <sup>2</sup> He makes me lie down in green
          pastures, he leads me beside quiet waters, <sup>3</sup> he refreshes my soul.
        </div>
        <div>
          <h3>PSALM 23</h3>
          <sup>4</sup> Even though I walk through the darkest valley,{" "}
          <span className="lp-pen">I will fear no evil, for you are with me;</span> your rod and your staff,
          they comfort me.
        </div>
      </div>
      <div className="bg-ink text-bg absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 font-mono text-[0.62rem] font-medium tracking-[0.12em] whitespace-nowrap">
        YOUR BIBLE · NOT OURS
      </div>
    </>
  );
}

const WEEK = ["S", "M", "T", "W", "T", "F", "S"];

/** 6:58 AM: Today, and one tap on Log Read. */
export function TodayScene(_: SceneProps) {
  return (
    <>
      <p className={label}>MONDAY 7 DECEMBER</p>
      <p className="font-display mt-2 mb-6 text-[2rem] min-[861px]:text-[2.4rem]">Today</p>
      <div className="lp-log">Log Read</div>
      <div className="border-line mt-4 rounded-xl border p-4 text-[0.95rem] opacity-0">
        <span className="text-muted font-mono text-[0.62rem] font-semibold tracking-[0.12em]">
          WHAT YOU READ
        </span>
        <br />
        Psalm 23
      </div>
      <div className="mt-6 flex gap-1 min-[861px]:gap-2">
        {WEEK.map((d, i) => (
          <div
            key={i}
            className="text-muted grid justify-items-center gap-1 font-mono text-[0.6rem] font-medium"
          >
            <i
              className={`size-6 rounded-full border-[1.5px] transition-all duration-400 min-[861px]:size-[1.9rem] ${
                i === 0 ? "border-sun-600 bg-sun-500" : "border-line"
              } ${i === 1 ? "shadow-[0_0_0_3px_var(--soft)]" : ""}`}
            />
            {d}
          </div>
        ))}
      </div>
    </>
  );
}

/** 7:02 AM: a reflection with an @ quote, which becomes a link to the verse. */
export function ReflectScene(_: SceneProps) {
  return (
    <div className="border-line bg-surface relative mt-2 rounded-2xl border px-5 pt-4 pb-5">
      <p className="text-muted font-mono text-[0.66rem] font-semibold tracking-[0.12em]">YOUR REFLECTION</p>
      <p className="mt-2.5 min-h-[4.8em] text-[1.05rem] whitespace-pre-wrap" />
      <p className="text-muted mt-2 text-xs">Quote a passage with @, like @john3:16.</p>
    </div>
  );
}

/** 12:30 PM: the group sees it and prays. */
export function GroupScene(_: SceneProps) {
  return (
    <>
      <p className={label}>TUESDAY GROUP · 6 MEMBERS</p>
      <Post who="You" initials="YOU" mine meta="7:02 AM · Psalm 23">
        &ldquo;For you are with me.&rdquo; Not near me. With me. Holding onto{" "}
        <span className="decoration-sun-500 underline decoration-[3px]">Psalm 23:4</span> today.
        <span className="text-muted mt-2 flex gap-5 font-mono text-[0.72rem] font-medium">
          <span className="text-ink">
            🙏 Pray · <span>2</span>
          </span>
          <span>💬 Reply · 3</span>
        </span>
      </Post>
      <Post who="Ruth" initials="RM" meta="12:28 PM">
        Praying for you today. Scan went well, by the way!
      </Post>
    </>
  );
}

function Post({
  who,
  initials,
  meta,
  mine = false,
  children,
}: {
  who: string;
  initials: string;
  meta: string;
  mine?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="border-line border-b py-4">
      <div className="flex items-center gap-2 text-[0.9rem]">
        <span
          className={`grid size-8 place-items-center rounded-full font-mono text-[0.62rem] font-semibold ${
            mine ? "bg-sun-100 text-ink dark:bg-sun-500/15" : "bg-accent-soft text-accent"
          }`}
        >
          {initials}
        </span>
        <b className="font-semibold">{who}</b>
        <span className="text-muted font-mono text-[0.66rem] font-medium">{meta}</span>
      </div>
      <div className="mt-2 ml-10">{children}</div>
    </div>
  );
}

/** 9:40 PM: Your Bible, Genesis to Revelation, filling in. */
export function BibleScene(_: SceneProps) {
  return (
    <>
      <p className={label}>YOUR BIBLE · GENESIS TO REVELATION</p>
      <p className="font-display mt-2 mb-4 text-[2rem] min-[861px]:text-[2.4rem]">
        <span>0</span> of 66 books
      </p>
      <div className="grid grid-cols-11 gap-1">
        {CHAPTERS.map((_, i) => (
          <i key={i} className="border-line bg-surface-2 aspect-[1.6] rounded-[4px] border" />
        ))}
      </div>
      <p className="text-muted mt-5 font-mono text-sm font-medium">
        <b className="text-ink text-[1.6rem]">0</b> of 1,189 chapters read
      </p>
    </>
  );
}

export const SCENES = [PaperScene, TodayScene, ReflectScene, GroupScene, BibleScene];
