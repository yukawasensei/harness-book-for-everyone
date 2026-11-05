import { STAGES } from "../contracts/index.js";
import { fixture, sample } from "./fixtures.js";

export function complete(f: ReturnType<typeof fixture>) {
  for (const stage of STAGES) { f.store.writeDraft(f.project.id, stage, sample(stage)); f.store.adopt(f.project.id, stage, 1); }
}
export function changeBible(f: ReturnType<typeof fixture>) {
  const bible = sample("bible"); bible.characters[0].appearance = bible.characters[0].appearance.replace("浅灰", "深灰");
  f.store.writeDraft(f.project.id, "bible", bible);
  f.store.adopt(f.project.id, "bible", 2, true);
  return bible;
}
