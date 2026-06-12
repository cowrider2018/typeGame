import { WordState, type WordEntity } from "../types.ts";

let nextId = 1;

export function createWord(
  text: string,
  x3d: number,
  worldZ: number,
  z3d: number,
): WordEntity {
  return {
    id: nextId++,
    text,
    charIndex: 0,
    x3d,
    worldZ,
    z3d,
    state: WordState.SPAWN,
    spawnAge: 0,
    errorFlash: 0,
    deadAge: 0,
    bubbleSeed: Math.random(),
  };
}

/** 剩餘待輸入字串（已打部分以外）。 */
export function remaining(w: WordEntity): string {
  return w.text.slice(w.charIndex);
}

export function isComplete(w: WordEntity): boolean {
  return w.charIndex >= w.text.length;
}
