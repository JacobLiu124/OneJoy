import { cx } from "@/components/ui";
import { SIDE_LABEL, type Side } from "@/lib/debates";

/** Which side something belongs to: always the word, with a colour to match. */
export function SideTag({ side, className }: { side: Side; className?: string }) {
  return (
    <span
      className={cx(
        `side-${side} inline-block rounded-md px-2.5 pt-0.5 pb-1 text-center text-sm leading-tight font-bold`,
        className,
      )}
    >
      {SIDE_LABEL[side]}
    </span>
  );
}
