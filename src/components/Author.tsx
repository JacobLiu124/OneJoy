/** Who wrote something: their name, then @username. Former users have a name ("Former user") but no username. */
export function AuthorName({ name, username }: { name: string; username: string | null }) {
  return (
    <>
      <span className="font-bold">{name}</span>
      {username && <span className="text-muted wrap-anywhere"> @{username}</span>}
    </>
  );
}
