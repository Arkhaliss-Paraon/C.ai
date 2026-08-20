import * as math from "mathjs";
import { CriticalPoint } from "../types";

// Preprocess mathematical syntax to make it friendly for mathjs
export function preprocessExpression(expr: string): string {
  if (!expr) return "";
  let clean = expr.trim();

  // Strip leading "y =" or "f(x) ="
  clean = clean.replace(/^y\s*=\s*/i, "");
  clean = clean.replace(/^f\(x\)\s*=\s*/i, "");
  clean = clean.replace(/^g\(x\)\s*=\s*/i, "");

  // Replace common math notation
  clean = clean.replace(/(\d+)\s*\/\s*(\d+)/g, "($1/$2)");
  clean = clean.replace(/π/g, "pi");
  clean = clean.replace(/θ/g, "x");
  clean = clean.replace(/√\(([^)]+)\)/g, "sqrt($1)");
  clean = clean.replace(/√([a-zA-Z0-9]+)/g, "sqrt($1)");

  // ln(x) -> log(x)
  clean = clean.replace(/\bln\(/gi, "log(");

  // e^x -> exp(x)
  clean = clean.replace(/\be\^([a-zA-Z0-9]+|\([^)]+\))/gi, "exp($1)");

  // Handle implicit multiplication like 2x, 4sin(x), (x+1)(x-1), x(x+2)
  // Number followed by variable/function
  clean = clean.replace(/(\d+)\s*([a-zA-Z(])/g, "$1 * $2");

  // ) followed by ( or variable/number
  clean = clean.replace(/\)\s*(\()/g, ") * $1");
  clean = clean.replace(/\)\s*([a-zA-Z0-9])/g, ") * $1");

  // variable followed by (
  clean = clean.replace(/\b(x)\s*(\()/gi, "$1 * $2");

  // Fix doubled multiplication
  clean = clean.replace(/\*\s*\*/g, "^"); // handle ** as exponent
  clean = clean.replace(/\*\s*\*/g, "^");

  return clean;
}

// Compile expression safely
export function compileFunction(expression: string) {
  try {
    const cleanExpr = preprocessExpression(expression);
    const compiled = math.compile(cleanExpr);
    return {
      compiled,
      error: null,
      cleanExpr,
    };
  } catch (err: any) {
    return {
      compiled: null,
      error: err.message || "Invalid mathematical expression",
      cleanExpr: expression,
    };
  }
}

// Safe evaluation of f(x) with slider parameters
export function evaluateFunction(
  compiled: math.EvalFunction | null,
  x: number,
  params: Record<string, number> = {}
): number | null {
  if (!compiled) return null;
  try {
    const scope = {
      x,
      e: Math.E,
      pi: Math.PI,
      ...params,
    };
    const res = compiled.evaluate(scope);
    if (typeof res === "number" && !isNaN(res) && isFinite(res)) {
      return res;
    }
    return null;
  } catch {
    return null;
  }
}

// Calculate numerical derivative f'(x)
export function evaluateDerivative(
  compiled: math.EvalFunction | null,
  x: number,
  params: Record<string, number> = {},
  h: number = 0.0001
): number | null {
  const yPlus = evaluateFunction(compiled, x + h, params);
  const yMinus = evaluateFunction(compiled, x - h, params);
  if (yPlus === null || yMinus === null) return null;
  return (yPlus - yMinus) / (2 * h);
}

// Calculate numerical second derivative f''(x)
export function evaluateSecondDerivative(
  compiled: math.EvalFunction | null,
  x: number,
  params: Record<string, number> = {},
  h: number = 0.0001
): number | null {
  const yPlus = evaluateFunction(compiled, x + h, params);
  const yMid = evaluateFunction(compiled, x, params);
  const yMinus = evaluateFunction(compiled, x - h, params);
  if (yPlus === null || yMid === null || yMinus === null) return null;
  return (yPlus - 2 * yMid + yMinus) / (h * h);
}

// Definite integral using Simpson's 1/3 rule
export function evaluateDefiniteIntegral(
  compiled: math.EvalFunction | null,
  a: number,
  b: number,
  params: Record<string, number> = {},
  n: number = 200
): { area: number; steps: number } {
  if (!compiled) return { area: 0, steps: 0 };
  if (a === b) return { area: 0, steps: 0 };

  const start = Math.min(a, b);
  const end = Math.max(a, b);
  const h = (end - start) / n;

  let sum = 0;
  const y0 = evaluateFunction(compiled, start, params) || 0;
  const yn = evaluateFunction(compiled, end, params) || 0;
  sum += y0 + yn;

  for (let i = 1; i < n; i++) {
    const x = start + i * h;
    const y = evaluateFunction(compiled, x, params);
    if (y !== null) {
      sum += (i % 2 === 1 ? 4 : 2) * y;
    }
  }

  const result = (h / 3) * sum;
  return {
    area: a > b ? -result : result,
    steps: n,
  };
}

// Detect critical points: roots, extrema, intercepts, and asymptotes in the visible range
export function findCriticalPoints(
  compiled: math.EvalFunction | null,
  functionId: string,
  color: string,
  xMin: number,
  xMax: number,
  params: Record<string, number> = {},
  samples: number = 400
): CriticalPoint[] {
  if (!compiled) return [];
  const points: CriticalPoint[] = [];
  const dx = (xMax - xMin) / samples;

  // 1. Y-intercept: x = 0 (if in range)
  if (xMin <= 0 && xMax >= 0) {
    const y0 = evaluateFunction(compiled, 0, params);
    if (y0 !== null && Math.abs(y0) < 1e5) {
      points.push({
        x: 0,
        y: Number(y0.toFixed(4)),
        type: "y-intercept",
        label: `Y-Int: (0, ${y0.toFixed(3)})`,
        functionId,
        color,
      });
    }
  }

  let prevX = xMin;
  let prevY = evaluateFunction(compiled, prevX, params);
  let prevDeriv = evaluateDerivative(compiled, prevX, params);

  for (let i = 1; i <= samples; i++) {
    const currX = xMin + i * dx;
    const currY = evaluateFunction(compiled, currX, params);
    const currDeriv = evaluateDerivative(compiled, currX, params);

    // Root detection (Sign change of y)
    if (prevY !== null && currY !== null) {
      // Check if not an asymptote jump
      if (Math.abs(currY - prevY) < 100 && prevY * currY <= 0) {
        // Refine root with bisection
        let low = prevX;
        let high = currX;
        let rootX = (low + high) / 2;
        for (let iter = 0; iter < 12; iter++) {
          const mid = (low + high) / 2;
          const yMid = evaluateFunction(compiled, mid, params);
          if (yMid === null || Math.abs(yMid) < 1e-6) {
            rootX = mid;
            break;
          }
          const yLow = evaluateFunction(compiled, low, params);
          if (yLow !== null && yLow * yMid <= 0) {
            high = mid;
          } else {
            low = mid;
          }
          rootX = mid;
        }

        const exactY = evaluateFunction(compiled, rootX, params) || 0;
        // Avoid duplicate roots close to each other
        if (!points.some((p) => Math.abs(p.x - rootX) < 0.05 && p.type === "root")) {
          points.push({
            x: Number(rootX.toFixed(4)),
            y: Number(exactY.toFixed(4)),
            type: "root",
            label: `Root: (${rootX.toFixed(3)}, 0)`,
            functionId,
            color,
          });
        }
      }
    }

    // Extrema detection (Sign change of derivative f'(x))
    if (prevDeriv !== null && currDeriv !== null && Math.abs(prevDeriv) < 500 && Math.abs(currDeriv) < 500) {
      if (prevDeriv * currDeriv <= 0) {
        // Turning point
        const midX = (prevX + currX) / 2;
        const midY = evaluateFunction(compiled, midX, params);
        const secondDeriv = evaluateSecondDerivative(compiled, midX, params);

        if (midY !== null && Math.abs(midY) < 1e5) {
          const isMax = secondDeriv !== null ? secondDeriv < 0 : prevDeriv > 0;
          const type = isMax ? "local-max" : "local-min";
          const label = isMax ? `Max: (${midX.toFixed(3)}, ${midY.toFixed(3)})` : `Min: (${midX.toFixed(3)}, ${midY.toFixed(3)})`;

          if (!points.some((p) => Math.abs(p.x - midX) < 0.08 && (p.type === "local-max" || p.type === "local-min"))) {
            points.push({
              x: Number(midX.toFixed(4)),
              y: Number(midY.toFixed(4)),
              type,
              label,
              functionId,
              color,
            });
          }
        }
      }
    }

    prevX = currX;
    prevY = currY;
    prevDeriv = currDeriv;
  }

  return points;
}

// Preset Library of Fascinating Curves & Functions
export interface PresetCategory {
  name: "Algebra" | "Calculus" | "Trigonometry" | "Physics" | "Geometry" | "Art & Curves" | "Custom";
  items: {
    title: string;
    expression: string;
    description: string;
    tags: string[];
    latex: string;
  }[];
}

export const PRESET_LIBRARY: PresetCategory[] = [
  {
    name: "Algebra",
    items: [
      {
        title: "Quadratic Parabola (Vertex Form)",
        expression: "(x - 2)^2 - 4",
        description: "Classic parabola with roots at x = 0 and x = 4, vertex at (2, -4).",
        tags: ["Parabola", "Roots", "Extrema"],
        latex: "f(x) = (x - 2)^2 - 4",
      },
      {
        title: "Cubic Polynomial with 3 Real Roots",
        expression: "x^3 - 3*x^2 - x + 3",
        description: "Factors to (x - 3)(x - 1)(x + 1), featuring two turning points and an inflection point at x = 1.",
        tags: ["Cubic", "Roots", "Inflection"],
        latex: "f(x) = x^3 - 3x^2 - x + 3",
      },
      {
        title: "Rational Function with Asymptotes",
        expression: "(x^2 - 1) / (x^2 - 4)",
        description: "Vertical asymptotes at x = ±2 and horizontal asymptote at y = 1.",
        tags: ["Rational", "Asymptotes", "Poles"],
        latex: "f(x) = \\frac{x^2 - 1}{x^2 - 4}",
      },
      {
        title: "Absolute Value Wave",
        expression: "abs(x^2 - 4) - 2",
        description: "Sharp cusps where the inner polynomial hits zero.",
        tags: ["Absolute Value", "Cusps"],
        latex: "f(x) = |x^2 - 4| - 2",
      },
    ],
  },
  {
    name: "Calculus",
    items: [
      {
        title: "Damped Harmonic Oscillation",
        expression: "exp(-0.2*x) * cos(3*x)",
        description: "Represents mechanical or electronic damped vibrations over time.",
        tags: ["Calculus", "Physics", "Exponential", "Decay"],
        latex: "f(x) = e^{-0.2x} \\cos(3x)",
      },
      {
        title: "Gaussian Normal Distribution (Bell Curve)",
        expression: "exp(-x^2 / 2) / sqrt(2 * pi)",
        description: "Standard normal distribution curve with area equal to 1.",
        tags: ["Statistics", "Gaussian", "Integration"],
        latex: "f(x) = \\frac{1}{\\sqrt{2\\pi}} e^{-x^2 / 2}",
      },
      {
        title: "Sigmoid / Logistic Curve",
        expression: "1 / (1 + exp(-x))",
        description: "Classic S-curve used in biology, neural networks, and growth models.",
        tags: ["Logistic", "Sigmoid", "AI"],
        latex: "f(x) = \\frac{1}{1 + e^{-x}}",
      },
      {
        title: "Runge's Phenomenon Function",
        expression: "1 / (1 + 25 * x^2)",
        description: "Famous test function showing polynomial interpolation oscillation challenges.",
        tags: ["Numerical", "Runge", "Calculus"],
        latex: "f(x) = \\frac{1}{1 + 25x^2}",
      },
    ],
  },
  {
    name: "Trigonometry",
    items: [
      {
        title: "Harmonic Beat Wave",
        expression: "sin(4*x) + sin(4.5*x)",
        description: "Acoustic beating phenomenon caused by two slightly different frequencies.",
        tags: ["Beats", "Trig", "Waves"],
        latex: "f(x) = \\sin(4x) + \\sin(4.5x)",
      },
      {
        title: "Trigonometric Tangent with Periodic Asymptotes",
        expression: "tan(x)",
        description: "Periodic function with vertical asymptotes at x = π/2 + kπ.",
        tags: ["Tangent", "Periodicity", "Asymptotes"],
        latex: "f(x) = \\tan(x)",
      },
      {
        title: "Wave Packet (Sinc Function)",
        expression: "sin(pi * x) / (pi * x)",
        description: "Normalized sinc function fundamental in Fourier analysis and signal processing.",
        tags: ["Sinc", "Fourier", "Signal"],
        latex: "f(x) = \\frac{\\sin(\\pi x)}{\\pi x}",
      },
    ],
  },
  {
    name: "Art & Curves",
    items: [
      {
        title: "Witch of Agnesi",
        expression: "8 / (x^2 + 4)",
        description: "Famous geometric curve studied by Maria Gaetana Agnesi in 1748.",
        tags: ["Historic", "Geometry", "Agnesi"],
        latex: "f(x) = \\frac{8}{x^2 + 4}",
      },
      {
        title: "Rippling Water Droplet",
        expression: "cos(x^2) / (1 + 0.1 * x^2)",
        description: "Chirp-like ripples decaying outward from the origin.",
        tags: ["Art", "Ripples", "Chirp"],
        latex: "f(x) = \\frac{\\cos(x^2)}{1 + 0.1x^2}",
      },
      {
        title: "Staircase Modulo Stairway",
        expression: "x - floor(x)",
        description: "Sawtooth wave showing periodic discontinuous steps.",
        tags: ["Discontinuous", "Floor", "Sawtooth"],
        latex: "f(x) = x - \\lfloor x \\rfloor",
      },
    ],
  },
];

// Convert math string expression into clean standard LaTeX for textbook rendering
export function expressionToLaTeX(expr: string): string {
  if (!expr || !expr.trim()) return "";
  const clean = preprocessExpression(expr);
  try {
    const parsed = math.parse(clean);
    return parsed.toTex({
      parenthesis: "auto",
      implicit: "hide",
    });
  } catch {
    // Fallback heuristic formatting if expression is in intermediate typing state
    let raw = expr.trim();
    // remove leading f(x)= or y=
    raw = raw.replace(/^y\s*=\s*/i, "");
    raw = raw.replace(/^f\(x\)\s*=\s*/i, "");
    raw = raw.replace(/\*/g, " \\cdot ");
    raw = raw.replace(/\^([0-9a-zA-Z]+|\([^)]+\))/g, "^{$1}");
    raw = raw.replace(/sqrt\(([^)]+)\)/g, "\\sqrt{$1}");
    raw = raw.replace(/sin\(([^)]+)\)/g, "\\sin($1)");
    raw = raw.replace(/cos\(([^)]+)\)/g, "\\cos($1)");
    raw = raw.replace(/tan\(([^)]+)\)/g, "\\tan($1)");
    raw = raw.replace(/ln\(([^)]+)\)/g, "\\ln($1)");
    raw = raw.replace(/log\(([^)]+)\)/g, "\\log($1)");
    raw = raw.replace(/\bpi\b/g, "\\pi");
    return raw;
  }
}
