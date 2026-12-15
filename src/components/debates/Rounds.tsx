import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { Comments } from "@/components/debates/Comments";
import { PointText } from "@/components/debates/PointText";
import { SideTag } from "@/components/debates/SideTag";
import type { DebateComment, Person, Point } from "@/lib/debate-queries";
import { CLOSING_TURN, type Side } from "@/lib/debates";

/** The two sides of a round, facing each other when there's room: affirmative left, negative right. */
export function Spread({ children }: { children: ReactNode }) {
  return (
    <div className="*:last:border-line grid gap-9 @min-[53.75rem]:grid-cols-2 @min-[53.75rem]:gap-0 @min-[53.75rem]:*:first:pr-9 @min-[53.75rem]:*:last:border-l @min-[53.75rem]:*:last:pl-9">
      {children}
    </div>
  );
}

export function Half({
  side,
  by,
  id,
  menu,
  children,
}: {
  side: Side;
  by?: ReactNode;
  id?: string;
  menu?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article id={id} className="min-w-0 scroll-mt-20 lg:scroll-mt-6">
      <header className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <SideTag side={side} />
        {by && <span className="text-muted min-w-0 text-sm wrap-anywhere">{by}</span>}
        {menu && <span className="-mr-3 ml-auto">{menu}</span>}
      </header>
      {children}
    </article>
  );
}

export function PointHalf({
  point,
  menu,
  children,
}: {
  point: Point;
  menu?: ReactNode;
  children?: ReactNode;
}) {
  const approved = point.approved_name ? `, approved by ${point.approved_name}` : "";
  return (
    <Half
      side={point.side}
      by={`${point.author_name}${approved}`}
      id={point.turn_no === CLOSING_TURN ? undefined : `turn-${point.turn_no}`}
      menu={menu}
    >
      {point.is_taken_down ? (
        <Waiting title="This point was taken down by a moderator." />
      ) : (
        <>
          <PointText text={point.body} />
          {children}
        </>
      )}
    </Half>
  );
}

/** Where a point will go, or should have gone. */
export function Waiting({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border-line text-muted rounded-2xl border-[1.5px] border-dashed px-5 py-7 text-center text-balance">
      <p className="text-ink text-[1.0625rem] font-semibold">{title}</p>
      {children && <p className="mt-1">{children}</p>}
    </div>
  );
}

export function names(people: Person[]): string {
  const all = people.map((p) => p.display_name);
  return all.length < 2 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
}

/** One round: both points, each with what readers said about it. `waiting` stands in for a point that isn't there. */
export function Round({
  round,
  points,
  waiting,
  comments,
  viewerId,
  canComment,
  canDelete,
  canModerate,
  menu,
  folded,
}: {
  round: number;
  points: Point[];
  waiting: (side: Side) => ReactNode;
  comments: DebateComment[];
  viewerId: string;
  canComment: boolean;
  canDelete: boolean;
  canModerate: boolean;
  menu: (point: Point) => ReactNode;
  /** On a closed debate each round folds away, the first one open. */
  folded?: boolean;
}) {
  const half = (side: Side) => {
    const point = points.find(
      (p) => p.side === side && p.turn_no !== CLOSING_TURN && Math.ceil(p.turn_no / 2) === round,
    );
    if (!point) return <Half side={side}>{waiting(side)}</Half>;
    return (
      <PointHalf key={side} point={point} menu={menu(point)}>
        <Comments
          point={point}
          comments={comments.filter((c) => c.point_id === point.id)}
          viewerId={viewerId}
          canComment={canComment}
          canDelete={canDelete}
          canModerate={canModerate}
        />
      </PointHalf>
    );
  };
  const body = (
    <Spread>
      {half("affirmative")}
      {half("negative")}
    </Spread>
  );
  if (folded === undefined) {
    return (
      <section aria-label={`Round ${round}`} className="pt-10">
        <h2 className="font-display mb-4.5 text-[2rem] leading-tight">Round {round}</h2>
        {body}
      </section>
    );
  }
  return (
    <details open={!folded} className="border-line group/round border-t last-of-type:border-b open:pb-8">
      <summary className="flex min-h-15 cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
        <h3 className="font-display text-[1.375rem] leading-tight">Round {round}</h3>
        <ChevronDown size={18} aria-hidden className="group-open/round:rotate-180" />
      </summary>
      {body}
    </details>
  );
}
