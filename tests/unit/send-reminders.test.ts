import { describe, expect, test } from "vitest";
import { sendAll } from "../../supabase/functions/debate-reminders/send";

const due = ["a", "b", "c"].map((id) => ({ id, email: `${id}@test.local` }));

describe("sending a batch", () => {
  test("one refused address doesn't stop the others", async () => {
    const finished: [string, string | null][] = [];
    const result = await sendAll(
      due,
      async (r) => {
        if (r.id === "b") throw new Error("550 no such user");
      },
      async (id, error) => void finished.push([id, error]),
    );
    expect(finished).toEqual([
      ["a", null],
      ["b", "550 no such user"],
      ["c", null],
    ]);
    expect(result).toEqual({ sent: 2, failed: 1 });
  });

  test("when nothing can be sent, every one is reported", async () => {
    const finished: [string, string | null][] = [];
    const result = await sendAll(
      due,
      async () => {
        throw "connection closed";
      },
      async (id, error) => void finished.push([id, error]),
    );
    expect(finished.map(([, error]) => error)).toEqual(Array(3).fill("connection closed"));
    expect(result).toEqual({ sent: 0, failed: 3 });
  });

  test("a report is tried again, so nobody gets the email twice", async () => {
    let tries = 0;
    await sendAll(
      due.slice(0, 1),
      async () => {},
      async () => {
        if (++tries < 3) throw new Error("database away");
      },
    );
    expect(tries).toBe(3);
  });

  test("a report that doesn't get through doesn't stop the others either", async () => {
    const sent: string[] = [];
    const result = await sendAll(
      due,
      async (r) => void sent.push(r.id),
      async (id) => {
        if (id === "a") throw new Error("database away");
      },
    );
    expect(sent).toEqual(["a", "b", "c"]);
    expect(result).toEqual({ sent: 3, failed: 0 });
  });
});
