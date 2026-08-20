import React, { useState } from "react";
import { SavedEquation } from "../types";
import { PRESET_LIBRARY } from "../utils/mathEngine";
import { MathFormulaDisplay } from "./MathFormulaDisplay";
import {
  Bookmark,
  Search,
  Tag,
  Plus,
  Trash2,
  Download,
  Upload,
  BookOpen,
  Sparkles,
  ExternalLink,
  FolderOpen,
} from "lucide-react";

interface NotebookDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  savedEquations: SavedEquation[];
  onSelectEquation: (eq: SavedEquation) => void;
  onDeleteEquation: (id: string) => void;
  onImportEquations: (imported: SavedEquation[]) => void;
  isInline?: boolean;
}

export const NotebookDrawer: React.FC<NotebookDrawerProps> = ({
  isOpen,
  onClose,
  savedEquations,
  onSelectEquation,
  onDeleteEquation,
  onImportEquations,
  isInline = false,
}) => {
  const [activeTab, setActiveTab] = useState<"saved" | "library">("saved");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string>("All");

  if (!isOpen) return null;

  // Filter saved equations
  const filteredSaved = savedEquations.filter((eq) => {
    const matchesSearch =
      eq.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      eq.expression.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (eq.description && eq.description.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesTag =
      selectedTag === "All" || (eq.tags && eq.tags.includes(selectedTag)) || eq.category === selectedTag;

    return matchesSearch && matchesTag;
  });

  // Extract all unique tags
  const allTags = ["All", ...Array.from(new Set(savedEquations.flatMap((e) => e.tags || [])))];

  // Export equations as JSON file
  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(savedEquations, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `omnigraph_equations_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Import equations from JSON
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], "UTF-8");
      fileReader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (Array.isArray(parsed)) {
            onImportEquations(parsed);
          }
        } catch (err) {
          console.error("Failed to parse imported JSON:", err);
        }
      };
    }
  };

  const content = (
    <div
      id="notebook-drawer-container"
      className={`w-full h-full bg-[#0C0C0E] ${
        isInline ? "" : "max-w-md border-l border-white/10 shadow-2xl"
      } flex flex-col select-none`}
    >
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-[#0C0C0E]">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400 shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wide">Equation Notebook</h3>
            <p className="text-xs text-slate-400">Offline persistent math notebook & preset gallery</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
        >
          ✕
        </button>
      </div>

        {/* Tab Selector */}
        <div className="px-4 py-2.5 bg-[#09090B] border-b border-white/10 flex items-center gap-2">
          <button
            onClick={() => setActiveTab("saved")}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "saved"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                : "bg-white/5 text-slate-400 hover:text-slate-200 border border-white/5"
            }`}
          >
            <span>My Saved ({savedEquations.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("library")}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "library"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                : "bg-white/5 text-slate-400 hover:text-slate-200 border border-white/5"
            }`}
          >
            <span>Preset Gallery</span>
          </button>
        </div>

        {/* Search and Tag filter */}
        <div className="p-4 bg-[#09090B]/60 border-b border-white/10 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search equations, topics, or formulas..."
              className="w-full bg-[#18181B] border border-white/10 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          {activeTab === "saved" && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              {allTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSelectedTag(tag)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedTag === tag
                      ? "bg-blue-500/20 text-blue-300 border border-blue-500/40"
                      : "bg-white/5 text-slate-400 hover:text-slate-200 border border-white/5"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          {activeTab === "saved" ? (
            /* SAVED EQUATIONS TAB */
            filteredSaved.length > 0 ? (
              filteredSaved.map((eq) => (
                <div
                  key={eq.id}
                  onClick={() => {
                    onSelectEquation(eq);
                    onClose();
                  }}
                  className="p-3.5 bg-slate-900/60 hover:bg-slate-900 border border-white/10 hover:border-blue-500/50 rounded-2xl transition-all cursor-pointer group space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-100 group-hover:text-blue-300 transition-colors">
                      {eq.title}
                    </h4>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteEquation(eq.id);
                      }}
                      className="text-slate-500 hover:text-rose-400 p-1 rounded-lg transition-colors opacity-0 group-hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="bg-black/40 px-3 py-1.5 rounded-xl border border-white/5 overflow-x-auto scrollbar-none flex items-center min-h-[30px]">
                    <MathFormulaDisplay
                      expression={eq.expression}
                      functionName="f(x)"
                      color={eq.color || "#38bdf8"}
                      fontSize="sm"
                    />
                  </div>

                  {eq.description && (
                    <p className="text-[11px] text-slate-400 line-clamp-2">{eq.description}</p>
                  )}

                  <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500">
                    <div className="flex items-center gap-1">
                      {eq.tags?.map((t) => (
                        <span key={t} className="bg-white/5 px-2 py-0.5 rounded-md text-slate-300 border border-white/5">
                          #{t}
                        </span>
                      ))}
                    </div>
                    <span>{new Date(eq.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-slate-500 space-y-2">
                <FolderOpen className="w-8 h-8 mx-auto text-slate-600" />
                <p className="text-xs">No saved equations found.</p>
                <p className="text-[11px] text-slate-600">Save custom formulas directly from the grapher!</p>
              </div>
            )
          ) : (
            /* PRESET GALLERY TAB */
            PRESET_LIBRARY.map((category) => (
              <div key={category.name} className="space-y-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                  {category.name}
                </h4>
                <div className="space-y-2">
                  {category.items.map((item) => (
                    <div
                      key={item.title}
                      onClick={() => {
                        onSelectEquation({
                          id: `preset-${Date.now()}`,
                          title: item.title,
                          expression: item.expression,
                          description: item.description,
                          tags: item.tags,
                          createdAt: Date.now(),
                          color: "#3b82f6",
                        });
                        onClose();
                      }}
                      className="p-3.5 bg-slate-900/40 hover:bg-slate-900 border border-white/10 hover:border-blue-500/50 rounded-2xl transition-all cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200">{item.title}</span>
                        <ExternalLink className="w-3 h-3 text-slate-500" />
                      </div>
                      <div className="bg-black/40 px-2.5 py-1 rounded-lg border border-white/5 overflow-x-auto scrollbar-none flex items-center min-h-[28px]">
                        <MathFormulaDisplay
                          expression={item.expression}
                          functionName="f(x)"
                          color="#38bdf8"
                          fontSize="sm"
                        />
                      </div>
                      <p className="text-[11px] text-slate-400">{item.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer: Export / Import JSON */}
        <div className="p-4 bg-[#09090B] border-t border-white/10 flex items-center justify-between text-xs">
          <button
            onClick={handleExportJSON}
            className="flex items-center gap-1.5 text-slate-300 hover:text-white px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          <label className="flex items-center gap-1.5 text-slate-300 hover:text-white px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
            <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
          </label>
        </div>
      </div>
  );

  if (isInline) {
    return content;
  }

  return (
    <div
      id="notebook-drawer-overlay"
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/70 backdrop-blur-sm animate-in fade-in duration-150"
    >
      {content}
    </div>
  );
};
