import React, { useState, useRef, useEffect, useCallback } from "react";
import { FunctionItem, ParameterSlider } from "../types";
import {
  Sparkles,
  BookmarkPlus,
  PenTool,
  Keyboard,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Sliders,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  Move,
  CheckCircle2,
  AlertCircle,
  X,
  Layers,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  GripHorizontal,
  CornerDownRight,
  ArrowUpLeft,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowDownRight,
  Scaling,
} from "lucide-react";
import { compileFunction } from "../utils/mathEngine";
import { MathFormulaDisplay } from "./MathFormulaDisplay";

interface FloatingFormulaBarProps {
  functions: FunctionItem[];
  setFunctions: React.Dispatch<React.SetStateAction<FunctionItem[]>>;
  activeFunctionId: string;
  setActiveFunctionId: (id: string) => void;
  sliders: Record<string, ParameterSlider>;
  setSliders: React.Dispatch<React.SetStateAction<Record<string, ParameterSlider>>>;
  onOpenAIExplain: (fn: FunctionItem) => void;
  onSaveToNotebook: (fn: FunctionItem) => void;
  onOpenHandwriting: () => void;
  onToggleKeypad: () => void;
  isKeypadOpen: boolean;
  onDockSidebar?: () => void;
  isMobile?: boolean;
}

const QUICK_MATH_TOKENS = [
  { label: "x²", insert: "^2" },
  { label: "x³", insert: "^3" },
  { label: "√x", insert: "sqrt(x)" },
  { label: "sin", insert: "sin(x)" },
  { label: "cos", insert: "cos(x)" },
  { label: "tan", insert: "tan(x)" },
  { label: "ln", insert: "ln(x)" },
  { label: "eˣ", insert: "e^x" },
  { label: "abs", insert: "abs(x)" },
  { label: "π", insert: "pi" },
  { label: "a·x", insert: "a*x" },
  { label: "1/x", insert: "1/x" },
];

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

type WindowSizePreset = "compact" | "medium" | "wide";

export const FloatingFormulaBar: React.FC<FloatingFormulaBarProps> = ({
  functions,
  setFunctions,
  activeFunctionId,
  setActiveFunctionId,
  sliders,
  setSliders,
  onOpenAIExplain,
  onSaveToNotebook,
  onOpenHandwriting,
  onToggleKeypad,
  isKeypadOpen,
  onDockSidebar,
  isMobile = false,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [opacity, setOpacity] = useState<number>(0.92);
  const [showSlidersDrawer, setShowSlidersDrawer] = useState(true);
  const [showTokensDrawer, setShowTokensDrawer] = useState(true);
  const [showPosPresets, setShowPosPresets] = useState(false);

  // Position for draggable window (desktop & tablet)
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 24, y: 24 });
  const [size, setSize] = useState<{ width: number; maxHeight: number }>({
    width: 390,
    maxHeight: 560,
  });

  // Dragging state
  const [isDragging, setIsDragging] = useState(false);
  const dragOffset = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Resizing state
  const [isResizing, setIsResizing] = useState<"both" | "width" | "height" | null>(null);
  const resizeStart = useRef<{
    startX: number;
    startY: number;
    startWidth: number;
    startHeight: number;
  }>({ startX: 0, startY: 0, startWidth: 390, startHeight: 560 });

  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeFunction =
    functions.find((f) => f.id === activeFunctionId) || functions[0] || null;

  // Real-time verification of active expression
  const syntaxStatus = React.useMemo(() => {
    if (!activeFunction || !activeFunction.expression.trim()) {
      return { valid: false, message: "Type an equation to graph live" };
    }
    const res = compileFunction(activeFunction.expression);
    if (res.error) {
      return { valid: false, message: res.error };
    }
    return { valid: true, message: "Live curve rendered" };
  }, [activeFunction]);

  // Keep window in bounds on window resize
  const clampPosition = useCallback((x: number, y: number, currentWidth: number) => {
    const maxX = Math.max(10, window.innerWidth - currentWidth - 20);
    const maxY = Math.max(10, window.innerHeight - 120);
    return {
      x: Math.max(10, Math.min(maxX, x)),
      y: Math.max(10, Math.min(maxY, y)),
    };
  }, []);

  // Quick snap positions
  const snapTo = (corner: "top-left" | "top-right" | "bottom-left" | "bottom-right") => {
    const padding = 20;
    const maxX = Math.max(10, window.innerWidth - size.width - padding);
    const maxY = Math.max(10, window.innerHeight - 450 - padding);

    switch (corner) {
      case "top-left":
        setPosition({ x: padding, y: padding });
        break;
      case "top-right":
        setPosition({ x: maxX, y: padding });
        break;
      case "bottom-left":
        setPosition({ x: padding, y: maxY });
        break;
      case "bottom-right":
        setPosition({ x: maxX, y: maxY });
        break;
    }
    setShowPosPresets(false);
  };

  // Quick Size Presets
  const applySizePreset = (preset: WindowSizePreset) => {
    const maxWidth = Math.min(window.innerWidth - 40, 680);
    if (preset === "compact") {
      setSize({ width: Math.min(310, maxWidth), maxHeight: 460 });
    } else if (preset === "medium") {
      setSize({ width: Math.min(400, maxWidth), maxHeight: 560 });
    } else if (preset === "wide") {
      setSize({ width: Math.min(540, maxWidth), maxHeight: 660 });
    }
  };

  // Handle Add New Function
  const handleAddFunction = () => {
    const nextColor = COLOR_PALETTE[functions.length % COLOR_PALETTE.length];
    const newFn: FunctionItem = {
      id: `fn-${Date.now()}`,
      expression: "",
      color: nextColor,
      visible: true,
      lineWidth: 2.5,
    };
    setFunctions((prev) => [...prev, newFn]);
    setActiveFunctionId(newFn.id);
  };

  // Handle Remove Function
  const handleRemoveFunction = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (functions.length <= 1) {
      setFunctions([
        {
          id: `fn-${Date.now()}`,
          expression: "x^2",
          color: "#38bdf8",
          visible: true,
          lineWidth: 2.5,
        },
      ]);
      return;
    }
    const remaining = functions.filter((f) => f.id !== id);
    setFunctions(remaining);
    if (activeFunctionId === id && remaining.length > 0) {
      setActiveFunctionId(remaining[0].id);
    }
  };

  // Handle Expression Change
  const handleExpressionChange = (expr: string) => {
    if (!activeFunction) return;
    setFunctions((prev) =>
      prev.map((fn) => (fn.id === activeFunction.id ? { ...fn, expression: expr } : fn))
    );

    // Auto-detect variable parameters like a, b, c, k, m in expression
    const potentialVars = ["a", "b", "c", "k", "m", "n"];
    potentialVars.forEach((v) => {
      const regex = new RegExp(`\\b${v}\\b`, "i");
      if (regex.test(expr) && !sliders[v]) {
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

  // Insert token at cursor or end
  const handleInsertToken = (token: string) => {
    if (!activeFunction) return;
    const current = activeFunction.expression;
    handleExpressionChange(current + token);
  };

  // Drag start handler (Mouse & Touch)
  const startDrag = (clientX: number, clientY: number) => {
    if (isMobile) return;
    setIsDragging(true);
    dragOffset.current = {
      x: clientX - position.x,
      y: clientY - position.y,
    };
  };

  const handleMouseDownDrag = (e: React.MouseEvent) => {
    startDrag(e.clientX, e.clientY);
  };

  const handleTouchStartDrag = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      startDrag(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  // Resize start handler (Mouse & Touch)
  const startResize = (mode: "both" | "width" | "height", clientX: number, clientY: number) => {
    if (isMobile) return;
    setIsResizing(mode);
    resizeStart.current = {
      startX: clientX,
      startY: clientY,
      startWidth: size.width,
      startHeight: size.maxHeight,
    };
  };

  // Global mouse/touch move and up listeners for drag and resize
  useEffect(() => {
    const handleMove = (clientX: number, clientY: number) => {
      if (isDragging) {
        const rawX = clientX - dragOffset.current.x;
        const rawY = clientY - dragOffset.current.y;
        setPosition(clampPosition(rawX, rawY, size.width));
      } else if (isResizing) {
        const deltaX = clientX - resizeStart.current.startX;
        const deltaY = clientY - resizeStart.current.startY;

        const minW = 280;
        const maxW = Math.max(minW, window.innerWidth - position.x - 20);
        const minH = 220;
        const maxH = Math.max(minH, window.innerHeight - position.y - 20);

        let newW = size.width;
        let newH = size.maxHeight;

        if (isResizing === "both" || isResizing === "width") {
          newW = Math.max(minW, Math.min(maxW, resizeStart.current.startWidth + deltaX));
        }
        if (isResizing === "both" || isResizing === "height") {
          newH = Math.max(minH, Math.min(maxH, resizeStart.current.startHeight + deltaY));
        }

        setSize({ width: newW, maxHeight: newH });
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      handleMove(e.clientX, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const handleEnd = () => {
      setIsDragging(false);
      setIsResizing(null);
    };

    if (isDragging || isResizing) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleEnd);
      window.addEventListener("touchmove", handleTouchMove, { passive: false });
      window.addEventListener("touchend", handleEnd);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleEnd);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleEnd);
    };
  }, [isDragging, isResizing, size.width, size.maxHeight, position.x, position.y, clampPosition]);

  const activeSliderKeys = Object.keys(sliders);

  // If minimized to floating pill
  if (isMinimized) {
    return (
      <div
        id="floating-formula-pill"
        style={
          isMobile
            ? undefined
            : {
                transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
                opacity,
              }
        }
        className={`${
          isMobile
            ? "absolute top-3 left-3 right-3 z-30"
            : "absolute z-30 transition-shadow cursor-default"
        } bg-[#0C0C0E]/95 backdrop-blur-xl border border-blue-500/50 px-3 py-2 rounded-2xl shadow-2xl shadow-black/80 flex items-center gap-2 select-none`}
      >
        <div
          onMouseDown={handleMouseDownDrag}
          onTouchStart={handleTouchStartDrag}
          className="cursor-move p-1 text-slate-400 hover:text-white rounded hover:bg-white/10 active:bg-blue-600/30"
          title="Drag floating formula pill"
        >
          <GripHorizontal className="w-4 h-4 text-blue-400" />
        </div>

        <div
          className="w-3 h-3 rounded-full shrink-0 shadow-sm"
          style={{ backgroundColor: activeFunction?.color || "#38bdf8" }}
        />

        <span className="text-xs font-mono font-bold text-blue-400 shrink-0">f(x)=</span>

        <input
          id="input-floating-pill-expr"
          type="text"
          value={activeFunction?.expression || ""}
          onChange={(e) => handleExpressionChange(e.target.value)}
          placeholder="e.g. x^2 - 4"
          className="bg-transparent font-mono text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none flex-1 min-w-[120px]"
        />

        <button
          onClick={() => setIsMinimized(false)}
          title="Expand Floating Formula Window"
          className="p-1 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      id="floating-formula-window"
      ref={containerRef}
      style={
        isMobile
          ? undefined
          : {
              transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
              width: `${size.width}px`,
              maxHeight: `${size.maxHeight}px`,
              opacity,
            }
      }
      className={`${
        isMobile
          ? "absolute top-2 left-2 right-2 z-30 max-h-[80vh] overflow-y-auto"
          : "absolute z-30 shadow-2xl max-w-[calc(100vw-2rem)]"
      } bg-[#0C0C0E]/95 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-black/90 flex flex-col select-none transition-[opacity] duration-150 group/window`}
    >
      {/* Draggable Window Header with Drag Grip & Size Controls */}
      <div
        id="floating-formula-header"
        onMouseDown={handleMouseDownDrag}
        onTouchStart={handleTouchStartDrag}
        className="px-3.5 py-2.5 bg-slate-900/80 border-b border-white/10 rounded-t-2xl flex items-center justify-between cursor-move touch-none relative"
      >
        <div className="flex items-center gap-2">
          <div className="p-1 text-blue-400/80 hover:text-blue-300 rounded hover:bg-white/5 active:bg-blue-500/20">
            <GripHorizontal className="w-4 h-4" />
          </div>
          <span className="text-xs font-bold text-slate-200 uppercase tracking-wide flex items-center gap-1.5">
            <span>Formula HUD</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          </span>
        </div>

        {/* Header Action Controls */}
        <div className="flex items-center gap-1" onMouseDown={(e) => e.stopPropagation()}>
          {/* Quick Corner Snap Popover */}
          {!isMobile && (
            <div className="relative">
              <button
                onClick={() => setShowPosPresets(!showPosPresets)}
                title="Snap window position to corner"
                className={`p-1.5 rounded-md transition-colors cursor-pointer text-xs flex items-center gap-1 ${
                  showPosPresets
                    ? "bg-blue-600/30 text-blue-300 border border-blue-500/40"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/10"
                }`}
              >
                <Move className="w-3 h-3 text-blue-400" />
              </button>

              {showPosPresets && (
                <div
                  id="snap-position-popover"
                  className="absolute right-0 top-8 z-50 bg-[#09090B] border border-white/20 p-2 rounded-xl shadow-2xl flex flex-col gap-1 w-36 text-xs backdrop-blur-xl animate-in fade-in zoom-in-95 duration-100"
                >
                  <div className="text-[10px] uppercase font-bold text-slate-500 px-1.5 py-0.5">
                    Snap Position
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      onClick={() => snapTo("top-left")}
                      className="flex items-center gap-1 p-1.5 bg-white/5 hover:bg-blue-600/30 rounded text-slate-300 hover:text-white"
                    >
                      <ArrowUpLeft className="w-3 h-3 text-blue-400" /> Top-L
                    </button>
                    <button
                      onClick={() => snapTo("top-right")}
                      className="flex items-center gap-1 p-1.5 bg-white/5 hover:bg-blue-600/30 rounded text-slate-300 hover:text-white"
                    >
                      <ArrowUpRight className="w-3 h-3 text-blue-400" /> Top-R
                    </button>
                    <button
                      onClick={() => snapTo("bottom-left")}
                      className="flex items-center gap-1 p-1.5 bg-white/5 hover:bg-blue-600/30 rounded text-slate-300 hover:text-white"
                    >
                      <ArrowDownLeft className="w-3 h-3 text-blue-400" /> Btm-L
                    </button>
                    <button
                      onClick={() => snapTo("bottom-right")}
                      className="flex items-center gap-1 p-1.5 bg-white/5 hover:bg-blue-600/30 rounded text-slate-300 hover:text-white"
                    >
                      <ArrowDownRight className="w-3 h-3 text-blue-400" /> Btm-R
                    </button>
                  </div>

                  <div className="text-[10px] uppercase font-bold text-slate-500 px-1.5 pt-1.5 border-t border-white/10">
                    Size Presets
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      onClick={() => applySizePreset("compact")}
                      className={`p-1 text-center rounded text-[11px] font-mono ${
                        size.width <= 320 ? "bg-blue-600 text-white" : "bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      S
                    </button>
                    <button
                      onClick={() => applySizePreset("medium")}
                      className={`p-1 text-center rounded text-[11px] font-mono ${
                        size.width > 320 && size.width <= 440
                          ? "bg-blue-600 text-white"
                          : "bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      M
                    </button>
                    <button
                      onClick={() => applySizePreset("wide")}
                      className={`p-1 text-center rounded text-[11px] font-mono ${
                        size.width > 440 ? "bg-blue-600 text-white" : "bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      L
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {onDockSidebar && (
            <button
              onClick={onDockSidebar}
              title="Dock as fixed sidebar"
              className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-white/10 rounded-md transition-colors cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={() => setIsMinimized(true)}
            title="Minimize to floating pill"
            className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-white/10 rounded-md transition-colors cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Function Tabs Selector */}
      <div className="px-3 py-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto scrollbar-none bg-[#09090B]/70 shrink-0">
        {functions.map((fn, idx) => {
          const isSelected = fn.id === activeFunctionId;
          return (
            <div
              key={fn.id}
              onClick={() => setActiveFunctionId(fn.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono transition-all cursor-pointer shrink-0 border ${
                isSelected
                  ? "bg-blue-600/30 text-white border-blue-500/50 shadow-md shadow-blue-600/20"
                  : "bg-white/5 text-slate-400 hover:text-slate-200 border-white/5 hover:border-white/10"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: fn.color }}
              />
              <span>{`f${idx + 1}(x)`}</span>

              {functions.length > 1 && isSelected && (
                <button
                  onClick={(e) => handleRemoveFunction(fn.id, e)}
                  title="Remove curve"
                  className="text-slate-400 hover:text-rose-400 ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        <button
          id="btn-floating-add-fn"
          onClick={handleAddFunction}
          title="Add another equation curve"
          className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-slate-300 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-3 h-3 text-blue-400" />
          <span>Add</span>
        </button>
      </div>

      {/* Main Formula Body Area (Scrollable if height resized or multiple items) */}
      {activeFunction && (
        <div className="p-3.5 space-y-3 overflow-y-auto flex-1 scrollbar-thin scrollbar-thumb-slate-700">
          {/* Main Input Row */}
          <div className="bg-[#09090B]/90 border border-white/10 focus-within:border-blue-500/80 rounded-xl p-2.5 flex items-center gap-2.5 shadow-inner transition-colors">
            {/* Color Circle Picker */}
            <div className="relative group shrink-0">
              <button
                style={{ backgroundColor: activeFunction.color }}
                className="w-5 h-5 rounded-full border border-white/30 shadow-md cursor-pointer hover:scale-105 transition-transform"
              />
              <div className="hidden group-hover:flex absolute left-0 top-7 z-40 bg-[#09090B] border border-white/20 p-1.5 rounded-lg shadow-xl gap-1">
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      setFunctions((prev) =>
                        prev.map((f) => (f.id === activeFunction.id ? { ...f, color: c } : f))
                      );
                    }}
                    style={{ backgroundColor: c }}
                    className="w-4 h-4 rounded-full hover:scale-110 transition-transform"
                  />
                ))}
              </div>
            </div>

            <span className="text-sm font-mono font-bold text-blue-400 shrink-0">
              f(x) =
            </span>

            <input
              id="floating-equation-main-input"
              type="text"
              autoFocus={!isMobile}
              value={activeFunction.expression}
              onChange={(e) => handleExpressionChange(e.target.value)}
              placeholder="e.g. sin(x) + cos(2*x)"
              className="flex-1 bg-transparent font-mono text-sm sm:text-base text-slate-100 placeholder:text-slate-600 focus:outline-none min-w-0"
            />

            {/* Visibility Toggle */}
            <button
              onClick={() => {
                setFunctions((prev) =>
                  prev.map((f) =>
                    f.id === activeFunction.id ? { ...f, visible: !f.visible } : f
                  )
                );
              }}
              title={activeFunction.visible ? "Hide curve from graph" : "Show curve"}
              className="p-1 text-slate-400 hover:text-slate-200 rounded transition-colors shrink-0"
            >
              {activeFunction.visible ? (
                <Eye className="w-4 h-4 text-blue-400" />
              ) : (
                <EyeOff className="w-4 h-4 text-slate-600" />
              )}
            </button>
          </div>

          {/* Actual Form of the Equation (Rendered KaTeX Mathematical Notation) */}
          <div
            id="floating-equation-actual-form"
            className="bg-gradient-to-r from-blue-950/40 via-indigo-950/20 to-slate-900/40 border border-blue-500/25 rounded-xl p-3 shadow-md flex flex-col gap-1 transition-all"
          >
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold tracking-wider uppercase">
              <span className="flex items-center gap-1.5 text-blue-300">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Actual Form (Math Notation)
              </span>
              <span className="text-[9px] text-slate-400 font-mono">KaTeX Live</span>
            </div>

            <div className="py-1 px-1 overflow-x-auto scrollbar-none flex items-center min-h-[36px]">
              <MathFormulaDisplay
                expression={activeFunction.expression}
                functionName="f(x)"
                color={activeFunction.color}
                fontSize="lg"
              />
            </div>
          </div>

          {/* Real-time Syntax & Curve Indicator */}
          <div className="flex items-center justify-between text-xs px-1">
            <div className="flex items-center gap-1.5 min-w-0">
              {syntaxStatus.valid ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              )}
              <span
                className={`font-mono text-[11px] truncate ${
                  syntaxStatus.valid ? "text-emerald-400/90" : "text-amber-400/90"
                }`}
              >
                {syntaxStatus.message}
              </span>
            </div>

            <div className="flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
              <span className="text-[10px] uppercase font-bold text-slate-500">Live</span>
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping" />
            </div>
          </div>

          {/* Quick Math Tokens Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
              <span className="font-semibold uppercase tracking-wider text-slate-500 text-[10px]">
                Quick Math Tokens
              </span>
              <button
                onClick={() => setShowTokensDrawer(!showTokensDrawer)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                {showTokensDrawer ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>

            {showTokensDrawer && (
              <div className="grid grid-cols-6 gap-1">
                {QUICK_MATH_TOKENS.map((tok) => (
                  <button
                    key={tok.label}
                    onClick={() => handleInsertToken(tok.insert)}
                    className="py-1 px-1 text-center font-mono text-xs bg-white/5 hover:bg-blue-600/30 hover:border-blue-500/40 text-slate-300 hover:text-white rounded-lg border border-white/5 transition-all cursor-pointer active:scale-95"
                  >
                    {tok.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Parameter Sliders in Floating Bar */}
          {activeSliderKeys.length > 0 && (
            <div className="bg-[#09090B]/90 border border-white/10 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="font-bold flex items-center gap-1.5 text-blue-400">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Dynamic Parameters</span>
                </span>
                <button
                  onClick={() => setShowSlidersDrawer(!showSlidersDrawer)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {showSlidersDrawer ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              </div>

              {showSlidersDrawer && (
                <div className="space-y-2.5 pt-1">
                  {activeSliderKeys.map((key) => {
                    const slider = sliders[key];
                    return (
                      <div key={key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="font-bold text-slate-200">{slider.name} =</span>
                          <span className="text-blue-400 font-bold">{slider.value.toFixed(2)}</span>
                          <button
                            onClick={() => {
                              setSliders((prev) => ({
                                ...prev,
                                [key]: { ...slider, animating: !slider.animating },
                              }));
                            }}
                            className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                          >
                            {slider.animating ? (
                              <Pause className="w-3 h-3 text-amber-400" />
                            ) : (
                              <Play className="w-3 h-3 text-blue-400" />
                            )}
                          </button>
                        </div>
                        <input
                          type="range"
                          min={slider.min}
                          max={slider.max}
                          step={slider.step}
                          value={slider.value}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setSliders((prev) => ({
                              ...prev,
                              [key]: { ...slider, value: val },
                            }));
                          }}
                          className="w-full accent-blue-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Action Row */}
          <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-1.5 text-xs shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                id="btn-floating-ai-guide"
                onClick={() => onOpenAIExplain(activeFunction)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium text-blue-300 bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 transition-all cursor-pointer active:scale-95"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                <span>AI Tutor</span>
              </button>

              <button
                id="btn-floating-save"
                onClick={() => onSaveToNotebook(activeFunction)}
                title="Save formula to offline notebook"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs text-slate-300 bg-white/5 hover:bg-white/10 border border-white/10 transition-all cursor-pointer active:scale-95"
              >
                <BookmarkPlus className="w-3.5 h-3.5 text-slate-400" />
                <span>Save</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                id="btn-floating-handwrite"
                onClick={onOpenHandwriting}
                title="Handwrite Math Formula OCR"
                className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer"
              >
                <PenTool className="w-3.5 h-3.5 text-blue-400" />
              </button>

              <button
                id="btn-floating-keypad"
                onClick={onToggleKeypad}
                title="Toggle Virtual Math Keypad"
                className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
                  isKeypadOpen
                    ? "bg-blue-600/30 text-blue-300 border-blue-500/50"
                    : "bg-white/5 hover:bg-white/10 text-slate-300 border-white/10"
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Opacity Control slider for transparency over canvas */}
          {!isMobile && (
            <div className="pt-1 flex items-center justify-between text-[10px] text-slate-500 font-mono shrink-0">
              <span>Opacity</span>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0.3"
                  max="1.0"
                  step="0.05"
                  value={opacity}
                  onChange={(e) => setOpacity(parseFloat(e.target.value))}
                  className="w-16 sm:w-20 accent-blue-500 h-1 bg-slate-800 rounded cursor-pointer"
                />
                <span>{Math.round(opacity * 100)}%</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Resize Grip Handles (Bottom-Right corner, Right edge, Bottom edge) */}
      {!isMobile && (
        <>
          {/* Right edge resize strip */}
          <div
            onMouseDown={(e) => {
              e.stopPropagation();
              startResize("width", e.clientX, e.clientY);
            }}
            className="absolute top-8 right-0 bottom-6 w-2 cursor-ew-resize hover:bg-blue-500/30 transition-colors rounded-r-2xl"
            title="Drag horizontally to resize width"
          />

          {/* Bottom edge resize strip */}
          <div
            onMouseDown={(e) => {
              e.stopPropagation();
              startResize("height", e.clientX, e.clientY);
            }}
            className="absolute left-6 right-6 bottom-0 h-2 cursor-ns-resize hover:bg-blue-500/30 transition-colors rounded-b-2xl"
            title="Drag vertically to resize height"
          />

          {/* Bottom-Right corner handle */}
          <div
            onMouseDown={(e) => {
              e.stopPropagation();
              startResize("both", e.clientX, e.clientY);
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
              if (e.touches.length === 1) {
                startResize("both", e.touches[0].clientX, e.touches[0].clientY);
              }
            }}
            className="absolute bottom-1 right-1 p-1 cursor-nwse-resize text-slate-500 hover:text-blue-400 active:text-blue-300 transition-colors select-none touch-none group-hover/window:opacity-100 opacity-60"
            title="Drag corner to freely resize window"
          >
            <CornerDownRight className="w-3.5 h-3.5" />
          </div>
        </>
      )}
    </div>
  );
};
