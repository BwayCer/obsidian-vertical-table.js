import type { propMap, TableCell, TableData } from "./createTable.ts";

import {
  ListItem,
  parseMarkdownListAst,
} from "./utils/parseMarkdownListAst.ts";

type HeaderInfo = {
  detailLevel: 0 | 1 | 2;
  isReversed: boolean;
  columnTotal: number;
  reversedTitleWidth: string | null;
  columnIndex: number;
  widthStyle: string | null;
  alignStyle: string | null;
  content: string;
};

interface ResolvePrepareTableData {
  isReversed: boolean;
  columnCount: number;
  reversedTitleWidth: string | null;
  widthStyles: Array<string | null>;
  alignStyles: Array<string | null>;
  flatData: string[];
}

export function createMdlistTableData(source: string): TableData {
  // 1. 解析為類抽象語法樹 (Abstract Syntax Tree)
  const listItems = parseMarkdownListAst(source);
  if (listItems.length === 0) return { columnCount: 0, data: [] };

  // 2. 準備資料
  const {
    isReversed,
    columnCount: origColumnCount,
    reversedTitleWidth,
    widthStyles,
    alignStyles,
    flatData,
  } = resolvePrepareTableData(listItems);

  // 3. generateTableData()
  const columnCount = isReversed ? listItems.length : origColumnCount;
  const rowCount = isReversed ? origColumnCount : listItems.length;
  const cellData: TableCell[] = [];
  for (let rowIdx = 0; rowIdx < rowCount; rowIdx++) {
    for (let colIdx = 0; colIdx < columnCount; colIdx++) {
      const isZeroOfCol = colIdx === 0;
      const isZeroOfRow = rowIdx === 0;
      const flatIndex = isReversed
        ? colIdx * rowCount + rowIdx
        : rowIdx * columnCount + colIdx;

      // NOTE:
      // - 寬度
      //   - 第一直行 `isZeroOfCol` 依原設定 `widthStyles[0]`
      //   - 如果有反轉 `isReversed` 依反轉標題 `reversedTitleWidth`
      //   - 否則依原設定 `widthStyles[colIdx]`
      // - 對齊
      //   - 第一橫列為 `center`
      //   - 第一直行 `isZeroOfRow` 依 (0, 0) 格 `alignStyles[0]`
      //   - 如果有反轉 `isReversed` 則直行變橫列 `alignStyles[rowIdx]`
      //   - 否則 (沒有反轉) 依原設定 `alignStyles[colIdx]`
      const widthStyle = isZeroOfCol
        ? widthStyles[0]
        : isReversed
        ? reversedTitleWidth
        : widthStyles[colIdx];
      const alignStyle = isZeroOfRow
        ? "center"
        : isZeroOfCol
        ? alignStyles[0]
        : isReversed
        ? alignStyles[rowIdx]
        : alignStyles[colIdx];
      const style = widthStyle === null && alignStyle === null
        ? null
        : new Map() as propMap;
      if (widthStyle !== null) {
        // 只有 "width" 無法限制 `<pre>` 標籤
        style!.set("max-width", widthStyle);
        style!.set("min-width", widthStyle);
      }
      if (alignStyle !== null) style!.set("text-align", alignStyle);

      cellData.push({
        th: isZeroOfCol || isZeroOfRow,
        content: flatData[flatIndex],
        attr: null,
        style,
      });
    }
  }

  // 4. 特殊功能
  // 4-1. 如果標題全空白的話就整行移除
  let columnCount_ = columnCount;
  let isEmptyFirstColumn = true;
  for (let idx = 0; idx < origColumnCount; idx++) {
    if (flatData[idx] !== "") {
      isEmptyFirstColumn = false;
      break;
    }
  }
  if (isEmptyFirstColumn) {
    if (isReversed) {
      for (let rowIdx = rowCount; rowIdx-- > 0;) {
        const idx = rowIdx * columnCount;
        cellData.splice(idx, 1);
      }
      columnCount_ -= 1;
    } else {
      cellData.splice(0, columnCount);
    }
  }

  return { columnCount: columnCount_, data: cellData };
}

/**
 * @throw Title "<Content>" use options for the first title.
 * @throw The string "<Content>" index value "<ColumnIndex>" is less than the current value "<RealIdx>"
 */
function resolvePrepareTableData(
  listItems: ListItem[],
): ResolvePrepareTableData {
  const widthStyles: Array<string | null> = [];
  const alignStyles: Array<string | null> = [];
  const flatData: string[] = [];

  // 1. 解析標題
  const headerListItem = listItems[0];
  // 主標題
  const headerInfo = parseHeaderInfo(headerListItem.content);
  const { isReversed, columnTotal, reversedTitleWidth } = headerInfo;
  widthStyles.push(headerInfo.widthStyle);
  alignStyles.push(headerInfo.alignStyle);
  flatData.push(headerInfo.content);
  // 其餘標題
  if (columnTotal > 0) {
    for (let idx = 1; idx < columnTotal; idx++) flatData.push("");
  } else {
    let realIdx = 1;
    for (const item of headerListItem.children) {
      const headerInfo = parseHeaderInfo(item.content);
      const { detailLevel, columnIndex } = headerInfo;
      if (detailLevel === 2) {
        throw new Error(
          `Title "${item.content}" use options for the first title.`,
        );
      }

      if (columnIndex > 0) {
        if (realIdx > columnIndex) {
          throw new Error(
            `The string "${item.content}" index value "${columnIndex}" is less than the current value "${realIdx}"`,
          );
        }
        for (let idx = realIdx; idx < columnIndex; idx++) flatData.push("");
      }

      widthStyles.push(headerInfo.widthStyle);
      alignStyles.push(headerInfo.alignStyle);
      flatData.push(headerInfo.content);
      realIdx++;
    }
  }
  // 以標題的數量為直行數
  const columnCount = flatData.length;

  // 2. 壓平內容
  for (let rowIdx = 1, len = listItems.length; rowIdx < len; rowIdx++) {
    const listItem = listItems[rowIdx];

    flatData.push(listItem.content);

    const children = listItem.children;
    // 移除超出數量的, 填充缺少數量的.
    for (let idx = 0, len = columnCount - 1; idx < len; idx++) {
      flatData.push(children[idx]?.content ?? "");
    }
  }

  return {
    isReversed,
    reversedTitleWidth: reversedTitleWidth === null
      ? null
      : reversedTitleWidth + "px",
    columnCount,
    widthStyles,
    alignStyles,
    flatData,
  };
}

const headerOptionRegex =
  /^(?::(Rev))?(?::RT(\d+))?(?::Col(\d+))?(?::Idx(\d+))?(?::([CLR])(\d+)?)?(\s+)?/;

/**
 * @throw "<Content>" option format is wrong.
 */
function parseHeaderInfo(itemContent: string): HeaderInfo {
  // NOTE:
  // - `columnTotal` 直欄的數量.
  //   0 表示沒有, 此表達無意義, 所以將其當 null 使用.
  // - `columnIndex` 當前引索.
  //   0 表示首標題, 首標題一定要寫且沒有跳躍其他項目, 使用並無意義, 所以將其當 null 使用.
  const headerInfo: HeaderInfo = {
    detailLevel: 0,
    isReversed: false,
    reversedTitleWidth: null,
    columnTotal: 0,
    columnIndex: 0,
    widthStyle: null,
    alignStyle: null,
    content: itemContent,
  };

  if (itemContent === "") {
    return headerInfo;
  } else if (itemContent.startsWith("::")) {
    headerInfo.content = itemContent.substring(1);
    return headerInfo;
  }

  const match = itemContent.match(headerOptionRegex);
  // 由於全部都選項都是可選, 所以結果變空值.
  if (!match || match[0] === "") return headerInfo;

  const [
    fullTxt,
    direction,
    reversedTitleWidth,
    columnTotalTxt,
    columnIndexTxt,
    alignChar,
    columnWidth,
    interval,
  ] = match;
  // 如果選項和標題間沒有間隔 (排除只有選項的狀況)
  if (interval === undefined && match[0] !== itemContent) {
    throw new Error(`"${itemContent}" option format is wrong.`);
  }

  headerInfo.content = itemContent.substring(fullTxt.length);

  if (columnIndexTxt !== undefined) {
    headerInfo.detailLevel = 1;
    headerInfo.columnIndex = parseInt(columnIndexTxt);
  }
  if (alignChar !== undefined) {
    headerInfo.detailLevel = 1;

    let align: string;
    switch (alignChar.toUpperCase()) {
      case "C":
        align = "center";
        break;
      case "L":
        align = "left";
        break;
      case "R":
        align = "right";
        break;
    }
    headerInfo.alignStyle = align!;

    if (columnWidth !== undefined) {
      headerInfo.widthStyle = columnWidth + "px";
    }
  }

  if (direction !== undefined) {
    headerInfo.detailLevel = 2;
    headerInfo.isReversed = true;
  }
  if (reversedTitleWidth !== undefined) {
    headerInfo.detailLevel = 2;
    headerInfo.reversedTitleWidth = reversedTitleWidth;
  }
  if (columnTotalTxt !== undefined) {
    headerInfo.detailLevel = 2;
    headerInfo.columnTotal = parseInt(columnTotalTxt);
  }

  return headerInfo;
}
