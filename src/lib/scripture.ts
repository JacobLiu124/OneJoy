/**
 * Scripture the app quotes itself. World English Bible (WEB): public domain, so it can be quoted in
 * full. Everything else people quote comes from their own Bible.
 */
export type Passage = {
  reference: string;
  short: string;
  translation: string;
  verses: { n: number; text: string }[];
};

/** For finished books: hearing once isn't the end of it (#48). */
export const DOERS_OF_THE_WORD: Passage = {
  reference: "James 1:22–25",
  short: "JAS 1:22",
  translation: "WEB",
  verses: [
    { n: 22, text: "But be doers of the word, and not only hearers, deluding your own selves." },
    {
      n: 23,
      text: "For if anyone is a hearer of the word and not a doer, he is like a man looking at his natural face in a mirror;",
    },
    { n: 24, text: "for he sees himself, and goes away, and immediately forgets what kind of man he was." },
    {
      n: 25,
      text: "But he who looks into the perfect law of freedom, and continues, not being a hearer who forgets, but a doer of the work, this man will be blessed in what he does.",
    },
  ],
};
