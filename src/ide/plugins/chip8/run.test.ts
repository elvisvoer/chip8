import { describe, expect, it } from "vitest";
import { compileAsm } from "../../../chip8/asm/assembler.ts";
import { compileProgram, compileSource } from "../tinyc8-compiler/compile.ts";
import { romFromHash, romToHash } from "./run.ts";

describe("running TinyC8 programs", () => {
  it("compiles source into ROM bytes for the emulator", () => {
    expect(compileProgram("V0 = 0x01;")).toEqual(Uint8Array.of(0x60, 0x01));
  });

  it("reports incomplete and empty programs", () => {
    expect(() => compileProgram("V0 =")).toThrow("Incomplete TinyC8 program.");
    expect(() => compileProgram("")).toThrow("no executable code");
  });

  it("returns generated assembly including static data, with the same ROM", () => {
    const source =
      "I = sprite;\nstatic const byte sprite[] = { 0x80, 0xf0, 0xff };";
    const asm = compileSource(source).asm;
    expect(asm).toContain("0x80\n0xf0\n0xff");
    expect(compileAsm(asm)).toEqual(compileProgram(source));
  });

  it("rejects invalid and empty programs when compiling to assembly", () => {
    expect(() => compileSource("V0 =")).toThrow("Incomplete TinyC8 program.");
    expect(() => compileSource("")).toThrow("no executable code");
  });

  it("enforces the ROM size limit when compiling to assembly", () => {
    const atLimit = `0x200 0x${"00".repeat(3584)};`;
    const source = `0x200 0x${"00".repeat(3585)};`;
    expect(compileAsm(compileSource(atLimit).asm)).toHaveLength(3584);
    expect(() => compileSource(source)).toThrow("too large");
  });

  it("round-trips a ROM through the standalone tab URL and rejects invalid data", () => {
    const rom = Uint8Array.of(0x00, 0xe0, 0xff);
    expect(romFromHash(romToHash(rom))).toEqual(rom);
    expect(() => romFromHash("#rom=00xz")).toThrow("Invalid ROM");
    expect(() => romFromHash(`#rom=${"00".repeat(3585)}`)).toThrow("too large");
  });
});
