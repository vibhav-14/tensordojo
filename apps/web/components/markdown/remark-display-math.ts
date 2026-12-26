/** The parts of a Markdown syntax tree this plugin reads and writes. */
interface Node {
  type: string;
  children?: Node[];
  position?: { start: { offset?: number } };
  data?: { hProperties?: Record<string, unknown> };
}

/**
 * Shows `$$...$$` alone in its paragraph as display maths. remark-math does so only when the
 * dollars stand on lines of their own, and reads the one-line form as inline maths: small,
 * and too wide for a phone, since inline maths cannot scroll. Runs after remark-math.
 */
export function remarkDisplayMath() {
  return (tree: Node, file: { value: unknown }) => {
    const source = String(file.value);
    const visit = (node: Node) => {
      const only = node.type === "paragraph" && node.children?.length === 1 && node.children[0];
      if (only && only.type === "inlineMath") {
        const start = only.position?.start.offset;
        if (start !== undefined && source.startsWith("$$", start)) {
          only.data = {
            ...only.data,
            // What rehype-katex looks for.
            hProperties: { className: ["language-math", "math-display"] },
          };
        }
        return;
      }
      node.children?.forEach(visit);
    };
    visit(tree);
  };
}
