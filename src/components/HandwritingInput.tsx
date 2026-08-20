import React, { useRef, useState, useEffect } from "react";
import {
  PenTool,
  Eraser,
  RotateCcw,
  Sparkles,
  Check,
  X,
  Loader2,
  AlertCircle,
  HelpCircle,
} from "lucide-react";

interface HandwritingInputProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyEquation: (expression: string, latex?: string) => void;
}

export const HandwritingInput: React.FC<HandwritingInputProps> = ({
  isOpen,
  onClose,
  onApplyEquation,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<"pen" | "eraser">("pen");
  const [lineWidth, setLineWidth] = useState(3);
  const [strokeHistory, setStrokeHistory] = useState<ImageData[]>([]);

  // Recognition state
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [recognizedExpr, setRecognizedExpr] = useState<string>("");
  const [recognizedLatex, setRecognizedLatex] = useState<string>("");
  const [detectedName, setDetectedName] = useState<string>("");
  const [confidence, setConfidence] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Setup canvas resolution and default state
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.scale(dpr, dpr);
      ctx.fillStyle = "#18181b"; // Dark zinc drawing pad
      ctx.fillRect(0, 0, rect.width, rect.height);

      // Save initial blank state
      const initialData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      setStrokeHistory([initialData]);
    }, 50);

    return () => clearTimeout(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  // Drawing event handlers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.lineWidth = tool === "eraser" ? lineWidth * 6 : lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = tool === "eraser" ? "#18181b" : "#38bdf8"; // Cyan strokes

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const state = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setStrokeHistory((prev) => [...prev.slice(-15), state]);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    ctx.fillStyle = "#18181b";
    ctx.fillRect(0, 0, rect.width, rect.height);
    setStrokeHistory([]);
    setRecognizedExpr("");
    setRecognizedLatex("");
    setConfidence(null);
    setError(null);
  };

  const handleUndo = () => {
    if (strokeHistory.length <= 1) {
      handleClear();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const nextHistory = [...strokeHistory];
    nextHistory.pop(); // Remove current
    const previous = nextHistory[nextHistory.length - 1];

    if (previous) {
      ctx.putImageData(previous, 0, 0);
      setStrokeHistory(nextHistory);
    }
  };

  // Recognize Handwriting via Server Gemini Vision API
  const handleRecognize = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsRecognizing(true);
    setError(null);

    try {
      const dataUrl = canvas.toDataURL("image/png");

      const response = await fetch("/api/gemini/recognize-handwriting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: dataUrl }),
      });

      const data = await response.json();

      if (data.success) {
        setRecognizedExpr(data.rawExpression || "");
        setRecognizedLatex(data.latex || "");
        setDetectedName(data.detectedName || "Transcribed Equation");
        setConfidence(data.confidence || 0.95);
      } else if (data.offline) {
        // Offline fallback
        setError("Gemini API key is not configured. You can type equation directly or insert math symbols below.");
        setRecognizedExpr("x^2 - 4");
        setRecognizedLatex("f(x) = x^2 - 4");
      } else {
        setError(data.error || "Could not recognize handwriting. Please redraw clearly.");
      }
    } catch (err: any) {
      console.error("Handwriting recognition error:", err);
      setError("Network or transcription error. Please try again.");
    } finally {
      setIsRecognizing(false);
    }
  };

  const handleApply = () => {
    if (!recognizedExpr) return;
    onApplyEquation(recognizedExpr, recognizedLatex);
    onClose();
  };

  const handleSymbolInsert = (symbol: string) => {
    setRecognizedExpr((prev) => (prev ? `${prev} ${symbol}` : symbol));
  };

  return (
    <div
      id="handwriting-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-200 select-none"
    >
      <div
        id="handwriting-modal-container"
        className="w-full max-w-2xl bg-[#0C0C0E] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-[#0C0C0E]">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400">
              <PenTool className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wide">
                Handwritten Equation Recognition
              </h3>
              <p className="text-xs text-slate-400">
                Write algebraic formulas with your pen/mouse for real-time AI transcription & plotting
              </p>
            </div>
          </div>
          <button
            id="btn-close-handwriting"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-5 py-3 bg-[#09090B] border-b border-white/10 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <button
              id="btn-tool-pen"
              onClick={() => setTool("pen")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer ${
                tool === "pen"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                  : "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/5"
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Pen</span>
            </button>
            <button
              id="btn-tool-eraser"
              onClick={() => setTool("eraser")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer ${
                tool === "eraser"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                  : "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/5"
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Eraser</span>
            </button>
            <button
              id="btn-tool-undo"
              onClick={handleUndo}
              className="p-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl transition-colors border border-white/5 cursor-pointer"
              title="Undo Stroke"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              id="btn-tool-clear"
              onClick={handleClear}
              className="px-3 py-1.5 bg-white/5 hover:bg-rose-950/50 hover:text-rose-300 text-slate-400 rounded-xl transition-colors border border-white/5 cursor-pointer font-medium"
            >
              Clear
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400">Thickness:</span>
            <input
              type="range"
              min="2"
              max="8"
              value={lineWidth}
              onChange={(e) => setLineWidth(parseInt(e.target.value))}
              className="w-20 accent-blue-500 h-1 bg-white/10 rounded cursor-pointer"
            />
          </div>
        </div>

        {/* Drawing Pad Canvas */}
        <div className="p-5 flex-1 bg-[#09090B] flex flex-col items-center justify-center">
          <div className="w-full h-64 relative rounded-2xl border border-white/10 overflow-hidden shadow-inner bg-[#18181B]">
            <canvas
              ref={canvasRef}
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
              className="w-full h-full cursor-crosshair touch-none"
            />

            {/* Grid watermark background */}
            <div className="absolute top-3 left-4 pointer-events-none text-[11px] font-mono text-slate-500">
              Draw: e.g. y = x² - 3x + 2, sin(2x), √(x+4)
            </div>
          </div>

          {/* Quick Math Symbols palette */}
          <div className="w-full mt-3.5 flex flex-wrap items-center gap-1.5 justify-center text-xs">
            <span className="text-[11px] text-slate-400 font-mono">Insert:</span>
            {["x^2", "x^3", "sqrt(x)", "sin(x)", "cos(x)", "tan(x)", "exp(x)", "log(x)", "pi", "+", "-", "*", "/", "(", ")"].map(
              (sym) => (
                <button
                  key={sym}
                  onClick={() => handleSymbolInsert(sym)}
                  className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg font-mono text-[11px] border border-white/10 transition-colors cursor-pointer"
                >
                  {sym}
                </button>
              )
            )}
          </div>
        </div>

        {/* Transcription Output & AI Result */}
        <div className="px-6 py-4 bg-[#0C0C0E] border-t border-white/10 space-y-3">
          {error && (
            <div className="p-3 bg-rose-950/40 border border-rose-800/40 rounded-xl text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {recognizedExpr && (
            <div className="p-3.5 bg-slate-900/80 border border-white/10 rounded-2xl space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-emerald-400">
                  {detectedName || "Recognized Expression"}
                </span>
                {confidence && (
                  <span className="font-mono text-[11px] text-slate-400">
                    Confidence: {(confidence * 100).toFixed(0)}%
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={recognizedExpr}
                  onChange={(e) => setRecognizedExpr(e.target.value)}
                  className="flex-1 bg-[#18181B] font-mono text-sm text-blue-300 px-3.5 py-2 rounded-xl border border-white/10 focus:outline-none focus:border-blue-500"
                  placeholder="Parsed expression"
                />
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center justify-between pt-1">
            <button
              id="btn-ai-transcribe"
              onClick={handleRecognize}
              disabled={isRecognizing}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg shadow-blue-600/20 transition-all cursor-pointer hover:scale-[1.01]"
            >
              {isRecognizing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>AI Transcribing Strokes...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>Transcribe with Gemini AI</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="btn-apply-handwriting-graph"
                onClick={handleApply}
                disabled={!recognizedExpr}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg shadow-blue-600/20 transition-all cursor-pointer hover:scale-[1.01]"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Graph Equation</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
