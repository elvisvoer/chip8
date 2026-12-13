import { compileAsm } from "../../../chip8/asm/assembler.ts";
import { compileTinyC8ToAsm } from "../../../chip8/tinyc8/compiler.ts";

const maxRomSize = 4096 - 0x200;
const romHashPrefix = "#rom=";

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

export function romToHash(rom: Uint8Array): string {
  return `${romHashPrefix}${Array.from(rom, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

export function isRomHash(hash: string): boolean {
  return hash.startsWith(romHashPrefix);
}

export function romFromHash(hash: string): Uint8Array {
  const encodedRom = hash.slice(romHashPrefix.length);
  if (!isRomHash(hash) || !/^(?:[0-9a-f]{2})+$/i.test(encodedRom)) {
    throw new Error("Invalid ROM in the tab URL.");
  }
  if (encodedRom.length / 2 > maxRomSize) {
    throw new Error("The ROM is too large for CHIP-8 memory.");
  }
  return Uint8Array.from(encodedRom.match(/../g)!, (byte) =>
    parseInt(byte, 16),
  );
}
