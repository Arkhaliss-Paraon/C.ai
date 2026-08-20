import React, { useMemo } from "react";
import katex from "katex";

interface MathMarkdownRendererProps {
  content: string;
  className?: string;
}

/**
 * Safely renders markdown text containing inline ($...$) and block ($$...$$) KaTeX math.
 * Formats headings, bullet points, bold text, and numbered steps into clean, scannable UI elements.
 */
export const MathMarkdownRenderer: React.FC<MathMarkdownRendererProps> = ({
  content,
  className = "",
}) => {
  const renderedSections = useMemo(() => {
    if (!content) return [];

    // Split by major sections (## or ###)
    const lines = content.split("\n");
    const sections: { title?: string; level: number; bodyLines: string[] }[] = [];
    let currentSection: { title?: string; level: number; bodyLines: string[] } = {
      level: 0,
      bodyLines: [],
    };

    for (const line of lines) {
      const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (headingMatch) {
        if (currentSection.title || currentSection.bodyLines.length > 0) {
          sections.push(currentSection);
        }
        currentSection = {
          title: headingMatch[2].trim(),
          level: headingMatch[1].length,
          bodyLines: [],
        };
      } else {
        currentSection.bodyLines.push(line);
      }
    }
    if (currentSection.title || currentSection.bodyLines.length > 0) {
      sections.push(currentSection);
    }

    return sections;
  }, [content]);

  // Helper to render inline text with KaTeX formulas and basic formatting
  const renderInlineMathAndText = (text: string): string => {
    if (!text) return "";

    // 1. Replace $$...$$ block math first
    let processed = text.replace(/\$\$([\s\S]+?)\$\$/g, (_match, mathExpr) => {
      try {
        return `<div class="my-2 py-1.5 px-3 bg-white/5 rounded-lg overflow-x-auto text-center font-mono select-text">${katex.renderToString(
          mathExpr.trim(),
          { displayMode: true, throwOnError: false }
        )}</div>`;
      } catch {
        return `<div class="my-1 text-blue-300 font-mono text-center">${mathExpr}</div>`;
      }
    });

    // 2. Replace $...$ inline math
    processed = processed.replace(/\$([^\$\n]+?)\$/g, (_match, mathExpr) => {
      try {
        return katex.renderToString(mathExpr.trim(), {
          displayMode: false,
          throwOnError: false,
        });
      } catch {
        return `<span class="text-blue-300 font-mono">${mathExpr}</span>`;
      }
    });

    // 3. Replace bold **text**
    processed = processed.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-white">$1</strong>');

    // 4. Replace inline code `code`
    processed = processed.replace(
      /`([^`]+)`/g,
      '<code class="px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 font-mono text-[11px] border border-blue-500/20">$1</code>'
    );

    return processed;
  };

  return (
    <div className={`space-y-4 text-xs select-text ${className}`}>
      {renderedSections.map((sec, secIdx) => (
        <div
          key={secIdx}
          className={`rounded-xl transition-all ${
            sec.title
              ? "p-3.5 bg-[#121216] border border-white/10 hover:border-white/20"
              : "p-2 bg-transparent"
          }`}
        >
          {sec.title && (
            <div className="flex items-center gap-2 mb-2 pb-2 border-b border-white/5">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
              <h3
                className={`font-bold tracking-tight text-blue-200 ${
                  sec.level === 1 ? "text-sm text-white" : "text-xs"
                }`}
                dangerouslySetInnerHTML={{
                  __html: renderInlineMathAndText(sec.title),
                }}
              />
            </div>
          )}

          <div className="space-y-1.5 text-slate-300 leading-relaxed">
            {sec.bodyLines.map((line, lineIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lineIdx} className="h-1" />;

              // List items (- or *)
              if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
                const itemContent = trimmed.slice(2);
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="text-blue-400 text-[10px] mt-1 shrink-0">●</span>
                    <span
                      className="flex-1"
                      dangerouslySetInnerHTML={{
                        __html: renderInlineMathAndText(itemContent),
                      }}
                    />
                  </div>
                );
              }

              // Numbered items (1. 2. etc)
              const numMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
              if (numMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="text-blue-400 font-mono font-bold text-[10px] mt-0.5 shrink-0 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                      {numMatch[1]}
                    </span>
                    <span
                      className="flex-1"
                      dangerouslySetInnerHTML={{
                        __html: renderInlineMathAndText(numMatch[2]),
                      }}
                    />
                  </div>
                );
              }

              // Standard text line
              return (
                <p
                  key={lineIdx}
                  dangerouslySetInnerHTML={{
                    __html: renderInlineMathAndText(line),
                  }}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
