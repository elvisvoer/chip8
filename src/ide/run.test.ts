import { describe, expect, it } from "vitest";
import { compileProgram, romFromHash, romToHash } from "./utils/run.ts";

describe("running TinyC8 programs", () => {
  it("compiles source into ROM bytes for the emulator", () => {
    expect(compileProgram("V0 = 0x01;")).toEqual(Uint8Array.of(0x60, 0x01));
  });

  it("reports incomplete and empty programs", () => {
    expect(() => compileProgram("V0 =")).toThrow("Incomplete TinyC8 program.");
    expect(() => compileProgram("")).toThrow("no executable code");
  });

  it("round-trips a ROM through the standalone tab URL and rejects invalid data", () => {
    const rom = Uint8Array.of(0x00, 0xe0, 0xff);
    expect(romFromHash(romToHash(rom))).toEqual(rom);
    expect(() => romFromHash("#rom=00xz")).toThrow("Invalid ROM");
    expect(() => romFromHash(`#rom=${"00".repeat(3585)}`)).toThrow("too large");
  });
});
