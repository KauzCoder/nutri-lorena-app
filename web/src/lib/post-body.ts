export type PostBlock =
  | { type: "p" | "h2" | "quote"; text: string }
  | { type: "list"; items: string[] };

/**
 * Formato de texto do editor do admin (igual ao site):
 * linha em branco = novo parágrafo, "## " = subtítulo, "> " = citação, "- " = item de lista.
 */
export function parsePostBody(text: string): PostBlock[] {
  const blocks: PostBlock[] = [];
  const chunks = text.replace(/\r\n/g, "\n").split(/\n\s*\n/);
  for (const raw of chunks) {
    const chunk = raw.trim();
    if (!chunk) continue;
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.every((l) => l.startsWith("- "))) {
      blocks.push({ type: "list", items: lines.map((l) => l.slice(2).trim()) });
    } else if (lines.length === 1 && chunk.startsWith("## ")) {
      blocks.push({ type: "h2", text: chunk.slice(3).trim() });
    } else if (chunk.startsWith("> ")) {
      blocks.push({ type: "quote", text: lines.map((l) => l.replace(/^>\s?/, "")).join(" ") });
    } else {
      blocks.push({ type: "p", text: lines.join(" ") });
    }
  }
  return blocks;
}
