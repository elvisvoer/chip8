import { compileTinyC8 } from "../../chip8/tinyc8/compiler.ts";

const maxRomSize = 4096 - 0x200;

export function compileProgram(source: string): Uint8Array {
  const rom = compileTinyC8(source);
  if (rom.length === 0) {
    throw new Error("The program contains no executable code.");
  }
  if (rom.length > maxRomSize) {
    throw new Error("The compiled ROM is too large for CHIP-8 memory.");
  }
  return rom;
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
