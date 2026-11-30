import { QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { makeQueryClient } from "./queryClient";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

describe("the refresh after a change", () => {
  it("waits for the last of several changes with the same key", async () => {
    const queryClient = makeQueryClient();
    const fetchDeals = vi.fn().mockResolvedValue([]);
    const observer = new QueryObserver(queryClient, { queryKey: ["deals"], queryFn: fetchDeals });
    const unsubscribe = observer.subscribe(() => {});
    await vi.waitFor(() => expect(fetchDeals).toHaveBeenCalledTimes(1));

    const saves = [deferred(), deferred()];
    let call = 0;
    const move = queryClient.getMutationCache().build(queryClient, {
      mutationKey: ["move-deal"],
      mutationFn: () => saves[call++].promise,
    });
    const another = queryClient.getMutationCache().build(queryClient, {
      mutationKey: ["move-deal"],
      mutationFn: () => saves[call++].promise,
    });
    const first = move.execute(undefined);
    const second = another.execute(undefined);

    saves[0].resolve();
    await first;
    // The second move is still on its way, so the deals aren't fetched yet.
    expect(fetchDeals).toHaveBeenCalledTimes(1);

    saves[1].resolve();
    await second;
    await vi.waitFor(() => expect(fetchDeals).toHaveBeenCalledTimes(2));
    unsubscribe();
  });

  it("happens straight away after a change with no key", async () => {
    const queryClient = makeQueryClient();
    const fetchDeals = vi.fn().mockResolvedValue([]);
    const observer = new QueryObserver(queryClient, { queryKey: ["deals"], queryFn: fetchDeals });
    const unsubscribe = observer.subscribe(() => {});
    await vi.waitFor(() => expect(fetchDeals).toHaveBeenCalledTimes(1));

    await queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: () => Promise.resolve() })
      .execute(undefined);
    await vi.waitFor(() => expect(fetchDeals).toHaveBeenCalledTimes(2));
    unsubscribe();
  });
});
