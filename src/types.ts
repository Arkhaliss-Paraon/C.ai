export interface ParameterSlider {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  animating?: boolean;
}

export interface FunctionItem {
  id: string;
  expression: string; // e.g. "x^2 - 4*x + 3" or "a*sin(b*x)"
  color: string;
  visible: boolean;
  lineWidth: number;
  isSelected?: boolean;
  label?: string;
  domain?: [number, number]; // custom domain clamp [min, max]
  showDerivative?: boolean;
  showIntegral?: boolean;
  integralFrom?: number;
  integralTo?: number;
  showTangent?: boolean;
  tangentAtX?: number;
  error?: string;
}

export interface CriticalPoint {
  x: number;
  y: number;
  type: "root" | "y-intercept" | "local-max" | "local-min" | "inflection" | "asymptote" | "discontinuity";
  label: string;
  functionId: string;
  color: string;
}

export interface CartesianViewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface SavedEquation {
  id: string;
  title: string;
  expression: string;
  latex?: string;
  description?: string;
  tags: string[];
  createdAt: number;
  color: string;
  category?: "Algebra" | "Calculus" | "Trigonometry" | "Physics" | "Geometry" | "Art & Curves" | "Custom";
}

export interface AIExplanationData {
  explanation: string;
  rawExpression: string;
  timestamp: number;
  cached?: boolean;
}

export interface SocraticHint {
  level: number;
  text: string;
  timestamp: number;
}

export type AppMode = "grapher" | "notebook" | "handwriting" | "practice";

export type ThemeMode = "dark" | "light";
