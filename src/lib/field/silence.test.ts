import { it, expect } from "vitest";
import { SilenceGate } from "./silence";
it("ends a spoken answer after a pause, resetting the pause on further speech", () => {
  const gate = new SilenceGate(0);
  expect(gate.observe(0.05, 100)).toBeNull();
  expect(gate.observe(0.001, 1500)).toBeNull();
  expect(gate.observe(0.04, 1600)).toBeNull();
  expect(gate.observe(0, 3399)).toBeNull();
  expect(gate.observe(0, 3400)).toBe("speech-ended");
});
it("distinguishes silence from a spoken answer", () => {
  const gate = new SilenceGate(0);
  expect(gate.observe(0, 7999)).toBeNull();
  expect(gate.observe(0, 8000)).toBe("no-speech");
});
