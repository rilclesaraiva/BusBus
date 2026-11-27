import { describe, it, expect } from "vitest";
import { shouldRefreshPhoto, PHOTO_WEEK_MS, PHOTO_RETRY_MS } from "../src/modules/developer.js";

describe("shouldRefreshPhoto", () => {
  const now = 10 * PHOTO_WEEK_MS;
  it("com foto guardada, só consulta depois de uma semana", () => {
    expect(shouldRefreshPhoto(true, now - PHOTO_WEEK_MS + 1, now)).toBe(false);
    expect(shouldRefreshPhoto(true, now - PHOTO_WEEK_MS, now)).toBe(true);
  });
  it("sem foto guardada, tenta de novo em 10 minutos", () => {
    expect(shouldRefreshPhoto(false, now - PHOTO_RETRY_MS + 1, now)).toBe(false);
    expect(shouldRefreshPhoto(false, now - PHOTO_RETRY_MS, now)).toBe(true);
  });
  it("nunca consultou: consulta", () => {
    expect(shouldRefreshPhoto(true, null, now)).toBe(true);
    expect(shouldRefreshPhoto(false, undefined, now)).toBe(true);
  });
  it("relógio voltou (última consulta no futuro): consulta", () => {
    expect(shouldRefreshPhoto(true, now + 1000, now)).toBe(true);
  });
});
