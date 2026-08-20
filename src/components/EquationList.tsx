import React, { useState } from "react";
import { FunctionItem, ParameterSlider } from "../types";
import {
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Sparkles,
  Sliders,
  Play,
  Pause,
  BookmarkPlus,
  TrendingUp,
  Activity,
  Calculator,
  ChevronDown,
  ChevronRight,
  Maximize2,
  ExternalLink,
} from "lucide-react";
import { evaluateDefiniteIntegral, compileFunction } from "../utils/mathEngine";
import { MathFormulaDisplay } from "./MathFormulaDisplay";

interface EquationListProps {
  functions: FunctionItem[];
  setFunctions: React.Dispatch<React.SetStateAction<FunctionItem[]>>;
  activeFunctionId: string;
  setActiveFunctionId: (id: string) => void;
  sliders: Record<string, ParameterSlider>;
  setSliders: React.Dispatch<React.SetStateAction<Record<string, ParameterSlider>>>;
  onOpenAIExplain: (fn: FunctionItem) => void;
  onSaveToNotebook: (fn: FunctionItem) => void;
  onOpenHandwriting: () => void;
  onToggleFloatMode?: () => void;
  isFloatingMode?: boolean;
}

const COLOR_PALETTE = [
  "#38bdf8", // Sky blue
  "#f59e0b", // Amber
  "#10b981", // Emerald
  "#a855f7", // Purple
  "#ec4899", // Pink
  "#f97316", // Orange
  "#06b6d4", // Cyan
  "#6366f1", // Indigo
];

export const EquationList: React.FC<EquationListProps> = ({
  functions,
  setFunctions,
  activeFunctionId,
  setActiveFunctionId,
  sliders,
  setSliders,
  onOpenAIExplain,
  onSaveToNotebook,
  onOpenHandwriting,
  onToggleFloatMode,
  isFloatingMode = false,
}) => {
  const [expandedFnId, setExpandedFnId] = useState<string | null>(null);

  // Add new function
  const handleAddFunction = () => {
    const nextColor = COLOR_PALETTE[functions.length % COLOR_PALETTE.length];
    const newFn: FunctionItem = {
      id: `fn-${Date.now()}`,
      expression: "",
      color: nextColor,
      visible: true,
      lineWidth: 2.5,
      showDerivative: false,
      showIntegral: false,
      integralFrom: -2,
      integralTo: 2,
      showTangent: false,
      tangentAtX: 1,
    };
    setFunctions((prev) => [...prev, newFn]);
    setActiveFunctionId(newFn.id);
    setExpandedFnId(newFn.id);
  };

  // Remove function
  const handleRemoveFunction = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (functions.length <= 1) {
      // Keep at least one empty
      setFunctions([
        {
          id: `fn-${Date.now()}`,
          expression: "x^2 - 4",
          color: "#38bdf8",
          visible: true,
          lineWidth: 2.5,
        },
      ]);
      return;
    }
    setFunctions((prev) => prev.filter((f) => f.id !== id));
    if (activeFunctionId === id) {
      const remaining = functions.filter((f) => f.id !== id);
      if (remaining.length > 0) setActiveFunctionId(remaining[0].id);
    }
  };

  // Update expression
  const handleExpressionChange = (id: string, newExpr: string) => {
    setFunctions((prev) =>
      prev.map((fn) => {
        if (fn.id !== id) return fn;
        return {
          ...fn,
          expression: newExpr,
        };
      })
    );

    // Auto-detect variable parameters like a, b, c, k in expression
    const potentialVars = ["a", "b", "c", "k", "m", "n"];
    potentialVars.forEach((v) => {
      const regex = new RegExp(`\\b${v}\\b`, "i");
      if (regex.test(newExpr) && !sliders[v]) {
        setSliders((prev) => ({
          ...prev,
          [v]: {
            name: v,
            value: 1,
            min: -5,
            max: 5,
            step: 0.1,
            animating: false,
          },
        }));
      }
    });
  };

  // Toggle Visibility
  const handleToggleVisible = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFunctions((prev) =>
      prev.map((fn) => (fn.id === id ? { ...fn, visible: !fn.visible } : fn))
    );
  };

  // Change Color
  const handleChangeColor = (id: string, color: string) => {
    setFunctions((prev) =>
      prev.map((fn) => (fn.id === id ? { ...fn, color } : fn))
    );
  };

  // Update Parameter Slider value
  const handleSliderChange = (name: string, value: number) => {
    setSliders((prev) => ({
      ...prev,
      [name]: { ...prev[name], value },
    }));
  };

  // Toggle Slider Animation
  const handleToggleSliderAnimation = (name: string) => {
    setSliders((prev) => {
      const current = prev[name];
      const nextAnimating = !current.animating;
      return {
        ...prev,
        [name]: { ...current, animating: nextAnimating },
      };
    });
  };

  // Parameter Animation Loop
  React.useEffect(() => {
    const activeAnimators = Object.keys(sliders).filter((k) => sliders[k].animating);
    if (activeAnimators.length === 0) return;

    const interval = setInterval(() => {
      setSliders((prev) => {
        const next = { ...prev };
        activeAnimators.forEach((key) => {
          const slider = next[key];
          if (!slider) return;
          let val = slider.value + slider.step;
          if (val > slider.max) val = slider.min;
          next[key] = { ...slider, value: Number(val.toFixed(2)) };
        });
        return next;
      });
    }, 45);

    return () => clearInterval(interval);
  }, [sliders, setSliders]);

  return (
    <div id="equation-list-panel" className="flex flex-col h-full bg-[#0C0C0E] border-r border-white/10 w-full md:w-80 md:min-w-[280px] md:max-w-[340px] select-none">
      {/* Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-blue-500 shadow-sm shadow-blue-500/50" />
          <h2 className="text-xs font-bold tracking-widest text-slate-400 uppercase">
            Expressions & Curves
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {onToggleFloatMode && (
            <button
              id="btn-switch-to-float-mode"
              onClick={onToggleFloatMode}
              title="Float formula window over graph canvas"
              className="p-1.5 rounded-full text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-blue-400" />
            </button>
          )}
          <button
            id="btn-add-function"
            onClick={handleAddFunction}
            className="flex items-center gap-1.5 text-xs bg-blue-600 hover:bg-blue-500 text-white px-3 py-1 rounded-full font-medium shadow-md shadow-blue-600/20 transition-all cursor-pointer hover:scale-105"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Equations Scroll Area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {functions.map((fn, idx) => {
          const isSelected = fn.id === activeFunctionId;
          const isExpanded = expandedFnId === fn.id;

          // Quick integral calculation if toggled
          let computedArea = 0;
          if (fn.showIntegral && fn.expression) {
            const comp = compileFunction(fn.expression);
            const sliderVals: Record<string, number> = {};
            Object.keys(sliders).forEach((k) => (sliderVals[k] = sliders[k].value));
            computedArea = evaluateDefiniteIntegral(
              comp.compiled,
              fn.integralFrom ?? -2,
              fn.integralTo ?? 2,
              sliderVals
            ).area;
          }

          return (
            <div
              key={fn.id}
              id={`function-card-${fn.id}`}
              onClick={() => setActiveFunctionId(fn.id)}
              className={`rounded-xl border transition-all ${
                isSelected
                  ? "bg-blue-950/20 border-blue-500/50 shadow-lg shadow-blue-950/40"
                  : "bg-slate-900/40 border-white/10 hover:border-white/20"
              }`}
            >
              {/* Main Input Row */}
              <div className="p-2.5 flex items-center gap-2">
                {/* Color Dot / Picker */}
                <div className="relative group">
                  <button
                    id={`color-badge-${fn.id}`}
                    style={{ backgroundColor: fn.color }}
                    className="w-4 h-4 rounded-full border border-white/20 shadow-sm shrink-0 cursor-pointer"
                  />
                  <div className="hidden group-hover:flex absolute left-0 top-6 z-30 bg-[#09090B] border border-white/20 p-1.5 rounded-lg shadow-xl gap-1">
                    {COLOR_PALETTE.map((c) => (
                      <button
                        key={c}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleChangeColor(fn.id, c);
                        }}
                        style={{ backgroundColor: c }}
                        className="w-4 h-4 rounded-full hover:scale-110 transition-transform"
                      />
                    ))}
                  </div>
                </div>

                <span className="text-xs font-mono text-slate-400 shrink-0">
                  {`f${idx + 1}(x)=`}
                </span>

                {/* Expression Input */}
                <input
                  id={`input-expr-${fn.id}`}
                  type="text"
                  value={fn.expression}
                  onChange={(e) => handleExpressionChange(fn.id, e.target.value)}
                  placeholder="e.g. x^2 - 4, sin(2x)"
                  className="flex-1 bg-transparent font-mono text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none border-b border-transparent focus:border-blue-500 transition-colors"
                />

                {/* Visibility Toggle */}
                <button
                  id={`btn-toggle-vis-${fn.id}`}
                  onClick={(e) => handleToggleVisible(fn.id, e)}
                  title={fn.visible ? "Hide Curve" : "Show Curve"}
                  className="text-slate-400 hover:text-slate-200 p-1 rounded transition-colors"
                >
                  {fn.visible ? <Eye className="w-3.5 h-3.5 text-blue-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-600" />}
                </button>

                {/* Remove */}
                <button
                  id={`btn-remove-${fn.id}`}
                  onClick={(e) => handleRemoveFunction(fn.id, e)}
                  title="Remove Function"
                  className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                {/* Expand Calculus / Tools */}
                <button
                  id={`btn-expand-${fn.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedFnId(isExpanded ? null : fn.id);
                  }}
                  className="text-slate-400 hover:text-slate-200 p-1 rounded transition-colors"
                >
                  {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Rendered Actual Form of Equation */}
              {fn.expression && (
                <div className="mx-2.5 mb-2 px-2.5 py-1 bg-black/40 rounded-lg border border-white/5 overflow-x-auto scrollbar-none flex items-center min-h-[28px]">
                  <MathFormulaDisplay
                    expression={fn.expression}
                    functionName={`f${idx + 1}(x)`}
                    fontSize="sm"
                    color={fn.color}
                  />
                </div>
              )}

              {/* Action Buttons (AI Tutor & Save) */}
              <div className="px-2.5 pb-2.5 flex items-center justify-between border-t border-white/5 pt-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <button
                    id={`btn-ai-explain-${fn.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenAIExplain(fn);
                    }}
                    className="flex items-center gap-1 text-[11px] font-medium text-blue-400 hover:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 px-2 py-0.5 rounded-full transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-blue-400" />
                    <span>AI Guide</span>
                  </button>

                  <button
                    id={`btn-save-notebook-${fn.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSaveToNotebook(fn);
                    }}
                    title="Save to Offline Notebook"
                    className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 px-2 py-0.5 rounded-full transition-colors cursor-pointer"
                  >
                    <BookmarkPlus className="w-3 h-3" />
                    <span>Save</span>
                  </button>
                </div>

                <button
                  id={`btn-handwrite-open-${fn.id}`}
                  onClick={onOpenHandwriting}
                  title="Handwriting Math OCR"
                  className="text-[11px] text-blue-400 hover:text-blue-300 font-mono cursor-pointer"
                >
                  ✍ Draw
                </button>
              </div>

              {/* Expanded Advanced Calculus & Tools */}
              {isExpanded && (
                <div className="p-3 bg-[#09090B] border-t border-white/10 rounded-b-xl space-y-3 text-xs">
                  {/* Derivative Toggle */}
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                      <input
                        type="checkbox"
                        checked={Boolean(fn.showDerivative)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFunctions((prev) =>
                            prev.map((f) => (f.id === fn.id ? { ...f, showDerivative: checked } : f))
                          );
                        }}
                        className="rounded border-white/20 bg-slate-800 text-blue-600 focus:ring-0"
                      />
                      <span className="font-mono text-[11px]">Show Derivative f'(x)</span>
                    </label>
                    <TrendingUp className="w-3.5 h-3.5 text-slate-500" />
                  </div>

                  {/* Tangent Line Visualizer */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                        <input
                          type="checkbox"
                          checked={Boolean(fn.showTangent)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setFunctions((prev) =>
                              prev.map((f) => (f.id === fn.id ? { ...f, showTangent: checked } : f))
                            );
                          }}
                          className="rounded border-white/20 bg-slate-800 text-amber-500 focus:ring-0"
                        />
                        <span className="font-mono text-[11px]">Tangent Line at x = {fn.tangentAtX ?? 1}</span>
                      </label>
                      <Activity className="w-3.5 h-3.5 text-amber-400" />
                    </div>

                    {fn.showTangent && (
                      <input
                        type="range"
                        min="-8"
                        max="8"
                        step="0.1"
                        value={fn.tangentAtX ?? 1}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setFunctions((prev) =>
                            prev.map((f) => (f.id === fn.id ? { ...f, tangentAtX: val } : f))
                          );
                        }}
                        className="w-full accent-amber-400 h-1 bg-slate-700 rounded-lg cursor-pointer"
                      />
                    )}
                  </div>

                  {/* Shaded Definite Integral */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                        <input
                          type="checkbox"
                          checked={Boolean(fn.showIntegral)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setFunctions((prev) =>
                              prev.map((f) => (f.id === fn.id ? { ...f, showIntegral: checked } : f))
                            );
                          }}
                          className="rounded border-white/20 bg-slate-800 text-emerald-500 focus:ring-0"
                        />
                        <span className="font-mono text-[11px]">
                          Integral Area: {computedArea.toFixed(3)}
                        </span>
                      </label>
                      <Calculator className="w-3.5 h-3.5 text-emerald-400" />
                    </div>

                    {fn.showIntegral && (
                      <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                        <span>From:</span>
                        <input
                          type="number"
                          value={fn.integralFrom ?? -2}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            setFunctions((prev) =>
                              prev.map((f) => (f.id === fn.id ? { ...f, integralFrom: val } : f))
                            );
                          }}
                          className="w-14 bg-slate-800 border border-white/10 rounded px-1.5 py-0.5 text-center text-slate-100"
                        />
                        <span>To:</span>
                        <input
                          type="number"
                          value={fn.integralTo ?? 2}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            setFunctions((prev) =>
                              prev.map((f) => (f.id === fn.id ? { ...f, integralTo: val } : f))
                            );
                          }}
                          className="w-14 bg-slate-800 border border-white/10 rounded px-1.5 py-0.5 text-center text-slate-100"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Dynamic Parameter Sliders Section */}
        {Object.keys(sliders).length > 0 && (
          <div id="parameter-sliders-box" className="pt-2 border-t border-white/10 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-slate-400">
              <Sliders className="w-3.5 h-3.5 text-blue-400" />
              <span>Interactive Parameters</span>
            </div>

            {(Object.values(sliders) as ParameterSlider[]).map((slider) => (
              <div
                key={slider.name}
                id={`slider-container-${slider.name}`}
                className="bg-slate-900/60 border border-white/10 p-2.5 rounded-xl space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-blue-400 font-bold">{slider.name} =</span>
                  <span className="text-slate-100">{slider.value}</span>
                  <button
                    onClick={() => handleToggleSliderAnimation(slider.name)}
                    title={slider.animating ? "Pause cycle" : "Animate parameter"}
                    className="text-slate-400 hover:text-white p-1 rounded hover:bg-white/5 transition-colors"
                  >
                    {slider.animating ? <Pause className="w-3 h-3 text-blue-400 animate-pulse" /> : <Play className="w-3 h-3" />}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-500 font-mono">{slider.min}</span>
                  <input
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    step={slider.step}
                    value={slider.value}
                    onChange={(e) => handleSliderChange(slider.name, parseFloat(e.target.value))}
                    className="flex-1 accent-blue-500 h-1 bg-slate-700 rounded-lg cursor-pointer"
                  />
                  <span className="text-[10px] text-slate-500 font-mono">{slider.max}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
