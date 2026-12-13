import { compileAsm } from "../../../chip8/asm/assembler.ts";
import { compileTinyC8ToAsm } from "../../../chip8/tinyc8/compiler.ts";

const maxRomSize = 4096 - 0x200;

export function compileSource(source: string): {
  asm: string;
  rom: Uint8Array;
} {
  const asm = compileTinyC8ToAsm(source);
  const rom = compileAsm(asm);
  if (rom.length === 0) {
    throw new Error("The program contains no executable code.");
  }
  if (rom.length > maxRomSize) {
    throw new Error("The compiled ROM is too large for CHIP-8 memory.");
  }
  return { asm, rom };
}

export function compileProgram(source: string): Uint8Array {
  return compileSource(source).rom;
}
