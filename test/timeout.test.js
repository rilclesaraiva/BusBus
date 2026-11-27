import { describe, it, expect, vi, afterEach } from "vitest";
import { withTimeout, isTimeoutError, isOfflineError, TIMEOUT_MSG } from "../src/modules/utils.js";

afterEach(() => vi.useRealTimers());

const hangs = signal => new Promise((_, reject) => {
  signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
});

describe("withTimeout", () => {
  it("devolve o resultado quando responde a tempo", async () => {
    await expect(withTimeout(async () => 42, 1000)).resolves.toBe(42);
  });

  it("estourou o tempo: erro TimeoutError com mensagem clara", async () => {
    vi.useFakeTimers();
    const p = withTimeout(hangs, 1000);
    const caught = p.catch(e => e);
    await vi.advanceTimersByTimeAsync(1001);
    const e = await caught;
    expect(isTimeoutError(e)).toBe(true);
    expect(e.message).toBe(TIMEOUT_MSG);
  });

  it("timeout não é tratado como falta de internet", () => {
    const t = new Error(TIMEOUT_MSG); t.name = "TimeoutError";
    expect(isOfflineError(t)).toBe(false);
  });

  it("outro erro passa direto", async () => {
    await expect(withTimeout(async () => { throw new Error("HTTP 500"); }, 1000)).rejects.toThrow("HTTP 500");
  });
});
