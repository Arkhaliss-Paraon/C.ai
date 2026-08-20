import React, { useState, useEffect, useMemo } from "react";
import { FunctionItem, SocraticHint } from "../types";
import {
  Sparkles,
  X,
  BookOpen,
  HelpCircle,
  Volume2,
  VolumeX,
  Copy,
  Check,
  Loader2,
  Lightbulb,
  Layers,
  RefreshCw,
  Send,
  Calculator,
  Compass,
  ChevronRight,
  TrendingUp,
} from "lucide-react";
import {
  compileFunction,
  evaluateDerivative,
  evaluateSecondDerivative,
  evaluateFunction,
  findCriticalPoints,
  evaluateDefiniteIntegral,
} from "../utils/mathEngine";
import { MathFormulaDisplay } from "./MathFormulaDisplay";
import { MathMarkdownRenderer } from "./MathMarkdownRenderer";

interface AIGuidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeFunction: FunctionItem | null;
  mode: "guided" | "practice";
  setMode: (mode: "guided" | "practice") => void;
}

type GuideTab = "guide" | "calculus" | "tutor";

export const AIGuidePanel: React.FC<AIGuidePanelProps> = ({
  isOpen,
  onClose,
  activeFunction,
  mode,
  setMode,
}) => {
  const [activeTab, setActiveTab] = useState<GuideTab>("guide");
  const [loading, setLoading] = useState(false);
  const [explanation, setExplanation] = useState<string>("");
  const [isCopied, setIsCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Socratic / Ask Tutor state
  const [hintLevel, setHintLevel] = useState<number>(1);
  const [userQuery, setUserQuery] = useState<string>("");
  const [tutorMessages, setTutorMessages] = useState<
    { role: "user" | "tutor"; text: string; timestamp: number }[]
  >([]);
  const [queryLoading, setQueryLoading] = useState(false);

  // Interactive Calculus Probe state
  const [probeX, setProbeX] = useState<number>(0);
  const [integralA, setIntegralA] = useState<number>(0);
  const [integralB, setIntegralB] = useState<number>(2);

  // Keep mode in sync with tabs
  useEffect(() => {
    if (mode === "practice" && activeTab === "guide") {
      setActiveTab("tutor");
    }
  }, [mode]);

  // Compute local mathematical metrics immediately (zero latency)
  const localAnalysis = useMemo(() => {
    if (!activeFunction || !activeFunction.expression) return null;
    const comp = compileFunction(activeFunction.expression);
    if (comp.error) return { error: comp.error };

    const criticals = findCriticalPoints(comp.compiled, "active", "#38bdf8", -10, 10, {}, 300);
    const roots = criticals.filter((p) => p.type === "root").map((p) => p.x);
    const yInt = criticals.find((p) => p.type === "y-intercept");
    const maxs = criticals.filter((p) => p.type === "local-max");
    const mins = criticals.filter((p) => p.type === "local-min");

    const yAtProbe = evaluateFunction(comp.compiled, probeX, {});
    const d1AtProbe = evaluateDerivative(comp.compiled, probeX, {});
    const d2AtProbe = evaluateSecondDerivative(comp.compiled, probeX, {});
    const integralRes = evaluateDefiniteIntegral(comp.compiled, integralA, integralB, {});

    return {
      compiled: comp.compiled,
      roots,
      yInt: yInt ? yInt.y : null,
      maxs,
      mins,
      yAtProbe,
      d1AtProbe,
      d2AtProbe,
      integral: integralRes.area,
    };
  }, [activeFunction?.expression, probeX, integralA, integralB]);

  // Fetch AI Deep Explanation when function or open state changes
  useEffect(() => {
    if (!isOpen || !activeFunction || !activeFunction.expression) return;
    fetchAIExplanation(activeFunction.expression);
  }, [isOpen, activeFunction?.expression]);

  const fetchAIExplanation = async (expr: string) => {
    setLoading(true);

    try {
      const response = await fetch("/api/gemini/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expression: expr,
          context: "step-by-step-visual",
        }),
      });

      const data = await response.json();
      if (data.success && data.explanation) {
        setExplanation(data.explanation);
      } else {
        setExplanation(generateLocalFallbackMarkdown(expr));
      }
    } catch {
      setExplanation(generateLocalFallbackMarkdown(expr));
    } finally {
      setLoading(false);
    }
  };

  // Structured offline math fallback
  const generateLocalFallbackMarkdown = (expr: string): string => {
    if (!localAnalysis || localAnalysis.error) {
      return `## 1. Mathematical Analysis\n- Function: $f(x) = ${expr}$\n- Notice: Enter a valid function in terms of $x$.`;
    }

    const { roots, yInt, maxs, mins } = localAnalysis;

    return `## 1. Overview & Classification
- **Function Form**: $f(x) = ${expr}$
- **Domain**: Real numbers $\\mathbb{R}$ where denominators $\\neq 0$ and radicals $\\ge 0$.
- **Y-Intercept**: ${yInt !== null ? `$(0, ${yInt.toFixed(2)})$` : "Undefined at $x=0$"}

## 2. Key Critical Points
${
  roots.length > 0
    ? roots.map((r) => `- **Root**: $x = ${r.toFixed(3)}$ (where $f(x) = 0$)`).join("\n")
    : "- **Roots**: No real roots detected in the $[-10, 10]$ window."
}
${
  maxs.length > 0
    ? maxs.map((m) => `- **Local Maximum**: $(${m.x.toFixed(3)}, ${m.y.toFixed(3)})$`).join("\n")
    : ""
}
${
  mins.length > 0
    ? mins.map((m) => `- **Local Minimum**: $(${m.x.toFixed(3)}, ${m.y.toFixed(3)})$`).join("\n")
    : ""
}

## 3. Calculus & Derivatives
- **First Derivative $f'(x)$**: Represents the instantaneous slope of the curve at any point $x$.
- **Second Derivative $f''(x)$**: Governs curve concavity ($f''(x) > 0$ concave upward, $f''(x) < 0$ concave downward).

## 4. Visual Behavior on Cartesian Plane
- As $x$ moves from left to right, examine how the rate of change steepens or flattens.
- Check the **Calculus Inspector** tab to evaluate exact slopes at any point!`;
  };

  // Socratic progressive hint or custom question
  const handleAskTutor = async (customPrompt?: string) => {
    const questionText = customPrompt || userQuery;
    if (!questionText.trim() || !activeFunction) return;

    setQueryLoading(true);
    const userMsg = { role: "user" as const, text: questionText, timestamp: Date.now() };
    setTutorMessages((prev) => [...prev, userMsg]);
    setUserQuery("");

    try {
      const response = await fetch("/api/gemini/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expression: activeFunction.expression,
          question: questionText,
        }),
      });

      const data = await response.json();
      if (data.success && data.answer) {
        setTutorMessages((prev) => [
          ...prev,
          { role: "tutor", text: data.answer, timestamp: Date.now() },
        ]);
      } else {
        setTutorMessages((prev) => [
          ...prev,
          {
            role: "tutor",
            text: `For $f(x) = ${activeFunction.expression}$, notice how the terms interact. Setting $f(x)=0$ reveals the roots, while $f'(x)=0$ locates the turning points.`,
            timestamp: Date.now(),
          },
        ]);
      }
    } catch {
      setTutorMessages((prev) => [
        ...prev,
        {
          role: "tutor",
          text: `For $f(x) = ${activeFunction.expression}$, observe the highest degree term to determine the end behavior as $x \\to \\pm\\infty$.`,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setQueryLoading(false);
    }
  };

  // Request progressive hint
  const handleRequestSocraticHint = async () => {
    if (!activeFunction) return;
    setQueryLoading(true);

    try {
      const response = await fetch("/api/gemini/socratic-hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expression: activeFunction.expression,
          goal: "Understand key features and behavior",
          hintLevel: hintLevel,
        }),
      });

      const data = await response.json();
      const hintText =
        data.success && data.hint
          ? data.hint
          : hintLevel === 1
          ? "Gentle Nudge: What happens when you substitute $x=0$? What happens when $y=0$?"
          : hintLevel === 2
          ? "Guiding Principle: Differentiate to find $f'(x) = 0$ to spot the crests and troughs."
          : `Walkthrough: For $f(x) = ${activeFunction.expression}$, analyze the sign of the derivative across the real line.`;

      setTutorMessages((prev) => [
        ...prev,
        {
          role: "tutor",
          text: `**💡 Hint (Level ${hintLevel}/3)**:\n${hintText}`,
          timestamp: Date.now(),
        },
      ]);
      setHintLevel((prev) => Math.min(3, prev + 1));
    } catch {
      setTutorMessages((prev) => [
        ...prev,
        {
          role: "tutor",
          text: `**💡 Hint (Level ${hintLevel}/3)**: Examine how the curve changes as $x$ increases.`,
          timestamp: Date.now(),
        },
      ]);
      setHintLevel((prev) => Math.min(3, prev + 1));
    } finally {
      setQueryLoading(false);
    }
  };

  // Text to Speech
  const toggleSpeech = () => {
    if (!("speechSynthesis" in window)) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    // Clean text of LaTeX markup for smooth auditory playback
    let spoken = explanation
      .replace(/\$\$([^$]+)\$\$/g, " equation: $1 ")
      .replace(/\$([^$]+)\$/g, " $1 ")
      .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1 over $2")
      .replace(/\\sqrt\{([^}]+)\}/g, "square root of $1")
      .replace(/\\cdot/g, " times ")
      .replace(/\\pm/g, " plus or minus ")
      .replace(/\\pi/g, " pi ")
      .replace(/\\infty/g, " infinity ")
      .replace(/[#*`_]/g, "")
      .replace(/\^(\d+)/g, " to the power of $1");

    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(explanation);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div
      id="ai-guide-panel-container"
      className="flex flex-col h-full bg-[#0C0C0E] border-l border-white/10 w-full md:w-[380px] lg:w-[420px] shadow-2xl z-30 select-none transition-all"
    >
      {/* Top Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#09090B]">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-bold text-xs tracking-wider uppercase text-slate-200">
              AI Math Guide
            </h2>
            <div className="mt-0.5">
              {activeFunction?.expression ? (
                <MathFormulaDisplay
                  expression={activeFunction.expression}
                  functionName="f(x)"
                  fontSize="sm"
                  color="#60a5fa"
                />
              ) : (
                <span className="text-[11px] text-slate-500">Select an equation</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={toggleSpeech}
            title={isSpeaking ? "Mute Speech" : "Read Aloud"}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
          >
            {isSpeaking ? (
              <VolumeX className="w-4 h-4 text-blue-400 animate-pulse" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={handleCopy}
            title="Copy Guide"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
          >
            {isCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
          <button
            onClick={onClose}
            title="Close Guide"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Structured Navigation Tabs */}
      <div className="px-3 py-2 bg-[#09090B] border-b border-white/10 grid grid-cols-3 gap-1.5">
        <button
          id="btn-tab-guide"
          onClick={() => {
            setActiveTab("guide");
            setMode("guided");
          }}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "guide"
              ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
              : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Guide</span>
        </button>

        <button
          id="btn-tab-calculus"
          onClick={() => setActiveTab("calculus")}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "calculus"
              ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
              : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          <span>Calculus</span>
        </button>

        <button
          id="btn-tab-tutor"
          onClick={() => {
            setActiveTab("tutor");
            setMode("practice");
          }}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "tutor"
              ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
              : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
          }`}
        >
          <Lightbulb className="w-3.5 h-3.5" />
          <span>Ask Tutor</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs text-slate-300">
        {/* TAB 1: STEP-BY-STEP MATHEMATICAL GUIDE */}
        {activeTab === "guide" && (
          <div className="space-y-4">
            {/* Quick Metrics Snapshot (Instant) */}
            {localAnalysis && !localAnalysis.error && (
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 bg-[#121216] border border-white/10 rounded-xl">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                    Y-Intercept
                  </span>
                  <span className="font-mono text-blue-300 text-xs font-semibold">
                    {localAnalysis.yInt !== null
                      ? `(0, ${localAnalysis.yInt.toFixed(2)})`
                      : "None"}
                  </span>
                </div>
                <div className="p-2.5 bg-[#121216] border border-white/10 rounded-xl">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                    Real Roots
                  </span>
                  <span className="font-mono text-emerald-400 text-xs font-semibold">
                    {localAnalysis.roots.length > 0
                      ? localAnalysis.roots.map((r) => r.toFixed(2)).join(", ")
                      : "None in [-10, 10]"}
                  </span>
                </div>
                <div className="p-2.5 bg-[#121216] border border-white/10 rounded-xl">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                    Extrema
                  </span>
                  <span className="font-mono text-amber-300 text-xs font-semibold">
                    {localAnalysis.maxs.length + localAnalysis.mins.length > 0
                      ? `${localAnalysis.maxs.length} Max, ${localAnalysis.mins.length} Min`
                      : "Monotonic"}
                  </span>
                </div>
              </div>
            )}

            {/* AI Deep Analysis Breakdown */}
            {loading ? (
              <div className="flex flex-col items-center justify-center h-48 gap-3 text-slate-400 bg-[#121216] border border-white/10 rounded-2xl">
                <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
                <p className="text-xs font-mono text-slate-300">
                  Synthesizing step-by-step explanation...
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <MathMarkdownRenderer content={explanation} />
              </div>
            )}

            {/* Refresh Action */}
            <div className="flex items-center justify-between pt-3 border-t border-white/10 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                <span>AI Tutor Connected</span>
              </span>
              <button
                onClick={() =>
                  activeFunction && fetchAIExplanation(activeFunction.expression)
                }
                disabled={loading}
                className="flex items-center gap-1 text-blue-400 hover:text-blue-300 hover:underline cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
                <span>Regenerate</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: CALCULUS INSPECTOR */}
        {activeTab === "calculus" && (
          <div className="space-y-4">
            <div className="p-3.5 bg-blue-500/10 border border-blue-500/20 rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-blue-400 font-semibold text-xs">
                <TrendingUp className="w-4 h-4" />
                <span>Interactive Derivative & Slope Probe</span>
              </div>
              <p className="text-slate-300 text-[11px]">
                Evaluate the instantaneous slope $f'(x)$ and curvature $f''(x)$ at any $x$ point.
              </p>
            </div>

            {/* Probe Slider & Input */}
            <div className="p-4 bg-[#121216] border border-white/10 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-xs text-slate-200">
                  Inspect at x = <span className="font-mono text-blue-400">{probeX.toFixed(2)}</span>
                </label>
                <div className="flex items-center gap-1">
                  {[-2, 0, 2].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setProbeX(preset)}
                      className="px-2 py-0.5 text-[10px] font-mono bg-white/5 hover:bg-white/10 rounded border border-white/10 text-slate-300 cursor-pointer"
                    >
                      x={preset}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="range"
                min="-10"
                max="10"
                step="0.1"
                value={probeX}
                onChange={(e) => setProbeX(parseFloat(e.target.value))}
                className="w-full accent-blue-500 cursor-pointer"
              />

              {/* Probe Calculus Values */}
              {localAnalysis && !localAnalysis.error && (
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/5">
                  <div className="p-2 bg-white/5 rounded-lg text-center">
                    <span className="text-[10px] text-slate-400 block font-mono">f(x)</span>
                    <span className="font-mono text-xs font-bold text-white">
                      {localAnalysis.yAtProbe !== null
                        ? localAnalysis.yAtProbe.toFixed(3)
                        : "Undefined"}
                    </span>
                  </div>
                  <div className="p-2 bg-white/5 rounded-lg text-center">
                    <span className="text-[10px] text-slate-400 block font-mono">f'(x) [Slope]</span>
                    <span className="font-mono text-xs font-bold text-blue-400">
                      {localAnalysis.d1AtProbe !== null
                        ? localAnalysis.d1AtProbe.toFixed(3)
                        : "Undefined"}
                    </span>
                  </div>
                  <div className="p-2 bg-white/5 rounded-lg text-center">
                    <span className="text-[10px] text-slate-400 block font-mono">f''(x) [Concavity]</span>
                    <span className="font-mono text-xs font-bold text-indigo-300">
                      {localAnalysis.d2AtProbe !== null
                        ? localAnalysis.d2AtProbe.toFixed(3)
                        : "Undefined"}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Definite Integral Calculator */}
            <div className="p-4 bg-[#121216] border border-white/10 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-slate-200 font-semibold text-xs">
                <Compass className="w-3.5 h-3.5 text-blue-400" />
                <span>Definite Integral Area $\int_a^b f(x) dx$</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Lower limit (a)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={integralA}
                    onChange={(e) => setIntegralA(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Upper limit (b)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={integralB}
                    onChange={(e) => setIntegralB(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg flex items-center justify-between">
                <span className="text-slate-300 text-xs">Calculated Net Area:</span>
                <span className="font-mono font-bold text-emerald-400 text-sm">
                  {localAnalysis && !localAnalysis.error
                    ? localAnalysis.integral.toFixed(4)
                    : "0.0000"}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ASK TUTOR & PROGRESSIVE SOCRATIC PRACTICE */}
        {activeTab === "tutor" && (
          <div className="space-y-4">
            {/* Quick 1-Click Question Pills */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Quick Inquiries
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "How do I find the roots?",
                  "Where are the local extrema?",
                  "Explain the derivative formula",
                  "Why does the curve bend here?",
                ].map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleAskTutor(chip)}
                    disabled={queryLoading}
                    className="text-[11px] py-1 px-2.5 bg-white/5 hover:bg-blue-600 hover:text-white border border-white/10 rounded-full text-slate-300 transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <span>{chip}</span>
                    <ChevronRight className="w-3 h-3 opacity-60" />
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation Messages */}
            <div className="space-y-3 pt-2">
              {tutorMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-2xl space-y-1.5 ${
                    msg.role === "user"
                      ? "bg-blue-600/20 border border-blue-500/30 text-blue-100 ml-6"
                      : "bg-[#121216] border border-white/10 text-slate-200 mr-2"
                  }`}
                >
                  <div className="flex items-center gap-2 text-[10px] uppercase font-bold text-slate-400">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        msg.role === "user" ? "bg-blue-400" : "bg-indigo-400"
                      }`}
                    />
                    <span>{msg.role === "user" ? "You" : "AI Math Tutor"}</span>
                  </div>
                  <MathMarkdownRenderer content={msg.text} />
                </div>
              ))}

              {tutorMessages.length === 0 && (
                <div className="p-6 text-center text-slate-500 border border-dashed border-white/10 rounded-2xl space-y-2">
                  <Lightbulb className="w-5 h-5 mx-auto text-blue-400 opacity-60" />
                  <p className="text-xs">
                    Ask any question about $f(x)$ or request a progressive Socratic hint!
                  </p>
                </div>
              )}

              {queryLoading && (
                <div className="flex items-center gap-2 p-3 bg-[#121216] border border-white/10 rounded-xl text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                  <span className="text-xs font-mono">Formulating response...</span>
                </div>
              )}
            </div>

            {/* Progressive Socratic Hint & Input Controls */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <button
                id="btn-request-hint"
                onClick={handleRequestSocraticHint}
                disabled={queryLoading}
                className="w-full flex items-center justify-center gap-2 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Request Progressive Hint (Level {hintLevel}/3)</span>
              </button>

              <div className="relative flex items-center">
                <input
                  type="text"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAskTutor();
                  }}
                  placeholder="Ask a question about this curve..."
                  className="w-full bg-[#18181B] border border-white/10 rounded-xl pl-3.5 pr-10 py-2.5 text-xs focus:outline-none focus:border-blue-500 text-slate-200"
                />
                <button
                  onClick={() => handleAskTutor()}
                  disabled={queryLoading || !userQuery.trim()}
                  className="absolute right-1.5 p-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-lg transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
