import { compileAsm } from "../../chip8/asm/assembler.ts";
import { compileTinyC8ToAsm } from "../../chip8/tinyc8/compiler.ts";

const maxRomSize = 4096 - 0x200;

function compile(source: string): { asm: string; rom: Uint8Array } {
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
  return compile(source).rom;
}

export function compileProgramToAsm(source: string): string {
  return compile(source).asm;
}

export function romToHash(rom: Uint8Array): string {
  return `#rom=${Array.from(rom, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

export function romFromHash(hash: string): Uint8Array {
  const encoded = hash.slice("#rom=".length);
  if (!hash.startsWith("#rom=") || !/^(?:[0-9a-f]{2})+$/i.test(encoded)) {
    throw new Error("Invalid ROM in the tab URL.");
  }
  if (encoded.length / 2 > maxRomSize) {
    throw new Error("The ROM is too large for CHIP-8 memory.");
  }
  return Uint8Array.from(encoded.match(/../g)!, (byte) => parseInt(byte, 16));
}
