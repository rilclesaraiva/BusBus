import { describe, it, expect } from "vitest";
import { etaOf, planAlert, alertKey, notificationId, alertText, LEAD_MIN } from "../src/modules/arrival-alert.js";

describe("planAlert", () => {
  const now = 1_000_000;
  it("agenda LEAD_MIN antes da previsão", () => {
    const p = planAlert(10, now);
    expect(p.kind).toBe("later");
    expect(p.at.getTime()).toBe(now + (10 - LEAD_MIN) * 60000);
  });
  it("previsão curta: já está chegando", () => {
    expect(planAlert(LEAD_MIN, now).kind).toBe("soon");
    expect(planAlert(0, now).kind).toBe("soon");
  });
  it("sem previsão válida: indisponível", () => {
    [null, undefined, NaN, -1, "5"].forEach(v => expect(planAlert(v, now).kind).toBe("unavailable"));
  });
});

describe("ids e texto", () => {
  it("chave estável por parada+linha e id inteiro de 31 bits", () => {
    const k = alertKey(7, { busServiceId: 12, patternId: 99 });
    expect(k).toBe("7|12|99");
    const id = notificationId(k);
    expect(Number.isInteger(id) && id >= 0 && id <= 0x7fffffff).toBe(true);
    expect(notificationId(k)).toBe(id);
    expect(notificationId("7|12|98")).not.toBe(id);
  });
  it("texto cita linha, parada e minutos", () => {
    const t = alertText("A12", "Doca", 3);
    expect(t.title).toContain("A12");
    expect(t.body).toContain("Doca");
    expect(t.body).toContain("3 min");
  });
});

describe("etaOf", () => {
  it("aceita número e texto numérico, o resto é sem previsão", () => {
    expect(etaOf({ etaMin: 5 })).toBe(5);
    expect(etaOf({ etaMin: "7" })).toBe(7);
    [null, undefined, "", "abc", NaN].forEach(v => expect(etaOf({ etaMin: v })).toBe(null));
  });
});
