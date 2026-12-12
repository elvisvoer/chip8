import nearley from "nearley";
// @ts-ignore
import asmGrm from "./asm";

export function compileAsm(data: string): Uint8Array {
  const parser = new nearley.Parser(nearley.Grammar.fromCompiled(asmGrm));
  parser.feed(data);

  const hexString = parser.results.flat(3).join("");
  if (!/^(?:[0-9a-f]{2})*$/i.test(hexString)) {
    throw new Error("Assembler produced invalid hexadecimal data.");
  }
  return Uint8Array.from(hexString.match(/../g) ?? [], (byte) =>
    Number.parseInt(byte, 16),
  );
}
