import { describe, it, expect } from "vitest";
import { playerDose } from "../playerNames";

describe("playerDose (exercise names stay in English)", () => {
  it("puts the English exercise name before the Icelandic dose", () => {
    expect(playerDose({ en: "Squat or trap-bar deadlift 3–4 × 3–5 at about 75–85% of max", is: "Hnébeygja eða trap bar 3–4 × 3–5 á um 75–85% af hámarki" }, true))
      .toBe("Squat or trap-bar deadlift 3–4 × 3–5 á um 75–85% af hámarki");
    expect(playerDose({ en: "Back squat 2 × 3", is: "Hnébeygja 2 × 3" }, true)).toBe("Back squat 2 × 3");
  });
  it("names inside the line are English too", () => {
    expect(playerDose({ en: "2 × 5 squat jumps · 2 × 5 countermovement jumps · body weight", is: "2 × 5 hopp úr hnébeygjustöðu (kyrr í botni, svo upp) · 2 × 5 CMJ-hopp · eigin þyngd" }, true))
      .toBe("2 × 5 squat jumps (kyrr í botni, svo upp) · 2 × 5 countermovement jumps · eigin þyngd");
    expect(playerDose({ en: "Mid-thigh pull on the force plates", is: "Tog frá miðju læri á kraftplötu" }, true)).toBe("Mid-thigh pull á kraftplötu");
  });
  it("leaves a dose without an exercise name, and English, as written", () => {
    expect(playerDose({ en: "Start 50–60 contacts", is: "Byrja á 50–60 snertingum" }, true)).toBe("Byrja á 50–60 snertingum");
    expect(playerDose({ en: "3 × 5, fast", is: "3 × 5, hratt" }, true)).toBe("3 × 5, hratt");
    expect(playerDose({ en: "Drop jumps 3 × 3 from a 30 cm box", is: "Fallhopp 3 × 3 af 30 cm kassa" }, false)).toBe("Drop jumps 3 × 3 from a 30 cm box");
  });
});
