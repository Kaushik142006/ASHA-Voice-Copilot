import { emptyInput, type Draft } from "./types";
export function newDraft(patientId = ""): Draft {
  return {
    id: crypto.randomUUID(),
    stage: "identify",
    input: emptyInput(patientId),
    corrections: [],
    patientConfirmed: false,
  };
}
