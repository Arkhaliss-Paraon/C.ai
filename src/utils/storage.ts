import { SavedEquation } from "../types";

const EQUATIONS_KEY = "omnigraph_equations_v1";
const THEME_KEY = "omnigraph_theme_v1";

const DEFAULT_SAVED_EQUATIONS: SavedEquation[] = [
  {
    id: "eq-1",
    title: "Quadratic Parabola (Vertex Form)",
    expression: "(x - 2)^2 - 4",
    latex: "f(x) = (x - 2)^2 - 4",
    description: "Classic parabola with roots at x = 0 and x = 4, vertex at (2, -4).",
    tags: ["Algebra", "Parabola", "Roots"],
    createdAt: Date.now() - 86400000 * 2,
    color: "#38bdf8",
    category: "Algebra",
  },
  {
    id: "eq-2",
    title: "Damped Harmonic Oscillator",
    expression: "exp(-0.2*x) * cos(3*x)",
    latex: "f(x) = e^{-0.2x} \\cos(3x)",
    description: "Represents mechanical or electronic damped vibrations over time.",
    tags: ["Calculus", "Physics", "Oscillation"],
    createdAt: Date.now() - 86400000,
    color: "#a855f7",
    category: "Calculus",
  },
  {
    id: "eq-3",
    title: "Gaussian Bell Curve",
    expression: "exp(-x^2 / 2) / sqrt(2 * pi)",
    latex: "f(x) = \\frac{1}{\\sqrt{2\\pi}} e^{-x^2 / 2}",
    description: "Standard normal distribution curve with area equal to 1.",
    tags: ["Statistics", "Calculus", "Probability"],
    createdAt: Date.now(),
    color: "#10b981",
    category: "Calculus",
  },
];

export function getTodayDateString(): string {
  const now = new Date();
  return now.toISOString().split("T")[0];
}

export function loadSavedEquations(): SavedEquation[] {
  try {
    const raw = localStorage.getItem(EQUATIONS_KEY);
    if (!raw) {
      saveSavedEquations(DEFAULT_SAVED_EQUATIONS);
      return DEFAULT_SAVED_EQUATIONS;
    }
    return JSON.parse(raw);
  } catch {
    return DEFAULT_SAVED_EQUATIONS;
  }
}

export function saveSavedEquations(equations: SavedEquation[]): void {
  try {
    localStorage.setItem(EQUATIONS_KEY, JSON.stringify(equations));
  } catch (err) {
    console.error("Failed to save equations:", err);
  }
}

export function loadTheme(): "dark" | "light" {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function saveTheme(theme: "dark" | "light"): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (err) {
    console.error("Failed to save theme:", err);
  }
}

