import { unified } from "unified";
import rehypeParse from "rehype-parse";
import rehypeRemark from "rehype-remark";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import {
  defaultHandlers as rehype2remarkDefaultHandlers,
  State,
} from "hast-util-to-mdast";
import { toMarkdown } from "mdast-util-to-markdown";
import { gfmTableToMarkdown } from "mdast-util-gfm-table";
import { toHtml } from "hast-util-to-html";
import { toText } from "hast-util-to-text";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
// visit may push nodes twice, use new Array(...new Set(nodes))
// if the you want to process nodes outside visit
import { visit } from "unist-util-visit";
import { visitParents } from "unist-util-visit-parents";
import { h } from "hastscript";

import { Nodes, Root as HRoot, RootContent } from "hast";
import { ListItem, PhrasingContent, Root as MRoot, Table } from "mdast";

import { diffChars } from "diff";

export {
  note2rehype,
  rehype2remark,
  rehype2note,
  remark2rehype,
  remark2md,
  remark2latex,
  md2remark,
  content2diff,
  md2html,
  rehype2md,
  rehype2latex,
  html2md,
  md2rehype,
};

function replace(targetNode: any, sourceNode: any) {
  targetNode.type = sourceNode.type;
  targetNode.tagName = sourceNode.tagName;
  targetNode.properties = sourceNode.properties;
  targetNode.value = sourceNode.value;
  targetNode.children = sourceNode.children;
}

// Unified processors are stateless once constructed, so build each one a
// single time instead of on every conversion call.
const note2rehypeProcessor = unified().use(rehypeParse, { fragment: true });

function note2rehype(str: string) {
  const rehype = note2rehypeProcessor.parse(str);

  // Make sure <br> is inline break. Remove \n before/after <br>
  const removeBlank = (node: any, parentNode: any, offset: number) => {
    const idx = parentNode.children.indexOf(node);
    const target = parentNode.children[idx + offset];
    if (
      target &&
      target.type === "text" &&
      !target.value.replace(/[\r\n]/g, "")
    ) {
      (parentNode.children as any[]).splice(idx + offset, 1);
    }
  };
  visitParents(
    rehype,
    (_n: any) => _n.type === "element" && _n.tagName === "br",
    (_n: any, ancestors) => {
      if (ancestors.length) {
        const parentNode = ancestors[ancestors.length - 1];
        removeBlank(_n, parentNode, -1);
        removeBlank(_n, parentNode, 1);
      }
    },
  );

  // Make sure <span> and <img> wrapped by <p>
  visitParents(
    rehype,
    (_n: any) =>
      _n.type === "element" && (_n.tagName === "span" || _n.tagName === "img"),
    (_n: any, ancestors) => {
      if (ancestors.length) {
        const parentNode = ancestors[ancestors.length - 1];
        if (parentNode === rehype) {
          const newChild = h("span");
          replace(newChild, _n);
          const p = h("p", [newChild]);
          replace(_n, p);
        }
      }
    },
  );

  // Make sure empty <p> under root node is removed
  visitParents(
    rehype,
    (_n: any) => _n.type === "element" && _n.tagName === "p",
    (_n: any, ancestors) => {
      if (ancestors.length) {
        const parentNode = ancestors[ancestors.length - 1];
        if (parentNode === rehype && !_n.children.length && !toText(_n)) {
          parentNode.children.splice(parentNode.children.indexOf(_n), 1);
        }
      }
    },
  );
  return rehype;
}

// hast-util-to-mdast v10 removed the `h(node, type, ...)` helper and the
// `all` export: handlers now receive a `state` object and build mdast
// nodes directly. `patch` copies the position info like `h` used to.
const patch = (state: State, hNode: any, mNode: any) => {
  state.patch(hNode, mNode);
  return mNode;
};

const rehype2remarkProcessor = unified().use(rehypeRemark, {
  handlers: {
    span: (state: State, node: any) => {
      if (node.properties?.style?.includes("text-decoration: line-through")) {
        return patch(state, node, {
          type: "delete",
          children: state.all(node),
        });
      } else if (node.properties?.style?.includes("background-color")) {
        return patch(state, node, { type: "html", value: toHtml(node) });
      } else if (node.properties?.style?.includes("color")) {
        return patch(state, node, { type: "html", value: toHtml(node) });
      } else if (node.properties?.className?.includes("math")) {
        return patch(state, node, {
          type: "inlineMath",
          value: toText(node).slice(1, -1),
        });
      } else {
        return patch(state, node, {
          type: "paragraph",
          children: state.all(node),
        });
      }
    },
    pre: (state: State, node: any) => {
      if (node.properties?.className?.includes("math")) {
        return patch(state, node, {
          type: "math",
          value: toText(node).slice(2, -2),
        });
      } else {
        const ret = rehype2remarkDefaultHandlers.pre(state, node);
        return ret;
      }
    },
    u: (state: State, node: any) => {
      return patch(state, node, { type: "u", value: toText(node) });
    },
    sub: (state: State, node: any) => {
      return patch(state, node, { type: "sub", value: toText(node) });
    },
    sup: (state: State, node: any) => {
      return patch(state, node, { type: "sup", value: toText(node) });
    },
    table: (state: State, node: any) => {
      let hasStyle = false;
      let hasHeader = false;
      visit(
        node,
        (_n: any) =>
          _n.type === "element" &&
          ["tr", "td", "th"].includes((_n as any).tagName),
        (node: any) => {
          if (node.properties.style) {
            hasStyle = true;
          }
          if (!hasHeader && node.tagName === "th") {
            hasHeader = true;
          }
        },
      );
      // if (0 && hasStyle) {
      //   return h(node, "styleTable", toHtml(node));
      // } else {
      const tableNode = rehype2remarkDefaultHandlers.table(
        state,
        node,
      ) as Table;
      // Remove empty thead
      if (!tableNode.data) {
        tableNode.data = {};
      }
      if (!hasHeader) {
        (tableNode.data as any).bnRemove = true;
      }
      return tableNode;
      // }
    },
    /*
     * See https://github.com/windingwind/zotero-better-notes/issues/820
     * The text content separated by non-text content (e.g. inline math)
     * inside `li`(rehype) will be converted to `paragraph`(remark),
     * which will be turned to line with \n in MD:
     * ```rehype
     * li: [text, text, inline-math, text]
     * ```
     * to
     * ```remark
     * listitem: [paragraph, inline-math, paragraph]
     * ```
     * to
     * ```md
     *  * text text
     *    inline-math
     *    text
     * ```
     */
    li: (state: State, node: any) => {
      const mNode = rehype2remarkDefaultHandlers.li(state, node) as ListItem;
      // hast-util-to-mdast v10 keeps the inline content of a bare <li>
      // (no wrapping <p> in the note HTML) in a single paragraph, so the
      // paragraph-merging below no longer sees the math node. Insert the
      // spaces around inline math here instead, to keep the exported MD
      // identical to what previous versions produced.
      // https://github.com/windingwind/zotero-better-notes/issues/1300
      if (
        mNode &&
        !node.children.some(
          (_n: any) => _n.type === "element" && _n.tagName === "p",
        )
      ) {
        for (const child of mNode.children) {
          if (child.type !== "paragraph") {
            continue;
          }
          for (let idx = 0; idx < child.children.length; idx++) {
            // @ts-ignore inlineMath is not in mdast
            if (child.children[idx].type === "inlineMath") {
              child.children.splice(idx + 1, 0, {
                type: "text",
                value: " ",
              });
              child.children.splice(idx, 0, { type: "text", value: " " });
              idx += 2;
            }
          }
        }
      }
      // If no more than 1 children, skip
      if (!mNode || mNode.children.length < 2) {
        return mNode;
      }
      const children: any[] = [];
      const paragraphNodes = ["list", "code", "math", "table"];
      // Merge none-list nodes inside li into the previous paragraph node to avoid line break
      while (mNode.children.length > 0) {
        const current = mNode.children.shift();
        let cached = children[children.length - 1];
        // https://github.com/windingwind/zotero-better-notes/issues/1207
        // Create a new paragraph node
        if (cached?.type !== "paragraph") {
          cached = {
            type: "paragraph",
            children: [],
          };
          children.push(cached);
        }
        if (current?.type === "paragraph") {
          cached.children.push(...current.children);
        }
        // https://github.com/windingwind/zotero-better-notes/issues/1300
        // @ts-ignore inlineMath is not in mdast
        else if (current?.type === "inlineMath") {
          cached.children.push({
            type: "text",
            value: " ",
          });
          cached.children.push(current);
          cached.children.push({
            type: "text",
            value: " ",
          });
        } else if (current?.type && !paragraphNodes.includes(current?.type)) {
          cached.children.push(current);
        } else {
          children.push(current);
        }
      }
      mNode.children.push(...children);
      return mNode;
    },
    wrapper: (state: State, node: any) => {
      return patch(state, node, { type: "wrapper", value: toText(node) });
    },
    wrapperleft: (state: State, node: any) => {
      return patch(state, node, {
        type: "wrapperleft",
        value: toText(node),
      });
    },
    wrapperright: (state: State, node: any) => {
      return patch(state, node, {
        type: "wrapperright",
        value: toText(node),
      });
    },
    zhighlight: (state: State, node: any) => {
      return patch(state, node, {
        type: "zhighlight",
        value: toHtml(node),
      });
    },
    zcitation: (state: State, node: any) => {
      return patch(state, node, { type: "zcitation", value: toHtml(node) });
    },
    znotelink: (state: State, node: any) => {
      return patch(state, node, { type: "znotelink", value: toHtml(node) });
    },
    zimage: (state: State, node: any) => {
      return patch(state, node, { type: "zimage", value: toHtml(node) });
    },
  },
});

async function rehype2remark(rehype: HRoot) {
  return await rehype2remarkProcessor.run(rehype as any);
}

const remark2mdHandlers = {
  code: (node: { value: string }) => {
    return "```\n" + node.value + "\n```";
  },
  u: (node: { value: string }) => {
    return "<u>" + node.value + "</u>";
  },
  sub: (node: { value: string }) => {
    return "<sub>" + node.value + "</sub>";
  },
  sup: (node: { value: string }) => {
    return "<sup>" + node.value + "</sup>";
  },
  inlineMath: (node: { value: string }) => {
    return "$" + node.value + "$";
  },
  styleTable: (node: { value: any }) => {
    return node.value;
  },
  wrapper: (node: { value: string }) => {
    return "\n<!-- " + node.value + " -->\n";
  },
  wrapperleft: (node: { value: string }) => {
    return "<!-- " + node.value + " -->\n";
  },
  wrapperright: (node: { value: string }) => {
    return "\n<!-- " + node.value + " -->";
  },
  zhighlight: (node: { value: string }) => {
    return node.value.replace(/(^<zhighlight>|<\/zhighlight>$)/g, "");
  },
  zcitation: (node: { value: string }) => {
    return node.value.replace(/(^<zcitation>|<\/zcitation>$)/g, "");
  },
  znotelink: (node: { value: string }) => {
    return node.value.replace(/(^<znotelink>|<\/znotelink>$)/g, "");
  },
  zimage: (node: { value: string }) => {
    return node.value.replace(/(^<zimage>|<\/zimage>$)/g, "");
  },
};

const gfmTableExtension = gfmTableToMarkdown();

const remark2mdTableHandler = (node: any) => {
  // table must use same handlers as rest of pipeline
  const txt = toMarkdown(node, {
    extensions: [gfmTableExtension],
    // Use the same handlers as the rest of the pipeline
    handlers: remark2mdHandlers,
  });

  if (node.data?.bnRemove) {
    const lines = txt.split("\n");
    // Replace the first line cells from `|{multiple spaces}|{multiple spaces}|...` to `| <!-- --> | <!-- --> |...`
    lines[0] = lines[0].replace(/(\| +)+/g, (s) => {
      return s.replace(/ +/g, " <!-- --> ");
    });
    return lines.join("\n");
  }
  return txt;
};

const remark2mdProcessor = unified()
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkStringify, {
    // mdast-util-to-markdown v2 changed the default to "one"; keep the
    // old output format so synced MD files do not change
    listItemIndent: "tab",
    // Prevent recursive call
    handlers: Object.assign({}, remark2mdHandlers, {
      table: remark2mdTableHandler,
    }),
  } as any);

function remark2md(remark: MRoot) {
  return String(remark2mdProcessor.stringify(remark as any));
}

const remark2latexProcessor = unified()
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkStringify, {
    listItemIndent: "tab",
    handlers: {
      text: (node: { value: string }) => {
        return node.value;
      },
    },
  } as any);

function remark2latex(remark: MRoot) {
  return String(remark2latexProcessor.stringify(remark as any));
}

const md2remarkProcessor = unified()
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkParse);

// Either a fenced code block, or `$$...$$` from the start to the end of a line
const mdMathBlockRegex =
  /^[ \t>]*(?:(?:[-*+]|\d+[.)])[ \t]+)*(`{3,}|~{3,})[^`\n]*$[\s\S]*?(?:^[ \t>]*\1[`~]*[ \t]*$|$(?![\s\S]))|^((?:[ \t]*>)*[ \t]*)\$\$(?!\$)([^$]*(?:\$[^$]+)*)\$\$[ \t]*$/gm;

/*
 * remark-math only accepts `$$` alone on their lines around a multi-line
 * formula. If there is TeX next to them, as in
 *   $$\begin{aligned}
 *   x
 *   \end{aligned}$$
 * the first line is lost and the formula continues to the end of the note.
 * Move such `$$` to their own lines.
 */
function separateMathFences(str: string) {
  return str.replace(
    mdMathBlockRegex,
    (block: string, _codeFence, indent: string, tex?: string) => {
      const lines = tex?.split("\n") ?? [];
      const isEmpty = (line: string) => /^[\s>]*$/.test(line);
      if (
        // Code, or a formula in one line (see splitDisplayMath)
        lines.length < 2 ||
        // Not a formula: it has an empty line, or it leaves the block quote
        lines.slice(1, -1).some(isEmpty) ||
        (indent.includes(">") &&
          !lines.slice(1).every((line) => /^\s*>/.test(line)))
      ) {
        return block;
      }
      const open = isEmpty(lines[0]) ? "" : `\n${indent}`;
      const close = isEmpty(lines[lines.length - 1]) ? "" : `\n${indent}`;
      return `${indent}$$${open}${tex}${close}$$`;
    },
  );
}

/*
 * remark-math parses `$$x$$` in one line as inline math. If there is nothing
 * else in the line, it is a display formula: move it out of the paragraph.
 * https://github.com/windingwind/zotero-better-notes/issues/1641
 */
function splitDisplayMath(remark: MRoot, str: string) {
  visit(remark, "paragraph", (node, index, parent) => {
    const nodes = node.children;
    const isDisplayMath = (child: any, idx: number) => {
      const prev = nodes[idx - 1];
      const next = nodes[idx + 1];
      return (
        child.type === "inlineMath" &&
        str.startsWith("$$", child.position.start.offset) &&
        (!prev ||
          prev.type === "break" ||
          (prev.type === "text" && /\n$/.test(prev.value))) &&
        (!next ||
          next.type === "break" ||
          (next.type === "text" && /^\r?\n/.test(next.value)))
      );
    };
    // Look at the untouched siblings first, the texts are trimmed below
    const isDisplay = nodes.map(isDisplayMath);
    if (!parent || !isDisplay.includes(true)) {
      return;
    }

    const blocks: any[] = [];
    let inline: PhrasingContent[] = [];
    const endParagraph = () => {
      // The line breaks around the formula are not needed anymore
      const first = inline[0];
      if (blocks.length && first?.type === "text") {
        first.value = first.value.replace(/^\r?\n/, "");
      }
      const last = inline[inline.length - 1];
      if (last?.type === "text") {
        last.value = last.value.replace(/\r?\n$/, "");
      }
      inline = inline.filter(
        (child) =>
          !(child.type === "text" && !child.value) &&
          !(child.type === "break" && (child === first || child === last)),
      );
      if (inline.length) {
        blocks.push({ type: "paragraph", children: inline });
      }
      inline = [];
    };
    nodes.forEach((child: any, idx) => {
      if (!isDisplay[idx]) {
        inline.push(child);
        return;
      }
      endParagraph();
      // The same node as remark-math creates for a display formula
      blocks.push({
        type: "math",
        value: child.value,
        data: {
          hName: "pre",
          hChildren: [h("code.language-math.math-display", child.value)],
        },
      });
    });
    endParagraph();
    parent.children.splice(index!, 1, ...blocks);
    return index! + blocks.length;
  });
}

function md2remark(str: string) {
  // Parse Obsidian-style image ![[xxx.png]]
  // Encode spaces in link, otherwise it cannot be parsed to image node
  str = str
    .replace(/!\[\[(.*)\]\]/g, (s: string) => `![](${s.slice(3, -2)})`)
    .replace(
      /!\[(.*)\]\((.*)\)/g,
      (match, altText, imageURL) =>
        `![${altText}](${encodeURI(decodeURI(imageURL))})`,
    );
  str = separateMathFences(str);
  const remark = md2remarkProcessor.parse(str);
  splitDisplayMath(remark, str);
  // visit(
  //   remark,
  //   (_n) => _n.type === "image",
  //   (_n: any) => {
  //     _n.type = "html";
  //     _n.value = toHtml(
  //       h("img", {
  //         src: _n.url,
  //       })
  //     );
  //   }
  // );
  return remark;
}

const remark2rehypeProcessor = unified().use(remarkRehype, {
  allowDangerousHtml: true,
  // handlers: {
  //   code: (h, node) => {
  //     return h(node, "pre", [h(node, "text", node.value)]);
  //   },
  // },
});

async function remark2rehype(remark: any) {
  const rehype = await remark2rehypeProcessor.run(remark);

  // remark-math v6 (mdast-util-math v3) emits math as
  // `<code class="language-math math-inline">` and
  // `<pre><code class="language-math math-display">`. Restore the flat
  // `<span class="math-inline/math-display">` shape that rehype2note expects,
  // otherwise the code-block visitor there consumes display math.
  visit(
    rehype,
    (node: any) =>
      node.type === "element" &&
      node.tagName === "pre" &&
      (node.children?.[0] as any)?.properties?.className?.includes(
        "math-display",
      ),
    (node: any) => {
      const code = node.children[0];
      node.tagName = "span";
      node.properties = { className: ["math-display"] };
      node.children = code.children;
    },
  );
  visit(
    rehype,
    (node: any) =>
      node.type === "element" &&
      node.tagName === "code" &&
      node.properties?.className?.includes("math-inline"),
    (node: any) => {
      node.tagName = "span";
      node.properties = { className: ["math-inline"] };
    },
  );

  return rehype;
}

const rehype2noteProcessor = unified().use(rehypeStringify, {
  allowDangerousCharacters: true,
  allowDangerousHtml: true,
});

function rehype2note(rehype: HRoot) {
  // Del node
  visit(
    rehype,
    (node: any) => node.type === "element" && (node as any).tagName === "del",
    (node: any) => {
      node.tagName = "span";
      node.properties.style = "text-decoration: line-through";
    },
  );

  // Code node
  visitParents(
    rehype,
    (node: any) => node.type === "element" && (node as any).tagName === "code",
    (node: any, ancestors) => {
      const parent = ancestors.length
        ? ancestors[ancestors.length - 1]
        : undefined;
      if (parent?.type == "element" && parent?.tagName === "pre") {
        node.value = toText(node, { whitespace: "pre-wrap" });
        // Remove \n at the end of code block, which is redundant
        if (node.value.endsWith("\n")) {
          node.value = node.value.slice(0, -1);
        }
        node.type = "text";
      }
    },
  );

  // Table node with style
  visit(
    rehype,
    (node: any) => node.type === "element" && (node as any).tagName === "table",
    (node: any) => {
      let hasStyle = false;
      let hasHeader = false;
      visit(
        node,
        (_n: any) =>
          _n.type === "element" &&
          ["tr", "td", "th"].includes((_n as any).tagName),
        (node: any) => {
          if (node.properties.style) {
            hasStyle = true;
          }
          if (
            !hasHeader &&
            node.tagName === "th" &&
            node.children[0]?.value !== "<!-- -->"
          ) {
            hasHeader = true;
          }
        },
      );
      if (hasStyle) {
        node.value = toHtml(node, { allowDangerousHtml: true }).replace(
          /[\r\n]/g,
          "",
        );
        node.children = [];
        node.type = "raw";
      }
      if (!hasHeader) {
        const index = node.children.findIndex(
          (_n: any) => _n.tagName === "thead",
        );
        // Remove children before thead
        if (index > -1) {
          node.children = node.children.slice(index + 1);
        }
      }
    },
  );

  // Convert thead to tbody
  visit(
    rehype,
    (node: any) => node.type === "element" && (node as any).tagName === "thead",
    (node: any) => {
      node.value = toHtml(node, { allowDangerousHtml: true }).slice(7, -8);
      node.children = [];
      node.type = "raw";
    },
  );

  // Wrap lines in list with <span> (for diff)
  visitParents(rehype, "text", (node: any, ancestors) => {
    const parent = ancestors.length
      ? ancestors[ancestors.length - 1]
      : undefined;
    if (
      parent?.type == "element" &&
      ["li", "td"].includes(parent?.tagName) &&
      node.value.replace(/[\r\n]/g, "")
    ) {
      node.type = "element";
      node.tagName = "span";
      node.children = [
        { type: "text", value: node.value.replace(/[\r\n]/g, "") },
      ];
      node.value = undefined;
    }
  });

  // No empty breakline text node in list (for diff)
  visit(
    rehype,
    (node: any) =>
      node.type === "element" &&
      ((node as any).tagName === "li" || (node as any).tagName === "td"),
    (node: any) => {
      // Only drop line-break-only text nodes. Other types must be kept:
      // inline HTML (e.g. citations) is still a `raw` node here. See #1597
      node.children = node.children.filter(
        (_n: { type: string; value: string }) =>
          _n.type !== "text" || _n.value.replace(/[\r\n]/g, ""),
      );

      // https://github.com/windingwind/zotero-better-notes/issues/1300
      // For all math-inline node in list, remove 1 space from its sibling text node
      if (node.tagName === "li") {
        for (const p of node.children) {
          if (!p.children) {
            continue;
          }
          for (let idx = 0; idx < p.children.length; idx++) {
            const _n = p.children[idx];
            if (_n.properties?.className?.includes("math-inline")) {
              if (idx > 0) {
                const prev = p.children[idx - 1];
                if (prev.type === "text" && prev.value.endsWith(" ")) {
                  prev.value = prev.value.slice(0, -1);
                }
              }
              if (idx < p.children.length - 1) {
                const next = p.children[idx + 1];
                if (next.type === "text" && next.value.startsWith(" ")) {
                  next.value = next.value.slice(1);
                }
              }
            }
          }
        }
      }
    },
  );

  // Math node
  visit(
    rehype,
    (node: any) =>
      node.type === "element" &&
      ((node as any).properties?.className?.includes("math-inline") ||
        (node as any).properties?.className?.includes("math-display")),
    (node: any) => {
      if (node.properties.className.includes("math-inline")) {
        node.children = [
          { type: "text", value: "$" },
          ...node.children,
          { type: "text", value: "$" },
        ];
      } else if (node.properties.className.includes("math-display")) {
        node.children = [
          { type: "text", value: "$$" },
          ...node.children,
          { type: "text", value: "$$" },
        ];
        node.tagName = "pre";
      }
      node.properties.className = "math";
    },
  );

  // Ignore link rel attribute, which exists in note
  visit(
    rehype,
    (node: any) => node.type === "element" && (node as any).tagName === "a",
    (node: any) => {
      node.properties.rel = undefined;
    },
  );

  // Ignore empty lines, as they are not parsed to md
  const tempChildren: RootContent[] = [];
  const isEmptyNode = (_n: Nodes) =>
    (_n.type === "text" && !_n.value.trim()) ||
    (_n.type === "element" &&
      _n.tagName === "p" &&
      !_n.children.length &&
      !toText(_n).trim());
  for (const child of rehype.children) {
    if (
      tempChildren.length &&
      isEmptyNode(tempChildren[tempChildren.length - 1] as Nodes) &&
      isEmptyNode(child as Nodes)
    ) {
      continue;
    }
    tempChildren.push(child);
  }

  rehype.children = tempChildren;

  return rehype2noteProcessor.stringify(rehype as any);
}

function content2diff(oldStr: string, newStr: string) {
  const diff = diffChars(oldStr, newStr);
  if (!diff) return [];
  return diff;
}

async function md2html(md: string) {
  const remark = md2remark(md);
  const rehype = await remark2rehype(remark);
  const html = rehype2note(rehype as HRoot);
  const parsedHTML = await parseKatexHTML(html);
  return parsedHTML;
}

/*
 * Fused pipelines. Each worker call structured-clones its arguments and
 * return value, so for stages with no main-thread work in between, running
 * the whole chain in a single call avoids cloning the intermediate trees
 * back and forth (which costs about as much as a conversion stage itself
 * for large notes).
 */

async function rehype2md(rehype: HRoot) {
  const remark = await rehype2remark(rehype);
  if (!remark) {
    throw new Error("Parsing Error: Rehype2Remark");
  }
  return remark2md(remark as MRoot);
}

async function rehype2latex(rehype: HRoot) {
  const remark = await rehype2remark(rehype);
  if (!remark) {
    throw new Error("Parsing Error: Rehype2Remark");
  }
  return remark2latex(remark as MRoot);
}

async function html2md(html: string) {
  return await rehype2md(note2rehype(html) as HRoot);
}

// md -> normalized note rehype tree (the input for the M2N node processors)
async function md2rehype(md: string) {
  const remark = md2remark(md);
  const rehype = await remark2rehype(remark);
  const note = rehype2note(rehype as HRoot);
  return note2rehype(note);
}

async function parseKatexHTML(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  // https://github.com/windingwind/zotero-better-notes/issues/1356
  doc
    .querySelectorAll("span.katex, span.katex-display")
    .forEach((katexSpan) => {
      // Look for the annotation element that holds the original TeX code.
      const annotation = katexSpan.querySelector(
        'annotation[encoding="application/x-tex"]',
      );
      if (annotation) {
        const isBlock = !!katexSpan.querySelector("math[display=block]");

        let container: HTMLElement;

        if (isBlock) {
          container = doc.createElement("pre");
          container.innerHTML = `$$${annotation.textContent}$$`;
        } else {
          container = doc.createElement("span");
          container.innerHTML = `$${annotation.textContent}$`;
        }
        container.classList.add("math");
        // Replace the entire KaTeX span with the inline math string.
        katexSpan.parentNode?.replaceChild(container, katexSpan);
      }
    });
  // linkedom does not support doc.body.innerHTML
  // @ts-ignore
  return globalThis._fakeDOM ? doc.toString() : doc.body.innerHTML;
}
