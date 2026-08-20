import React from "react";
import { Delete, CornerDownLeft, X } from "lucide-react";

interface KeypadProps {
  onInsert: (value: string) => void;
  onDelete: () => void;
  onClear: () => void;
  isOpen: boolean;
  onClose: () => void;
}

export const Keypad: React.FC<KeypadProps> = ({
  onInsert,
  onDelete,
  onClear,
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  const keyGroups = [
    ["x", "y", "(", ")", "^2", "^"],
    ["sin", "cos", "tan", "sqrt", "abs", "/"],
    ["7", "8", "9", "*", "pi", "e"],
    ["4", "5", "6", "-", "ln", "log"],
    ["1", "2", "3", "+", "exp", "."],
    ["0", "00", "DEL", "CLEAR"],
  ];

  return (
    <div
      id="virtual-math-keypad"
      className="fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0C0C0E]/98 backdrop-blur-xl border border-white/15 p-3.5 sm:p-4 rounded-2xl shadow-2xl w-[calc(100%-1.25rem)] max-w-lg animate-in slide-in-from-bottom-4 duration-200 select-none"
    >
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-xs">
        <span className="font-bold text-slate-200 uppercase tracking-wide flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-blue-500" />
          <span>Virtual Math Keypad</span>
        </span>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-6 gap-1 sm:gap-1.5 text-xs font-mono">
        {/* Row 1 */}
        <button onClick={() => onInsert("x")} className="btn-key">x</button>
        <button onClick={() => onInsert("y")} className="btn-key">y</button>
        <button onClick={() => onInsert("(")} className="btn-key">(</button>
        <button onClick={() => onInsert(")")} className="btn-key">)</button>
        <button onClick={() => onInsert("^2")} className="btn-key">x²</button>
        <button onClick={() => onInsert("^")} className="btn-key">xʸ</button>

        {/* Row 2 */}
        <button onClick={() => onInsert("sin(")} className="btn-key font-sans">sin</button>
        <button onClick={() => onInsert("cos(")} className="btn-key font-sans">cos</button>
        <button onClick={() => onInsert("tan(")} className="btn-key font-sans">tan</button>
        <button onClick={() => onInsert("sqrt(")} className="btn-key">√</button>
        <button onClick={() => onInsert("abs(")} className="btn-key">|x|</button>
        <button onClick={() => onInsert("/")} className="btn-key text-blue-400 font-bold">÷</button>

        {/* Row 3 */}
        <button onClick={() => onInsert("7")} className="btn-num">7</button>
        <button onClick={() => onInsert("8")} className="btn-num">8</button>
        <button onClick={() => onInsert("9")} className="btn-num">9</button>
        <button onClick={() => onInsert("*")} className="btn-key text-blue-400 font-bold">×</button>
        <button onClick={() => onInsert("pi")} className="btn-key">π</button>
        <button onClick={() => onInsert("e")} className="btn-key">e</button>

        {/* Row 4 */}
        <button onClick={() => onInsert("4")} className="btn-num">4</button>
        <button onClick={() => onInsert("5")} className="btn-num">5</button>
        <button onClick={() => onInsert("6")} className="btn-num">6</button>
        <button onClick={() => onInsert("-")} className="btn-key text-blue-400 font-bold">−</button>
        <button onClick={() => onInsert("ln(")} className="btn-key font-sans">ln</button>
        <button onClick={() => onInsert("exp(")} className="btn-key font-sans">eˣ</button>

        {/* Row 5 */}
        <button onClick={() => onInsert("1")} className="btn-num">1</button>
        <button onClick={() => onInsert("2")} className="btn-num">2</button>
        <button onClick={() => onInsert("3")} className="btn-num">3</button>
        <button onClick={() => onInsert("+")} className="btn-key text-blue-400 font-bold">+</button>
        <button onClick={() => onInsert(".")} className="btn-num">.</button>
        <button onClick={onDelete} className="btn-key bg-white/5 text-rose-400 hover:bg-rose-950/40 active:bg-rose-950/60 cursor-pointer">
          <Delete className="w-3.5 h-3.5 mx-auto" />
        </button>

        {/* Row 6 */}
        <button onClick={() => onInsert("0")} className="btn-num col-span-2">0</button>
        <button onClick={() => onInsert("00")} className="btn-num">00</button>
        <button onClick={onClear} className="btn-key col-span-2 text-rose-400 bg-rose-950/30 hover:bg-rose-950/50 active:bg-rose-950/70 cursor-pointer">CLEAR</button>
        <button onClick={onClose} className="btn-key bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-bold cursor-pointer">DONE</button>
      </div>

      <style>{`
        .btn-key {
          padding: 9px 2px;
          min-height: 38px;
          background: rgba(255, 255, 255, 0.05);
          color: #cbd5e1;
          border-radius: 8px;
          text-align: center;
          transition: all 0.1s ease;
          border: 1px solid rgba(255, 255, 255, 0.06);
          cursor: pointer;
          user-select: none;
          touch-action: manipulation;
        }
        .btn-key:hover {
          background: rgba(255, 255, 255, 0.12);
          color: #ffffff;
        }
        .btn-key:active {
          transform: scale(0.95);
          background: rgba(255, 255, 255, 0.18);
        }
        .btn-num {
          padding: 9px 2px;
          min-height: 38px;
          background: #18181b;
          color: #f8fafc;
          font-weight: bold;
          border-radius: 8px;
          text-align: center;
          transition: all 0.1s ease;
          border: 1px solid rgba(255, 255, 255, 0.1);
          cursor: pointer;
          user-select: none;
          touch-action: manipulation;
        }
        .btn-num:hover {
          background: #27272a;
          border-color: rgba(255, 255, 255, 0.2);
        }
        .btn-num:active {
          transform: scale(0.95);
          background: #3f3f46;
        }
      `}</style>
    </div>
  );
};
