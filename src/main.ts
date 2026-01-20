import { MarkdownPostProcessorContext, Plugin } from "npm:obsidian";
import { createMdlistTableData } from "./mdlist.ts";
import { createTable } from "./createTable.ts";

export default class VerticalTable extends Plugin {
  override onload() {
    this.registerMarkdownCodeBlockProcessor(
      "mdlisttable",
      (source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) => {
        try {
          if (!source.trim()) return;
          const tableData = createMdlistTableData(source);
          createTable(this.app, this, el, ctx, tableData);
        } catch (err: unknown) {
          const error = err instanceof Error ? err.message : String(err);
          el.createEl("pre", { text: `[Vertical Table Error] ${error}` });
        }
      },
    );
  }
}
