/** How many words there are. The database counts the same way, in word_count(). */
export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
