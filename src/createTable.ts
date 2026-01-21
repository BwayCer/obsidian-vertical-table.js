import {
  App,
  Component,
  MarkdownPostProcessorContext,
  MarkdownRenderer,
} from "npm:obsidian";

export type propMap = Map<string, string | number | boolean>;

export interface TableCell {
  th: boolean;
  content: string;
  attr: propMap | null;
  style: propMap | null;
}

export interface TableData {
  columnCount: number;
  data: TableCell[];
}

export function createTable(
  app: App,
  component: Component,
  el: HTMLElement,
  ctx: MarkdownPostProcessorContext,
  tableData: TableData,
) {
  const { columnCount, data } = tableData;
  if (columnCount === 0 || data.length === 0) return;

  el.addClass("vertical-table-container");

  const table = el.createEl("table");
  table.addClass("vertical-table");
  let tr: HTMLTableRowElement | null = null;

  data.forEach((cell, index) => {
    if (index % columnCount === 0) tr = table.createEl("tr");
    const cellEl = tr!.createEl(cell.th ? "th" : "td");
    cell.style?.forEach((v, k) => cellEl.style.setProperty(k, String(v)));
    cell.attr?.forEach((v, k) => cellEl.setAttribute(k, String(v)));
    if (cell.content) {
      MarkdownRenderer.render(
        app,
        cell.content,
        cellEl,
        ctx.sourcePath,
        component,
      );
    }
  });
}
