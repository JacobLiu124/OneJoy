// Data and small pure helpers for the landing page ("One Day").

/** Chapters per book, Genesis to Revelation (1,189 in all). */
export const CHAPTERS: readonly number[] = [
  50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12,
  14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5,
  5, 3, 5, 1, 1, 1, 22,
];

/** The indexes 0..n-1 in a random order (Fisher–Yates). */
export function shuffled(n: number, rand: () => number = Math.random): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let k = n - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [order[k], order[j]] = [order[j], order[k]];
  }
  return order;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** How far down the page you are, 0 at the top and 1 at the bottom. */
export function scrollProgress(scrollY: number, maxScroll: number): number {
  return maxScroll > 0 ? clamp01(scrollY / maxScroll) : 0;
}

/** Where on the track a dragged star sits, given where on the star it was grabbed. */
export function dragProgress(pointerY: number, grab: number, trackTop: number, trackHeight: number): number {
  return trackHeight > 0 ? clamp01((pointerY - grab - trackTop) / trackHeight) : 0;
}

/** One reading day, dawn to night. Each step drives one scene in the pinned window. */
export const STEPS = [
  {
    clock: "6:40 AM",
    title: "Open your own Bible.",
    body: "Paper, leather, the one with your notes in the margins. OneJoy isn't a Bible and never tries to be one.",
  },
  {
    clock: "6:58 AM",
    title: "Tap Log Read.",
    body: "One big button. Say what you read if you like, and today counts toward your weekly goal.",
  },
  {
    clock: "7:02 AM",
    title: "Say what stood out.",
    body: "Write a reflection and quote with @. OneJoy checks the verse is real and links it to the NIV.",
  },
  {
    clock: "12:30 PM",
    title: "Your group prays with you.",
    body: "Share to your church, small group or friends, public or private. Pray for each other by lunchtime.",
  },
  {
    clock: "9:40 PM",
    title: "Watch your Bible fill in.",
    body: "Every chapter you log is marked, book by book, Genesis to Revelation. So you don't have to guess what you've read, or what you still have left to read.",
  },
] as const;
