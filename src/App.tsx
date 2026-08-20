import React, { useState, useEffect } from "react";
import {
  FunctionItem,
  ParameterSlider,
  SavedEquation,
  CriticalPoint,
} from "./types";
import {
  loadSavedEquations,
  saveSavedEquations,
  loadTheme,
  saveTheme,
} from "./utils/storage";
import { CartesianCanvas } from "./components/CartesianCanvas";
import { EquationList } from "./components/EquationList";
import { AIGuidePanel } from "./components/AIGuidePanel";
import { HandwritingInput } from "./components/HandwritingInput";
import { NotebookDrawer } from "./components/NotebookDrawer";
import { Keypad } from "./components/Keypad";
import { FloatingFormulaBar } from "./components/FloatingFormulaBar";
import {
  Sparkles,
  PenTool,
  BookOpen,
  Sun,
  Moon,
  Keyboard,
  Crosshair,
  Calculator,
  LineChart,
  Maximize2,
  LayoutGrid,
} from "lucide-react";

export default function App() {
  // Theme state
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  // Formula window mode: "floating" (default) or "docked"
  const [formulaWindowMode, setFormulaWindowMode] = useState<"floating" | "docked">("floating");

  // Functions state
  const [functions, setFunctions] = useState<FunctionItem[]>([
    {
      id: "fn-1",
      expression: "x^3 - 3*x",
      color: "#38bdf8",
      visible: true,
      lineWidth: 2.5,
      showDerivative: false,
      showIntegral: false,
      integralFrom: -2,
      integralTo: 2,
      showTangent: false,
      tangentAtX: 1,
    },
    {
      id: "fn-2",
      expression: "2*sin(x)",
      color: "#f59e0b",
      visible: true,
      lineWidth: 2.5,
      showDerivative: false,
      showIntegral: false,
    },
  ]);
  const [activeFunctionId, setActiveFunctionId] = useState<string>("fn-1");

  // Interactive Parameter Sliders (e.g. a, b, c)
  const [sliders, setSliders] = useState<Record<string, ParameterSlider>>({});

  // Saved Equations Notebook state
  const [savedEquations, setSavedEquations] = useState<SavedEquation[]>(loadSavedEquations());
  const [isNotebookOpen, setIsNotebookOpen] = useState(false);

  // AI Guide state
  const [isAIGuideOpen, setIsAIGuideOpen] = useState(false);
  const [aiGuideMode, setAiGuideMode] = useState<"guided" | "practice">("guided");

  // Handwriting Modal state
  const [isHandwritingOpen, setIsHandwritingOpen] = useState(false);

  // Keypad state
  const [isKeypadOpen, setIsKeypadOpen] = useState(false);

  // Canvas Settings
  const [showCriticalPoints, setShowCriticalPoints] = useState(true);
  const [showTraceCursor, setShowTraceCursor] = useState(true);

  // Mobile View Tab State ("graph" | "equations" | "ai" | "notebook")
  const [mobileTab, setMobileTab] = useState<"graph" | "equations" | "ai" | "notebook">("graph");

  // Load theme on startup
  useEffect(() => {
    const saved = loadTheme();
    setTheme(saved);
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    saveTheme(next);
  };

  const activeFunction = functions.find((f) => f.id === activeFunctionId) || functions[0] || null;

  // Open AI Guide with specific function
  const handleOpenAIExplain = (fn: FunctionItem) => {
    setActiveFunctionId(fn.id);
    setIsAIGuideOpen(true);
    setMobileTab("ai");
  };

  // Save to Notebook
  const handleSaveToNotebook = (fn: FunctionItem) => {
    const newSaved: SavedEquation = {
      id: `eq-${Date.now()}`,
      title: fn.expression ? `f(x) = ${fn.expression}` : "Untitled Equation",
      expression: fn.expression || "x^2",
      description: "Saved from active graphing calculator session.",
      tags: ["Custom", "Graph"],
      createdAt: Date.now(),
      color: fn.color,
      category: "Custom",
    };
    const updated = [newSaved, ...savedEquations];
    setSavedEquations(updated);
    saveSavedEquations(updated);
    setIsNotebookOpen(true);
  };

  // Apply Equation from Notebook or Preset
  const handleSelectEquationFromNotebook = (eq: SavedEquation) => {
    const newFn: FunctionItem = {
      id: `fn-${Date.now()}`,
      expression: eq.expression,
      color: eq.color || "#38bdf8",
      visible: true,
      lineWidth: 2.5,
    };
    setFunctions((prev) => [newFn, ...prev]);
    setActiveFunctionId(newFn.id);
    setMobileTab("graph");
  };

  // Apply Handwritten Equation
  const handleApplyHandwriting = (expression: string) => {
    const newFn: FunctionItem = {
      id: `fn-${Date.now()}`,
      expression,
      color: "#38bdf8",
      visible: true,
      lineWidth: 2.5,
    };
    setFunctions((prev) => [newFn, ...prev]);
    setActiveFunctionId(newFn.id);
    setMobileTab("graph");
  };

  // Keypad inserter into active function
  const handleKeypadInsert = (text: string) => {
    if (!activeFunctionId) return;
    setFunctions((prev) =>
      prev.map((fn) => {
        if (fn.id !== activeFunctionId) return fn;
        return {
          ...fn,
          expression: fn.expression + text,
        };
      })
    );
  };

  const handleKeypadDelete = () => {
    if (!activeFunctionId) return;
    setFunctions((prev) =>
      prev.map((fn) => {
        if (fn.id !== activeFunctionId) return fn;
        return {
          ...fn,
          expression: fn.expression.slice(0, -1),
        };
      })
    );
  };

  const handleKeypadClear = () => {
    if (!activeFunctionId) return;
    setFunctions((prev) =>
      prev.map((fn) => {
        if (fn.id !== activeFunctionId) return fn;
        return {
          ...fn,
          expression: "",
        };
      })
    );
  };

  return (
    <div
      id="app-root-container"
      className={`w-screen h-screen flex flex-col overflow-hidden font-sans ${
        theme === "dark" ? "bg-zinc-950 text-zinc-100 dark" : "bg-slate-50 text-zinc-900"
      }`}
    >
      {/* Top Application Header */}
      <header
        id="top-nav-bar"
        className="h-14 sm:h-16 border-b border-white/10 bg-[#09090B] px-3.5 sm:px-6 flex items-center justify-between shrink-0 z-30 select-none"
      >
        {/* Brand & Title */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <h1 className="text-sm sm:text-base md:text-lg font-semibold tracking-tight text-white flex items-center">
            <span>Cartesian<span className="text-blue-400">.ai</span></span>
          </h1>
        </div>

        {/* Action Controls & Features */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Quick Header Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Floating Formula Window vs Docked Sidebar Mode Toggle */}
            <button
              id="btn-nav-floating-toggle"
              onClick={() => setFormulaWindowMode(formulaWindowMode === "floating" ? "docked" : "floating")}
              title={formulaWindowMode === "floating" ? "Dock equations to sidebar" : "Float formula window over canvas"}
              className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                formulaWindowMode === "floating"
                  ? "bg-blue-600/20 text-blue-300 border-blue-500/50 shadow-lg shadow-blue-600/20"
                  : "bg-white/5 hover:bg-white/10 text-slate-300 border-white/10"
              }`}
            >
              {formulaWindowMode === "floating" ? (
                <Maximize2 className="w-3.5 h-3.5 text-blue-400" />
              ) : (
                <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{formulaWindowMode === "floating" ? "Floating HUD" : "Docked Panel"}</span>
            </button>

            <button
              id="btn-nav-handwriting"
              onClick={() => setIsHandwritingOpen(true)}
              title="Handwriting Input"
              className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-medium bg-white/5 hover:bg-white/10 active:bg-white/20 text-slate-200 border border-white/10 transition-all cursor-pointer"
            >
              <PenTool className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden sm:inline">Handwrite</span>
            </button>

            <button
              id="btn-nav-keypad-toggle"
              onClick={() => setIsKeypadOpen(!isKeypadOpen)}
              title="Virtual Math Keypad"
              className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                isKeypadOpen
                  ? "bg-blue-600/20 text-blue-300 border-blue-500/50 shadow-lg shadow-blue-600/20"
                  : "bg-white/5 hover:bg-white/10 text-slate-300 border-white/10"
              }`}
            >
              <Keyboard className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden md:inline">Keypad</span>
            </button>

            {/* Theme Toggle Button */}
            <button
              id="btn-header-theme"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="p-2 text-slate-400 hover:bg-white/5 active:bg-white/15 hover:text-slate-200 rounded-full transition-all cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-blue-400" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Area: Responsive Desktop vs Mobile */}
      <main id="main-workspace-area" className="flex-1 flex overflow-hidden relative bg-[#09090B]">
        {/* DESKTOP LAYOUT (Screen >= md: 768px) */}
        <div className="hidden md:flex flex-1 overflow-hidden relative">
          {/* Left Side Icon Dock */}
          <aside
            id="left-icon-dock"
            className="w-16 border-r border-white/10 flex flex-col items-center py-5 gap-4 bg-[#0C0C0E] shrink-0 z-20"
          >
            {/* Handwriting Tool */}
            <button
              id="dock-btn-handwrite"
              onClick={() => setIsHandwritingOpen(true)}
              title="Handwritten Equation Capture"
              className="p-3 bg-blue-500/10 hover:bg-blue-500/20 rounded-xl text-blue-400 border border-blue-500/20 cursor-pointer transition-all hover:scale-105"
            >
              <PenTool className="w-5 h-5" />
            </button>

            {/* AI Guide / Tutor */}
            <button
              id="dock-btn-ai"
              onClick={() => setIsAIGuideOpen(!isAIGuideOpen)}
              title="Gemini AI Step-by-Step Guide"
              className={`p-3 rounded-xl transition-all cursor-pointer ${
                isAIGuideOpen
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              <Sparkles className="w-5 h-5" />
            </button>

            {/* Floating Formula HUD vs Docked Toggle */}
            <button
              id="dock-btn-float-toggle"
              onClick={() => setFormulaWindowMode(formulaWindowMode === "floating" ? "docked" : "floating")}
              title={formulaWindowMode === "floating" ? "Switch to Docked Sidebar Mode" : "Float Formula Window over Canvas"}
              className={`p-3 rounded-xl transition-all cursor-pointer ${
                formulaWindowMode === "floating"
                  ? "bg-blue-600/20 text-blue-300 border border-blue-500/30 shadow-md shadow-blue-500/10"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              {formulaWindowMode === "floating" ? <Maximize2 className="w-5 h-5" /> : <LayoutGrid className="w-5 h-5" />}
            </button>

            {/* Offline Notebook & Presets */}
            <button
              id="dock-btn-notebook"
              onClick={() => setIsNotebookOpen(true)}
              title="Equation Notebook & Preset Library"
              className="p-3 text-slate-400 hover:bg-white/5 hover:text-slate-200 rounded-xl transition-all cursor-pointer"
            >
              <BookOpen className="w-5 h-5" />
            </button>

            {/* Virtual Math Keypad */}
            <button
              id="dock-btn-keypad"
              onClick={() => setIsKeypadOpen(!isKeypadOpen)}
              title="Virtual Math Keypad"
              className={`p-3 rounded-xl transition-all cursor-pointer ${
                isKeypadOpen
                  ? "bg-blue-600/20 text-blue-300 border border-blue-500/30"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              <Keyboard className="w-5 h-5" />
            </button>

            {/* Critical Points Toggle */}
            <button
              id="dock-btn-critical-points"
              onClick={() => setShowCriticalPoints(!showCriticalPoints)}
              title={showCriticalPoints ? "Hide Critical Points" : "Show Critical Points (Roots & Extrema)"}
              className={`p-3 rounded-xl transition-all cursor-pointer ${
                showCriticalPoints
                  ? "text-emerald-400 bg-emerald-500/10 border border-emerald-500/20"
                  : "text-slate-500 hover:bg-white/5 hover:text-slate-300"
              }`}
            >
              <Crosshair className="w-5 h-5" />
            </button>

            {/* Bottom Dock Actions */}
            <div className="mt-auto flex flex-col items-center gap-3">
              <button
                id="dock-btn-theme"
                onClick={toggleTheme}
                title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                className="p-3 text-slate-400 hover:bg-white/5 hover:text-slate-200 rounded-xl transition-all cursor-pointer"
              >
                {theme === "dark" ? <Sun className="w-5 h-5 text-amber-300" /> : <Moon className="w-5 h-5 text-blue-400" />}
              </button>
            </div>
          </aside>

          {/* Left Side: Equation List & Parameter Sliders (Docked Mode) */}
          {formulaWindowMode === "docked" && (
            <EquationList
              functions={functions}
              setFunctions={setFunctions}
              activeFunctionId={activeFunctionId}
              setActiveFunctionId={setActiveFunctionId}
              sliders={sliders}
              setSliders={setSliders}
              onOpenAIExplain={handleOpenAIExplain}
              onSaveToNotebook={handleSaveToNotebook}
              onOpenHandwriting={() => setIsHandwritingOpen(true)}
              onToggleFloatMode={() => setFormulaWindowMode("floating")}
              isFloatingMode={false}
            />
          )}

          {/* Center: High-Precision Cartesian Coordinate Canvas */}
          <div
            className="flex-1 relative h-full bg-[#09090B] overflow-hidden"
            style={{
              backgroundImage: "radial-gradient(#1E293B 1px, transparent 1px)",
              backgroundSize: "40px 40px",
            }}
          >
            {/* Floating Formula Window over Canvas (Desktop Floating Mode) */}
            {formulaWindowMode === "floating" && (
              <FloatingFormulaBar
                functions={functions}
                setFunctions={setFunctions}
                activeFunctionId={activeFunctionId}
                setActiveFunctionId={setActiveFunctionId}
                sliders={sliders}
                setSliders={setSliders}
                onOpenAIExplain={handleOpenAIExplain}
                onSaveToNotebook={handleSaveToNotebook}
                onOpenHandwriting={() => setIsHandwritingOpen(true)}
                onToggleKeypad={() => setIsKeypadOpen(!isKeypadOpen)}
                isKeypadOpen={isKeypadOpen}
                onDockSidebar={() => setFormulaWindowMode("docked")}
                isMobile={false}
              />
            )}

            <CartesianCanvas
              functions={functions}
              sliders={sliders}
              activeFunctionId={activeFunctionId}
              theme={theme}
              showCriticalPoints={showCriticalPoints}
              showTraceCursor={showTraceCursor}
            />
          </div>

          {/* Right Side: AI Guide Panel (Togglable) */}
          {isAIGuideOpen && (
            <AIGuidePanel
              isOpen={isAIGuideOpen}
              onClose={() => setIsAIGuideOpen(false)}
              activeFunction={activeFunction}
              mode={aiGuideMode}
              setMode={setAiGuideMode}
            />
          )}
        </div>

        {/* MOBILE LAYOUT (Screen < md: 768px) */}
        <div className="flex md:hidden flex-1 flex-col overflow-hidden relative">
          {/* Active View on Mobile */}
          {mobileTab === "graph" && (
            <div className="flex-1 relative w-full h-full overflow-hidden bg-[#09090B]">
              {/* Mobile Floating Formula Bar over Canvas */}
              <FloatingFormulaBar
                functions={functions}
                setFunctions={setFunctions}
                activeFunctionId={activeFunctionId}
                setActiveFunctionId={setActiveFunctionId}
                sliders={sliders}
                setSliders={setSliders}
                onOpenAIExplain={handleOpenAIExplain}
                onSaveToNotebook={handleSaveToNotebook}
                onOpenHandwriting={() => setIsHandwritingOpen(true)}
                onToggleKeypad={() => setIsKeypadOpen(!isKeypadOpen)}
                isKeypadOpen={isKeypadOpen}
                isMobile={true}
              />

              <CartesianCanvas
                functions={functions}
                sliders={sliders}
                activeFunctionId={activeFunctionId}
                theme={theme}
                showCriticalPoints={showCriticalPoints}
                showTraceCursor={showTraceCursor}
              />

              {/* Mobile Floating Action Cluster (Bottom Left) */}
              <div className="absolute bottom-4 left-3 flex items-center gap-2 z-20">
                <button
                  onClick={() => setIsHandwritingOpen(true)}
                  title="Handwrite Formula"
                  className="p-2.5 bg-blue-600/90 text-white rounded-full shadow-lg shadow-blue-600/30 border border-blue-400/30 active:scale-90 transition-transform cursor-pointer"
                >
                  <PenTool className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsKeypadOpen(!isKeypadOpen)}
                  title="Virtual Math Keypad"
                  className={`p-2.5 rounded-full shadow-lg border active:scale-90 transition-transform cursor-pointer ${
                    isKeypadOpen
                      ? "bg-blue-600 text-white border-blue-400"
                      : "bg-slate-900/90 text-slate-200 border-white/15"
                  }`}
                >
                  <Keyboard className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setShowCriticalPoints(!showCriticalPoints)}
                  title="Toggle Extrema & Roots"
                  className={`p-2.5 rounded-full shadow-lg border active:scale-90 transition-transform cursor-pointer ${
                    showCriticalPoints
                      ? "bg-emerald-600/90 text-white border-emerald-400"
                      : "bg-slate-900/90 text-slate-400 border-white/15"
                  }`}
                >
                  <Crosshair className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {mobileTab === "equations" && (
            <div className="flex-1 overflow-hidden bg-[#0C0C0E]">
              <EquationList
                functions={functions}
                setFunctions={setFunctions}
                activeFunctionId={activeFunctionId}
                setActiveFunctionId={setActiveFunctionId}
                sliders={sliders}
                setSliders={setSliders}
                onOpenAIExplain={handleOpenAIExplain}
                onSaveToNotebook={handleSaveToNotebook}
                onOpenHandwriting={() => setIsHandwritingOpen(true)}
                onToggleFloatMode={() => setMobileTab("graph")}
                isFloatingMode={false}
              />
            </div>
          )}

          {mobileTab === "ai" && (
            <div className="flex-1 overflow-hidden bg-[#0C0C0E]">
              <AIGuidePanel
                isOpen={true}
                onClose={() => setMobileTab("graph")}
                activeFunction={activeFunction}
                mode={aiGuideMode}
                setMode={setAiGuideMode}
              />
            </div>
          )}

          {mobileTab === "notebook" && (
            <div className="flex-1 overflow-hidden bg-[#0C0C0E]">
              <NotebookDrawer
                isOpen={true}
                isInline={true}
                onClose={() => setMobileTab("graph")}
                savedEquations={savedEquations}
                onSelectEquation={handleSelectEquationFromNotebook}
                onDeleteEquation={(id) => {
                  const updated = savedEquations.filter((e) => e.id !== id);
                  setSavedEquations(updated);
                  saveSavedEquations(updated);
                }}
                onImportEquations={(imported) => {
                  const updated = [...imported, ...savedEquations];
                  setSavedEquations(updated);
                  saveSavedEquations(updated);
                }}
              />
            </div>
          )}

          {/* Mobile Bottom Navigation Bar */}
          <nav
            id="mobile-bottom-nav"
            className="h-14 bg-[#0C0C0E]/98 backdrop-blur-xl border-t border-white/10 flex items-center justify-around px-2 z-30 shrink-0 select-none pb-safe"
          >
            {/* 1. Graph Tab */}
            <button
              id="mobile-nav-graph"
              onClick={() => setMobileTab("graph")}
              className={`flex flex-col items-center justify-center flex-1 py-1 gap-0.5 transition-all cursor-pointer ${
                mobileTab === "graph" ? "text-blue-400 font-bold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <div className={`p-1 rounded-full ${mobileTab === "graph" ? "bg-blue-500/15" : ""}`}>
                <LineChart className="w-4 h-4" />
              </div>
              <span className="text-[10px] tracking-tight">Graph</span>
            </button>

            {/* 2. Formulas Tab */}
            <button
              id="mobile-nav-formulas"
              onClick={() => setMobileTab("equations")}
              className={`flex flex-col items-center justify-center flex-1 py-1 gap-0.5 transition-all cursor-pointer relative ${
                mobileTab === "equations" ? "text-blue-400 font-bold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <div className={`p-1 rounded-full ${mobileTab === "equations" ? "bg-blue-500/15" : ""}`}>
                <Calculator className="w-4 h-4" />
              </div>
              <span className="text-[10px] tracking-tight">Formulas</span>
              {functions.length > 0 && (
                <span className="absolute top-1 right-3.5 bg-blue-600 text-white text-[9px] w-3.5 h-3.5 rounded-full flex items-center justify-center font-bold">
                  {functions.length}
                </span>
              )}
            </button>

            {/* 3. AI Guide Tab */}
            <button
              id="mobile-nav-ai"
              onClick={() => {
                setMobileTab("ai");
                setIsAIGuideOpen(true);
              }}
              className={`flex flex-col items-center justify-center flex-1 py-1 gap-0.5 transition-all cursor-pointer ${
                mobileTab === "ai" ? "text-blue-400 font-bold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <div className={`p-1 rounded-full ${mobileTab === "ai" ? "bg-blue-500/15 text-blue-300" : ""}`}>
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="text-[10px] tracking-tight">AI Guide</span>
            </button>

            {/* 4. Saved & Presets Tab */}
            <button
              id="mobile-nav-saved"
              onClick={() => setMobileTab("notebook")}
              className={`flex flex-col items-center justify-center flex-1 py-1 gap-0.5 transition-all cursor-pointer ${
                mobileTab === "notebook" ? "text-blue-400 font-bold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <div className={`p-1 rounded-full ${mobileTab === "notebook" ? "bg-blue-500/15" : ""}`}>
                <BookOpen className="w-4 h-4" />
              </div>
              <span className="text-[10px] tracking-tight">Saved</span>
            </button>
          </nav>
        </div>

        {/* Floating Virtual Math Keypad */}
        <Keypad
          isOpen={isKeypadOpen}
          onClose={() => setIsKeypadOpen(false)}
          onInsert={handleKeypadInsert}
          onDelete={handleKeypadDelete}
          onClear={handleKeypadClear}
        />
      </main>

      {/* Footer Bar (Desktop Only) */}
      <footer
        id="app-status-footer"
        className="hidden md:flex h-9 bg-[#070708] border-t border-white/5 px-6 items-center justify-between text-[10px] text-slate-500 uppercase tracking-[0.2em] shrink-0 select-none"
      >
        <div className="flex items-center gap-2">
          <span>Engine Status:</span>
          <span className="text-emerald-400 font-semibold lowercase tracking-normal">
            ● Real-Time Ready
          </span>
        </div>
        <div>Cartesian.ai • Workspace</div>
        <div className="flex items-center gap-1.5 text-slate-400">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping" />
          <span>All formulas synced for offline use</span>
        </div>
      </footer>

      {/* Handwriting Modal */}
      <HandwritingInput
        isOpen={isHandwritingOpen}
        onClose={() => setIsHandwritingOpen(false)}
        onApplyEquation={handleApplyHandwriting}
      />

      {/* Offline Notebook & Presets Drawer (Desktop slide-over) */}
      {isNotebookOpen && (
        <NotebookDrawer
          isOpen={isNotebookOpen}
          onClose={() => setIsNotebookOpen(false)}
          savedEquations={savedEquations}
          onSelectEquation={handleSelectEquationFromNotebook}
          onDeleteEquation={(id) => {
            const updated = savedEquations.filter((e) => e.id !== id);
            setSavedEquations(updated);
            saveSavedEquations(updated);
          }}
          onImportEquations={(imported) => {
            const updated = [...imported, ...savedEquations];
            setSavedEquations(updated);
            saveSavedEquations(updated);
          }}
        />
      )}
    </div>
  );
}
