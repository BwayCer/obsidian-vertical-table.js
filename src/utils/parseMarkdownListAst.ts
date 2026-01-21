export interface ListItem {
  content: string;
  children: ListItem[];
  indent: number;
}

export function parseMarkdownListAst(source: string): ListItem[] {
  const items: { content: string; indent: number }[] = [];
  let currentItemLines: string[] = [];
  let currentIndent = -1;
  const itemRegex = /^(\s*)-\s*(.*)/;

  const finalizeItem = () => {
    if (currentItemLines.length > 0) {
      const [firstLine, ...restLines] = currentItemLines;
      let content = firstLine;
      if (restLines.length > 0) {
        let minIndent = Infinity;
        for (const line of restLines) {
          if (line.trim() === "") continue;
          const indent = line.match(/^\s*/)?.[0].length ?? 0;
          if (indent < minIndent) minIndent = indent;
        }
        if (minIndent !== Infinity) {
          const unindentedRest = restLines.map((line) =>
            line.length >= minIndent ? line.substring(minIndent) : line
          );
          content += "\n" + unindentedRest.join("\n");
        } else {
          content += "\n" + restLines.join("\n");
        }
      }
      items.push({ content: content, indent: currentIndent });
    }
  };

  let level1Indent = -1;
  let level2Indent = -1;

  for (const line of source.split("\n")) {
    const match = line.match(itemRegex);
    let isNewItemBoundary = false;

    if (match) {
      const indent = match[1].length;

      if (currentIndent === -1) {
        // First item in the entire list
        isNewItemBoundary = true;
        level1Indent = indent;
      } else if (indent === level1Indent) {
        // A new top-level (L1) item
        isNewItemBoundary = true;
        level2Indent = -1; // Reset L2 indent context
      } else if (indent > level1Indent && currentIndent === level1Indent) {
        // First child (L2) of an L1 item
        isNewItemBoundary = true;
        level2Indent = indent;
      } else if (indent === level2Indent) { // A new L2 item, sibling to a previous L2 item
        isNewItemBoundary = true;
      }
    }

    if (match && isNewItemBoundary) {
      finalizeItem();
      currentIndent = match[1].length;
      currentItemLines = [match[2]];
    } else if (currentIndent !== -1) {
      currentItemLines.push(line);
    }
  }
  finalizeItem();

  const root: ListItem = { content: "root", children: [], indent: -1 };
  const stack: { node: ListItem; childIndent: number | null }[] = [
    { node: root, childIndent: null },
  ];
  for (const item of items) {
    while (
      stack.length > 1 &&
      stack[stack.length - 1].node.indent >= item.indent
    ) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    if (item.indent > parent.node.indent) {
      if (parent.childIndent === null) {
        parent.childIndent = item.indent;
      } else if (item.indent !== parent.childIndent) {
        throw new Error(
          `Inconsistent indentation. All direct children of an item must have the same indentation level. Expected indent ${parent.childIndent}, but got ${item.indent}.`,
        );
      }
    }
    const newItem: ListItem = {
      content: item.content,
      children: [],
      indent: item.indent,
    };
    parent.node.children.push(newItem);
    stack.push({ node: newItem, childIndent: null });
  }
  return root.children;
}
