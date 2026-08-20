import React, { useMemo } from "react";
import katex from "katex";
import { expressionToLaTeX } from "../utils/mathEngine";

interface MathFormulaDisplayProps {
  expression: string;
  functionName?: string; // e.g. "f(x)" or "f₁(x)"
  color?: string;
  fontSize?: "sm" | "base" | "lg" | "xl";
  className?: string;
  showFunctionName?: boolean;
}

export const MathFormulaDisplay: React.FC<MathFormulaDisplayProps> = ({
  expression,
  functionName = "f(x)",
  color,
  fontSize = "base",
  className = "",
  showFunctionName = true,
}) => {
  const renderedHtml = useMemo(() => {
    if (!expression || !expression.trim()) {
      const placeholderLatex = showFunctionName ? `${functionName} = \\text{...}` : "\\text{...}";
      try {
        return katex.renderToString(placeholderLatex, {
          throwOnError: false,
          displayMode: false,
        });
      } catch {
        return `<span class="text-slate-500">${functionName} = ...</span>`;
      }
    }

    const latexBody = expressionToLaTeX(expression);
    const fullLatex = showFunctionName ? `${functionName} = ${latexBody}` : latexBody;

    try {
      return katex.renderToString(fullLatex, {
        throwOnError: false,
        displayMode: false,
      });
    } catch {
      return `<span class="font-mono text-slate-300">${showFunctionName ? `${functionName} = ` : ""}${expression}</span>`;
    }
  }, [expression, functionName, showFunctionName]);

  const sizeClass = {
    sm: "text-xs",
    base: "text-sm sm:text-base",
    lg: "text-base sm:text-lg",
    xl: "text-lg sm:text-xl",
  }[fontSize];

  return (
    <div
      className={`inline-flex items-center select-none overflow-x-auto scrollbar-none ${sizeClass} ${className}`}
      style={color ? { color } : undefined}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
};
