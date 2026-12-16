import { Terminal } from "../../../lib/terminal.ts";
import { mountHome } from "../../files/file-storage.ts";
import type { TranslationKey } from "../../preferences/language.ts";

export class TerminalPanelState {
  readonly session: Terminal;
  focusRequest = $state(0);
  private revision = $state(0);

  constructor(private translate: (key: TranslationKey) => string) {
    this.session = new Terminal(translate, mountHome);
    this.session.subscribe(() => {
      this.revision += 1;
    });
  }

  get entries() {
    this.revision;
    return this.session.entries.slice();
  }

  get currentDirectory() {
    this.revision;
    return this.session.currentDirectory;
  }

  get busy() {
    this.revision;
    return this.session.busy;
  }

  get commandLabel() {
    return this.translate("terminalCommand");
  }
}
