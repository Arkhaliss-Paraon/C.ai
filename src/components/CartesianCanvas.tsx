import React, { useRef, useEffect, useState, useCallback, useMemo } from "react";
import { FunctionItem, CriticalPoint, CartesianViewport, ParameterSlider } from "../types";
import { compileFunction, evaluateFunction, evaluateDerivative, findCriticalPoints } from "../utils/mathEngine";
import { ZoomIn, ZoomOut, RotateCcw, Crosshair, Sparkles, Layers, Eye, Play, Pause } from "lucide-react";
import { MathFormulaDisplay } from "./MathFormulaDisplay";

interface CartesianCanvasProps {
  functions: FunctionItem[];
  sliders: Record<string, ParameterSlider>;
  activeFunctionId?: string;
  theme: "dark" | "light";
  showCriticalPoints?: boolean;
  showTraceCursor?: boolean;
  onSelectPoint?: (point: CriticalPoint) => void;
}

export const CartesianCanvas: React.FC<CartesianCanvasProps> = ({
  functions,
  sliders,
  activeFunctionId,
  theme,
  showCriticalPoints = true,
  showTraceCursor = true,
  onSelectPoint,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Viewport state
  const [viewport, setViewport] = useState<CartesianViewport>({
    xMin: -10,
    xMax: 10,
    yMin: -7,
    yMax: 7,
  });

  // Mouse and Touch interaction state
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number; mathX: number; mathY: number } | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<CriticalPoint | null>(null);
  const [touchPinchDist, setTouchPinchDist] = useState<number | null>(null);

  // Animation / Curve Drawing state
  const [isAnimatingTrace, setIsAnimatingTrace] = useState(false);
  const [animationProgress, setAnimationProgress] = useState(1.0); // 0 to 1

  // Extract raw parameter slider values
  const paramValues = useMemo(() => {
    const res: Record<string, number> = {};
    for (const key in sliders) {
      res[key] = sliders[key].value;
    }
    return res;
  }, [sliders]);

  // Compile visible functions
  const compiledFunctions = useMemo(() => {
    return functions.map((fn) => {
      const comp = compileFunction(fn.expression);
      return {
        ...fn,
        compiled: comp.compiled,
        compileError: comp.error,
      };
    });
  }, [functions]);

  // Compute critical points for visible functions
  const criticalPoints = useMemo(() => {
    if (!showCriticalPoints) return [];
    let points: CriticalPoint[] = [];
    compiledFunctions.forEach((fn) => {
      if (fn.visible && fn.compiled) {
        const cp = findCriticalPoints(
          fn.compiled,
          fn.id,
          fn.color,
          viewport.xMin,
          viewport.xMax,
          paramValues,
          350
        );
        points = points.concat(cp);
      }
    });
    return points;
  }, [compiledFunctions, showCriticalPoints, viewport.xMin, viewport.xMax, paramValues]);

  // Math to Canvas Coordinate conversions
  const mathToScreen = useCallback(
    (x: number, y: number, width: number, height: number) => {
      const sx = ((x - viewport.xMin) / (viewport.xMax - viewport.xMin)) * width;
      const sy = height - ((y - viewport.yMin) / (viewport.yMax - viewport.yMin)) * height;
      return { x: sx, y: sy };
    },
    [viewport]
  );

  const screenToMath = useCallback(
    (sx: number, sy: number, width: number, height: number) => {
      const x = viewport.xMin + (sx / width) * (viewport.xMax - viewport.xMin);
      const y = viewport.yMax - (sy / height) * (viewport.yMax - viewport.yMin);
      return { x, y };
    },
    [viewport]
  );

  // Calculate nice grid step sizes based on zoom level
  const calculateGridStep = (range: number) => {
    const rawStep = range / 10;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const residual = rawStep / magnitude;

    let step: number;
    if (residual > 5) step = 10 * magnitude;
    else if (residual > 2) step = 5 * magnitude;
    else if (residual > 1) step = 2 * magnitude;
    else step = magnitude;

    return step;
  };

  // Main Canvas Rendering Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(dpr, dpr);

    const isDark = theme === "dark";
    const bgColor = isDark ? "#09090b" : "#fcfcfd";
    const majorGridColor = isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.12)";
    const minorGridColor = isDark ? "rgba(255, 255, 255, 0.04)" : "rgba(0, 0, 0, 0.04)";
    const axisColor = isDark ? "#71717a" : "#52525b";
    const textColor = isDark ? "#a1a1aa" : "#71717a";

    // 1. Clear background
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);

    // 2. Draw Minor & Major Grids
    const xRange = viewport.xMax - viewport.xMin;
    const yRange = viewport.yMax - viewport.yMin;
    const gridStep = calculateGridStep(Math.max(xRange, yRange));
    const minorStep = gridStep / 5;

    // Minor Grid Lines
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = minorGridColor;
    ctx.beginPath();
    const minorXStart = Math.floor(viewport.xMin / minorStep) * minorStep;
    for (let x = minorXStart; x <= viewport.xMax; x += minorStep) {
      const p = mathToScreen(x, 0, width, height);
      ctx.moveTo(p.x, 0);
      ctx.lineTo(p.x, height);
    }
    const minorYStart = Math.floor(viewport.yMin / minorStep) * minorStep;
    for (let y = minorYStart; y <= viewport.yMax; y += minorStep) {
      const p = mathToScreen(0, y, width, height);
      ctx.moveTo(0, p.y);
      ctx.lineTo(width, p.y);
    }
    ctx.stroke();

    // Major Grid Lines & Number Labels
    ctx.lineWidth = 1;
    ctx.strokeStyle = majorGridColor;
    ctx.fillStyle = textColor;
    ctx.font = "11px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const origin = mathToScreen(0, 0, width, height);

    // Vertical Major Grid lines & X labels
    ctx.beginPath();
    const majorXStart = Math.floor(viewport.xMin / gridStep) * gridStep;
    for (let x = majorXStart; x <= viewport.xMax; x += gridStep) {
      if (Math.abs(x) < 1e-6) continue; // skip origin
      const p = mathToScreen(x, 0, width, height);
      ctx.moveTo(p.x, 0);
      ctx.lineTo(p.x, height);

      // Label positioning
      const labelY = Math.max(16, Math.min(height - 16, origin.y + 14));
      const formattedNum = Number(x.toFixed(4)).toString();
      ctx.fillText(formattedNum, p.x, labelY);
    }
    ctx.stroke();

    // Horizontal Major Grid lines & Y labels
    ctx.beginPath();
    const majorYStart = Math.floor(viewport.yMin / gridStep) * gridStep;
    for (let y = majorYStart; y <= viewport.yMax; y += gridStep) {
      if (Math.abs(y) < 1e-6) continue;
      const p = mathToScreen(0, y, width, height);
      ctx.moveTo(0, p.y);
      ctx.lineTo(width, p.y);

      // Label positioning
      const labelX = Math.max(24, Math.min(width - 24, origin.x - 18));
      const formattedNum = Number(y.toFixed(4)).toString();
      ctx.fillText(formattedNum, labelX, p.y);
    }
    ctx.stroke();

    // 3. Draw Principal Axes (X=0, Y=0)
    ctx.lineWidth = 2;
    ctx.strokeStyle = axisColor;
    ctx.beginPath();

    // X-Axis
    if (origin.y >= 0 && origin.y <= height) {
      ctx.moveTo(0, origin.y);
      ctx.lineTo(width, origin.y);
    }
    // Y-Axis
    if (origin.x >= 0 && origin.x <= width) {
      ctx.moveTo(origin.x, 0);
      ctx.lineTo(origin.x, height);
    }
    ctx.stroke();

    // Origin (0,0) indicator
    if (origin.x >= 0 && origin.x <= width && origin.y >= 0 && origin.y <= height) {
      ctx.fillStyle = isDark ? "#ffffff" : "#09090b";
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText("0", origin.x - 10, origin.y + 12);
    }

    // 4. Draw Shaded Integrals if enabled
    compiledFunctions.forEach((fn) => {
      if (!fn.visible || !fn.compiled || !fn.showIntegral) return;
      const a = fn.integralFrom ?? -2;
      const b = fn.integralTo ?? 2;
      const startX = Math.min(a, b);
      const endX = Math.max(a, b);
      const steps = 150;
      const dx = (endX - startX) / steps;

      ctx.fillStyle = `${fn.color}25`;
      ctx.strokeStyle = fn.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();

      const pStartBase = mathToScreen(startX, 0, width, height);
      ctx.moveTo(pStartBase.x, pStartBase.y);

      for (let i = 0; i <= steps; i++) {
        const curX = startX + i * dx;
        const curY = evaluateFunction(fn.compiled, curX, paramValues) || 0;
        const p = mathToScreen(curX, curY, width, height);
        ctx.lineTo(p.x, p.y);
      }

      const pEndBase = mathToScreen(endX, 0, width, height);
      ctx.lineTo(pEndBase.x, pEndBase.y);
      ctx.closePath();
      ctx.fill();

      // Boundary lines
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      const pTopA = mathToScreen(a, evaluateFunction(fn.compiled, a, paramValues) || 0, width, height);
      const pTopB = mathToScreen(b, evaluateFunction(fn.compiled, b, paramValues) || 0, width, height);
      const pBotA = mathToScreen(a, 0, width, height);
      const pBotB = mathToScreen(b, 0, width, height);

      ctx.moveTo(pBotA.x, pBotA.y);
      ctx.lineTo(pTopA.x, pTopA.y);
      ctx.moveTo(pBotB.x, pBotB.y);
      ctx.lineTo(pTopB.x, pTopB.y);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // 5. Draw Tangent Lines if enabled
    compiledFunctions.forEach((fn) => {
      if (!fn.visible || !fn.compiled || !fn.showTangent) return;
      const x0 = fn.tangentAtX ?? 1;
      const y0 = evaluateFunction(fn.compiled, x0, paramValues);
      const m = evaluateDerivative(fn.compiled, x0, paramValues);
      if (y0 === null || m === null) return;

      const tangentXMin = x0 - 5;
      const tangentXMax = x0 + 5;
      const tangentYMin = y0 + m * (tangentXMin - x0);
      const tangentYMax = y0 + m * (tangentXMax - x0);

      const p1 = mathToScreen(tangentXMin, tangentYMin, width, height);
      const p2 = mathToScreen(tangentXMax, tangentYMax, width, height);
      const p0 = mathToScreen(x0, y0, width, height);

      ctx.save();
      ctx.strokeStyle = "#f59e0b"; // Amber tangent
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Tangent point marker
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(p0.x, p0.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 6. Draw Curves f(x)
    compiledFunctions.forEach((fn) => {
      if (!fn.visible || !fn.compiled) return;

      const pixelStep = 1; // High resolution 1px step
      const totalPixels = width;
      const renderLimit = isAnimatingTrace ? Math.floor(totalPixels * animationProgress) : totalPixels;

      ctx.save();
      ctx.strokeStyle = fn.color;
      ctx.lineWidth = fn.lineWidth || 2.5;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      ctx.beginPath();
      let isDrawing = false;
      let lastValidY = 0;

      for (let px = 0; px <= renderLimit; px += pixelStep) {
        const mathX = screenToMath(px, 0, width, height).x;

        // Custom domain clamp if specified
        if (fn.domain && (mathX < fn.domain[0] || mathX > fn.domain[1])) {
          isDrawing = false;
          continue;
        }

        const mathY = evaluateFunction(fn.compiled, mathX, paramValues);

        if (mathY === null || isNaN(mathY) || !isFinite(mathY)) {
          isDrawing = false;
          continue;
        }

        const p = mathToScreen(mathX, mathY, width, height);

        // Detect vertical asymptotic jumps
        if (isDrawing && Math.abs(p.y - lastValidY) > height * 0.95) {
          isDrawing = false;
        }

        if (!isDrawing) {
          ctx.moveTo(p.x, p.y);
          isDrawing = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
        lastValidY = p.y;
      }
      ctx.stroke();

      // Draw Derivative f'(x) if toggled
      if (fn.showDerivative) {
        ctx.strokeStyle = `${fn.color}88`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        let isDerivDrawing = false;

        for (let px = 0; px <= totalPixels; px += 2) {
          const mathX = screenToMath(px, 0, width, height).x;
          const derivY = evaluateDerivative(fn.compiled, mathX, paramValues);
          if (derivY === null || !isFinite(derivY)) {
            isDerivDrawing = false;
            continue;
          }
          const p = mathToScreen(mathX, derivY, width, height);
          if (!isDerivDrawing) {
            ctx.moveTo(p.x, p.y);
            isDerivDrawing = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    });

    // 7. Draw Critical Points Badges (Roots, Extrema, Intercepts)
    if (showCriticalPoints && criticalPoints.length > 0) {
      criticalPoints.forEach((cp) => {
        const p = mathToScreen(cp.x, cp.y, width, height);
        if (p.x < -20 || p.x > width + 20 || p.y < -20 || p.y > height + 20) return;

        const isHovered = hoveredPoint && Math.abs(hoveredPoint.x - cp.x) < 0.01 && Math.abs(hoveredPoint.y - cp.y) < 0.01;

        ctx.save();
        let pointColor = "#10b981"; // Root: emerald
        if (cp.type === "y-intercept") pointColor = "#06b6d4"; // Cyan
        if (cp.type === "local-max") pointColor = "#f59e0b"; // Amber
        if (cp.type === "local-min") pointColor = "#ec4899"; // Pink
        if (cp.type === "inflection") pointColor = "#8b5cf6"; // Purple

        // Outer glow on hover
        if (isHovered) {
          ctx.fillStyle = `${pointColor}44`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
          ctx.fill();
        }

        // Inner circle
        ctx.fillStyle = pointColor;
        ctx.strokeStyle = isDark ? "#18181b" : "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isHovered ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Label tooltip on hover
        if (isHovered) {
          ctx.fillStyle = isDark ? "rgba(24, 24, 27, 0.95)" : "rgba(255, 255, 255, 0.95)";
          ctx.strokeStyle = pointColor;
          ctx.lineWidth = 1;
          const text = cp.label;
          const textWidth = ctx.measureText(text).width + 16;
          const boxX = p.x - textWidth / 2;
          const boxY = p.y - 30;

          ctx.beginPath();
          ctx.roundRect(boxX, boxY, textWidth, 22, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isDark ? "#ffffff" : "#09090b";
          ctx.font = "11px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(text, p.x, boxY + 11);
        }

        ctx.restore();
      });
    }

    // 9. Trace Cursor & Coordinate Inspector
    if (showTraceCursor && mousePos && !isDragging) {
      const activeFn = compiledFunctions.find((f) => f.id === activeFunctionId && f.visible) || compiledFunctions.find((f) => f.visible);

      if (activeFn && activeFn.compiled) {
        const mathY = evaluateFunction(activeFn.compiled, mousePos.mathX, paramValues);
        const slope = evaluateDerivative(activeFn.compiled, mousePos.mathX, paramValues);

        if (mathY !== null && isFinite(mathY)) {
          const snapped = mathToScreen(mousePos.mathX, mathY, width, height);

          ctx.save();
          // Vertical snap guideline
          ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.15)" : "rgba(0, 0, 0, 0.15)";
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(snapped.x, 0);
          ctx.lineTo(snapped.x, height);
          ctx.stroke();

          // Snap circle on curve
          ctx.fillStyle = activeFn.color;
          ctx.strokeStyle = isDark ? "#18181b" : "#ffffff";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(snapped.x, snapped.y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Coordinate Inspector Badge
          const coordText = `(${mousePos.mathX.toFixed(3)}, ${mathY.toFixed(3)})`;
          const slopeText = slope !== null ? ` | f' = ${slope.toFixed(2)}` : "";
          const fullText = coordText + slopeText;

          ctx.font = "11px 'JetBrains Mono', monospace";
          const badgeWidth = ctx.measureText(fullText).width + 16;
          let badgeX = snapped.x + 12;
          let badgeY = snapped.y - 28;

          // Keep badge within screen boundaries
          if (badgeX + badgeWidth > width - 10) badgeX = snapped.x - badgeWidth - 12;
          if (badgeY < 20) badgeY = snapped.y + 16;

          ctx.fillStyle = isDark ? "rgba(9, 9, 11, 0.92)" : "rgba(255, 255, 255, 0.95)";
          ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.18)" : "rgba(0, 0, 0, 0.18)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(badgeX, badgeY, badgeWidth, 24, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isDark ? "#f4f4f5" : "#18181b";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(fullText, badgeX + 8, badgeY + 12);

          ctx.restore();
        }
      }
    }
  }, [
    viewport,
    compiledFunctions,
    criticalPoints,
    showCriticalPoints,
    showTraceCursor,
    mousePos,
    hoveredPoint,
    theme,
    paramValues,
    activeFunctionId,
    mathToScreen,
    screenToMath,
    isAnimatingTrace,
    animationProgress,
    isDragging,
  ]);

  // Handle Canvas Resize
  useEffect(() => {
    const handleResize = () => {
      // triggers re-render via state or effect
      setViewport((v) => ({ ...v }));
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Animation Loop for Curve Tracing
  useEffect(() => {
    if (!isAnimatingTrace) return;
    let animationFrameId: number;

    const animate = () => {
      setAnimationProgress((prev) => {
        if (prev >= 1.0) {
          setIsAnimatingTrace(false);
          return 1.0;
        }
        return prev + 0.015;
      });
      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isAnimatingTrace]);

  // Pan & Drag Handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const mathCoords = screenToMath(sx, sy, canvas.width / (window.devicePixelRatio || 1), canvas.height / (window.devicePixelRatio || 1));

    setMousePos({ x: sx, y: sy, mathX: mathCoords.x, mathY: mathCoords.y });

    // Check hovered critical point
    if (showCriticalPoints) {
      const hitRadius = 0.25;
      const found = criticalPoints.find(
        (cp) => Math.abs(cp.x - mathCoords.x) < hitRadius && Math.abs(cp.y - mathCoords.y) < hitRadius * 2
      );
      setHoveredPoint(found || null);
    }

    // Handle Pan Drag
    if (isDragging && dragStart) {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;

      const xSpan = viewport.xMax - viewport.xMin;
      const ySpan = viewport.yMax - viewport.yMin;

      const xShift = (dx / width) * xSpan;
      const yShift = (dy / height) * ySpan;

      setViewport((prev) => ({
        xMin: prev.xMin - xShift,
        xMax: prev.xMax - xShift,
        yMin: prev.yMin + yShift,
        yMax: prev.yMax + yShift,
      }));

      setDragStart({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDragStart(null);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
    setDragStart(null);
    setMousePos(null);
    setHoveredPoint(null);
  };

  // Touch Handlers for Mobile (Pan & Pinch-to-Zoom)
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const sx = touch.clientX - rect.left;
      const sy = touch.clientY - rect.top;
      const mathCoords = screenToMath(sx, sy, canvas.clientWidth, canvas.clientHeight);

      setIsDragging(true);
      setDragStart({ x: touch.clientX, y: touch.clientY });
      setMousePos({ x: sx, y: sy, mathX: mathCoords.x, mathY: mathCoords.y });

      // Check critical point
      if (showCriticalPoints) {
        const hitRadius = 0.4;
        const found = criticalPoints.find(
          (cp) => Math.abs(cp.x - mathCoords.x) < hitRadius && Math.abs(cp.y - mathCoords.y) < hitRadius * 2
        );
        setHoveredPoint(found || null);
      }
    } else if (e.touches.length === 2) {
      setIsDragging(false);
      setDragStart(null);
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      setTouchPinchDist(dist);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (e.touches.length === 1 && isDragging && dragStart) {
      const touch = e.touches[0];
      const dx = touch.clientX - dragStart.x;
      const dy = touch.clientY - dragStart.y;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;

      const xSpan = viewport.xMax - viewport.xMin;
      const ySpan = viewport.yMax - viewport.yMin;

      const xShift = (dx / width) * xSpan;
      const yShift = (dy / height) * ySpan;

      setViewport((prev) => ({
        xMin: prev.xMin - xShift,
        xMax: prev.xMax - xShift,
        yMin: prev.yMin + yShift,
        yMax: prev.yMax + yShift,
      }));

      setDragStart({ x: touch.clientX, y: touch.clientY });

      const rect = canvas.getBoundingClientRect();
      const sx = touch.clientX - rect.left;
      const sy = touch.clientY - rect.top;
      const mathCoords = screenToMath(sx, sy, width, height);
      setMousePos({ x: sx, y: sy, mathX: mathCoords.x, mathY: mathCoords.y });
    } else if (e.touches.length === 2 && touchPinchDist) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const newDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (touchPinchDist > 0 && newDist > 0) {
        const ratio = touchPinchDist / newDist;
        const rect = canvas.getBoundingClientRect();
        const midX = (t1.clientX + t2.clientX) / 2 - rect.left;
        const midY = (t1.clientY + t2.clientY) / 2 - rect.top;
        const mathCoords = screenToMath(midX, midY, canvas.clientWidth, canvas.clientHeight);

        handleZoom(ratio > 1 ? 1.05 : 0.95, mathCoords.x, mathCoords.y);
      }
      setTouchPinchDist(newDist);
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    setDragStart(null);
    setTouchPinchDist(null);
  };

  // Zoom In / Out Handlers
  const handleZoom = (factor: number, centerX?: number, centerY?: number) => {
    setViewport((prev) => {
      const cx = centerX ?? (prev.xMin + prev.xMax) / 2;
      const cy = centerY ?? (prev.yMin + prev.yMax) / 2;

      const xHalf = ((prev.xMax - prev.xMin) * factor) / 2;
      const yHalf = ((prev.yMax - prev.yMin) * factor) / 2;

      return {
        xMin: cx - xHalf,
        xMax: cx + xHalf,
        yMin: cy - yHalf,
        yMax: cy + yHalf,
      };
    });
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.12 : 0.88;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const mathCoords = screenToMath(sx, sy, canvas.clientWidth, canvas.clientHeight);

    handleZoom(factor, mathCoords.x, mathCoords.y);
  };

  const handleResetViewport = () => {
    setViewport({
      xMin: -10,
      xMax: 10,
      yMin: -7,
      yMax: 7,
    });
  };

  const handleTriggerAnimation = () => {
    setAnimationProgress(0);
    setIsAnimatingTrace(true);
  };

  const activeFn = functions.find((f) => f.id === activeFunctionId) || functions[0];

  return (
    <div
      id="cartesian-canvas-container"
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none bg-[#09090B] touch-none"
    >
      <canvas
        id="cartesian-plane-canvas"
        ref={canvasRef}
        className="w-full h-full cursor-crosshair block touch-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onWheel={handleWheel}
        onClick={() => {
          if (hoveredPoint && onSelectPoint) {
            onSelectPoint(hoveredPoint);
          }
        }}
      />

      {/* Top Left: Coordinate Bounds & Precision Status */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex items-center gap-2 sm:gap-3 z-10 pointer-events-none">
        <div
          id="canvas-bounds-indicator"
          className="bg-slate-900/85 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 text-[10px] sm:text-[11px] font-mono text-slate-300 flex items-center gap-2 sm:gap-3 shadow-lg"
        >
          <span>
            X: [{viewport.xMin.toFixed(1)}, {viewport.xMax.toFixed(1)}]
          </span>
          <span className="w-1 h-1 rounded-full bg-blue-500" />
          <span>
            Y: [{viewport.yMin.toFixed(1)}, {viewport.yMax.toFixed(1)}]
          </span>
        </div>

        <div className="bg-blue-600/20 border border-blue-500/30 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] text-blue-400 font-bold hidden md:block">
          High-Precision
        </div>
      </div>

      {/* Bottom Left: Current Function Floating HUD Pill (Artistic Flair) */}
      {activeFn && activeFn.expression && (
        <div
          id="canvas-active-function-hud"
          className="hidden sm:block absolute bottom-4 sm:bottom-6 left-4 sm:left-6 bg-slate-900/90 backdrop-blur-md border border-white/15 p-3 rounded-xl max-w-[280px] sm:max-w-sm pointer-events-none z-10 shadow-2xl transition-all"
        >
          <div className="text-[9px] sm:text-[10px] tracking-widest text-slate-400 font-bold mb-1 uppercase flex items-center justify-between">
            <span>ACTIVE EQUATION</span>
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: activeFn.color }} />
          </div>
          <div className="py-0.5 overflow-x-auto scrollbar-none">
            <MathFormulaDisplay
              expression={activeFn.expression}
              functionName="f(x)"
              color={activeFn.color}
              fontSize="base"
            />
          </div>
          <p className="text-[10px] text-slate-400 mt-1 leading-relaxed hidden sm:block">
            Cartesian real domain [{viewport.xMin.toFixed(1)}, {viewport.xMax.toFixed(1)}].
          </p>
        </div>
      )}

      {/* Floating Canvas Controls */}
      <div
        id="canvas-viewport-controls"
        className="absolute bottom-4 sm:bottom-6 right-3 sm:right-6 flex flex-col gap-1.5 bg-slate-900/85 backdrop-blur-md p-1.5 rounded-2xl border border-white/10 shadow-2xl z-20"
      >
        <button
          id="btn-zoom-in"
          onClick={() => handleZoom(0.8)}
          title="Zoom In (+)"
          className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 active:bg-white/20 rounded-xl transition-colors cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          id="btn-zoom-out"
          onClick={() => handleZoom(1.25)}
          title="Zoom Out (-)"
          className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 active:bg-white/20 rounded-xl transition-colors cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          id="btn-reset-view"
          onClick={handleResetViewport}
          title="Reset View (Center Origin)"
          className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 active:bg-white/20 rounded-xl transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          id="btn-animate-curve"
          onClick={handleTriggerAnimation}
          title="Animate Curve Drawing"
          className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center text-blue-400 hover:text-blue-300 hover:bg-blue-950/40 active:bg-blue-950/60 rounded-xl transition-colors cursor-pointer"
        >
          {isAnimatingTrace ? <Pause className="w-4 h-4 animate-pulse" /> : <Play className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};
