import {
  htmlToMarkdown,
  MarkdownPostProcessorContext,
  Plugin,
} from "npm:obsidian";
import { createMdlistTableData } from "./mdlist.ts";
import { createTable } from "./createTable.ts";

export default class VerticalTable extends Plugin {
  override onload() {
    this._registerMdlistPostProcessor();
  }

  private _registerMdlistPostProcessor() {
    // 取得顯示模式的每段開頭的元素標籤
    this.registerMarkdownPostProcessor(
      (el: HTMLElement, ctx: MarkdownPostProcessorContext) => {
        const listEls = el.querySelectorAll("ul");
        if (listEls.length === 0) return;

        for (const listEl of Array.from(listEls)) {
          const source = this._resolveMdlistSorce(listEl);
          if (source === null) return;

          try {
            const tableData = createMdlistTableData(source);
            if (tableData.data.length === 0) return;

            const container = createDiv();
            createTable(this.app, this, container, ctx, tableData);
            listEl.replaceWith(container);
          } catch (err: unknown) {
            const error = err instanceof Error ? err.message : String(err);
            const pre = createEl("pre", {
              text: `[Vertical Table Error] ${error}`,
            });
            listEl.replaceWith(pre);
          }
        }
      },
    );
  }

  // KeyWord: ":VertTable"
  private _mdlistKeyWordByHtmlRegex = /^\s*:VertTable(?: |\b)/;
  private _mdlistKeyWordRegex = /( *- ):VertTable(?: |\b)/;

  private _resolveMdlistSorce(listEl: HTMLUListElement): string | null {
    const firstChildContent = listEl.firstElementChild?.textContent;
    if (
      typeof firstChildContent !== "string" ||
      !this._mdlistKeyWordByHtmlRegex.test(firstChildContent)
    ) return null;

    const note = htmlToMarkdown(listEl);
    if (
      typeof note !== "string" ||
      !this._mdlistKeyWordRegex.test(note)
    ) return null;

    const source = note.replace(this._mdlistKeyWordRegex, "$1");

    return source;
  }
}
