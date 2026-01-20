export interface ListItem {
  content: string;
  children: ListItem[];
  indent: number;
}

export function parseOutline(source: string): ListItem[] {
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

  for (const line of source.split("\n")) {
    const match = line.match(itemRegex);
    if (match) {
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
