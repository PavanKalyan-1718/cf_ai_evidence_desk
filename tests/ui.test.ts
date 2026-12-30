import { it, expect, vi, afterEach } from "vitest";
import { Poller } from "../public/polling.js";
afterEach(() => vi.useRealTimers());
it("recovers from transient polling failure with backoff", async () => {
  vi.useFakeTimers();
  const get = vi
    .fn()
    .mockRejectedValueOnce(Object.assign(Error("temporary"), { status: 503 }))
    .mockRejectedValueOnce(Error("network"))
    .mockResolvedValue({ done: true });
  const value = vi.fn(() => false),
    error = vi.fn();
  const poller = new Poller(get, value, error);
  poller.start();
  await vi.advanceTimersByTimeAsync(1000);
  expect(get).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(2000);
  expect(value).toHaveBeenCalledWith({ done: true });
  expect(error).toHaveBeenCalledTimes(2);
  poller.stop();
});
it("does not retry an unauthorized token", async () => {
  vi.useFakeTimers();
  const get = vi
    .fn()
    .mockRejectedValue(Object.assign(Error("Unauthorized"), { status: 401 }));
  const p = new Poller(
    get,
    () => false,
    () => {},
  );
  p.start();
  await vi.advanceTimersByTimeAsync(60000);
  expect(get).toHaveBeenCalledTimes(1);
  p.stop();
});
it("ignores in-flight response after case changes", async () => {
  let finish: (value: unknown) => void = () => {};
  const get = () =>
    new Promise((resolve) => {
      finish = resolve;
    });
  const onValue = vi.fn(() => false);
  const p = new Poller(get, onValue, () => {});
  p.start();
  p.stop();
  finish({ oldCase: true });
  await Promise.resolve();
  await Promise.resolve();
  expect(onValue).not.toHaveBeenCalled();
});
