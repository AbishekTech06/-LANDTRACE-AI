import { Fragment, type ReactNode } from "react";

function renderInline(text: string): ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length >= 2) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-[#071D16] border border-[#D4AF37]/30 font-mono text-[12px] text-[#F5D77A] break-words"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length >= 4) {
      return (
        <strong key={i} className="font-semibold text-[#F8FAF5]">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("*") && tok.endsWith("*") && tok.length >= 2) {
      return (
        <em key={i} className="italic text-[#A7B8AC]">
          {tok.slice(1, -1)}
        </em>
      );
    }
    return <Fragment key={i}>{tok}</Fragment>;
  });
}

function isTableRow(line: string): boolean {
  const t = line.trim();
  return t.startsWith("|") && t.endsWith("|") && t.includes("|");
}

function isSeparatorRow(line: string): boolean {
  return /^\|(?:\s*:?-+:?\s*\|)+$/.test(line.trim());
}

function splitTableCells(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split("|")
    .map((c) => c.trim());
}

export function MarkdownRenderer({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let idx = 0;

  while (idx < lines.length) {
    const line = lines[idx];
    const trimmed = line.trim();

    if (!trimmed) {
      idx += 1;
      continue;
    }

    // Fenced code blocks
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      idx += 1;
      while (idx < lines.length && !lines[idx].trim().startsWith("```")) {
        codeLines.push(lines[idx]);
        idx += 1;
      }
      idx += 1;
      blocks.push(
        <div
          key={`code-${idx}`}
          className="my-2 rounded-xl border border-[#D4AF37]/30 bg-[#071D16] text-[#F8FAF5] overflow-hidden"
        >
          {lang ? (
            <div className="px-3 py-1 bg-[#0B2B20] border-b border-[#D4AF37]/25 text-[10px] font-mono uppercase tracking-wider text-[#F5D77A] font-semibold">
              {lang}
            </div>
          ) : null}
          <pre className="p-3 text-xs font-mono overflow-x-auto leading-relaxed m-0">
            <code>{codeLines.join("\n")}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Markdown table
    if (
      isTableRow(trimmed) &&
      idx + 1 < lines.length &&
      isSeparatorRow(lines[idx + 1])
    ) {
      const headers = splitTableCells(trimmed);
      idx += 2;
      const rows: string[][] = [];
      while (idx < lines.length && isTableRow(lines[idx])) {
        rows.push(splitTableCells(lines[idx]));
        idx += 1;
      }
      blocks.push(
        <div
          key={`tbl-${idx}`}
          className="my-2.5 w-full overflow-x-auto rounded-xl border border-[#D4AF37]/25 bg-[#071D16]"
        >
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#0B2B20] border-b border-[#D4AF37]/25 text-[#F5D77A]">
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-3 py-2 font-semibold whitespace-nowrap">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#A7B8AC]/15">
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="hover:bg-[#0B2B20]/60">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-[#F8FAF5] align-top">
                      {renderInline(r[cIdx] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${idx}`} className="my-2.5 border-[#D4AF37]/20" />);
      idx += 1;
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const body = headingMatch[2];
      const cls =
        level === 1
          ? "text-base font-bold text-[#F8FAF5] mt-2.5 mb-1"
          : level === 2
          ? "text-sm font-bold text-[#F5D77A] mt-2 mb-1"
          : "text-[13.5px] font-semibold text-[#10B981] mt-2 mb-0.5";
      blocks.push(
        <div key={`h-${idx}`} className={cls}>
          {renderInline(body)}
        </div>
      );
      idx += 1;
      continue;
    }

    // Unordered list (- or * or •)
    if (/^([-*•])\s+/.test(trimmed)) {
      const items: string[] = [];
      while (idx < lines.length && /^([-*•])\s+/.test(lines[idx].trim())) {
        items.push(lines[idx].trim().replace(/^([-*•])\s+/, ""));
        idx += 1;
      }
      blocks.push(
        <ul key={`ul-${idx}`} className="my-1.5 pl-4 space-y-1 list-disc text-[#F8FAF5]">
          {items.map((item, iIdx) => (
            <li key={iIdx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. )
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (idx < lines.length && /^\d+\.\s+/.test(lines[idx].trim())) {
        items.push(lines[idx].trim().replace(/^\d+\.\s+/, ""));
        idx += 1;
      }
      blocks.push(
        <ol key={`ol-${idx}`} className="my-1.5 pl-5 space-y-1 list-decimal text-[#F8FAF5]">
          {items.map((item, iIdx) => (
            <li key={iIdx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const paraLines: string[] = [trimmed];
    idx += 1;
    while (
      idx < lines.length &&
      lines[idx].trim() &&
      !lines[idx].trim().startsWith("#") &&
      !lines[idx].trim().startsWith("```") &&
      !/^([-*•]|\d+\.)\s+/.test(lines[idx].trim()) &&
      !isTableRow(lines[idx].trim()) &&
      !/^---+$/.test(lines[idx].trim())
    ) {
      paraLines.push(lines[idx].trim());
      idx += 1;
    }
    blocks.push(
      <p key={`p-${idx}`} className="my-1 leading-relaxed text-[#F8FAF5]">
        {renderInline(paraLines.join(" "))}
      </p>
    );
  }

  return <div className={`space-y-1 break-words text-[13.5px] leading-relaxed ${className}`}>{blocks}</div>;
}
