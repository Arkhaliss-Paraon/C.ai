import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

function getGenAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "25mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // AI Step-by-step Mathematical Explanation & Deep Analysis
  app.post("/api/gemini/explain", async (req, res) => {
    try {
      const { expression, context = "general", currentValues = {} } = req.body;

      if (!expression || typeof expression !== "string") {
        return res.status(400).json({ error: "Expression is required" });
      }

      const ai = getGenAI();
      if (!ai) {
        return res.status(503).json({
          error: "GEMINI_API_KEY not configured. Running in offline mathematical engine mode.",
          offline: true,
        });
      }

      const systemInstruction = `You are an elite mathematics professor and AI graphing tutor.
Your goal is to provide crystal-clear, mathematically rigorous, beautifully structured explanations of algebraic, trigonometric, polynomial, rational, exponential, logarithmic, and calculus functions.
Guidelines:
1. Always format mathematical formulas using clean LaTeX enclosed in $...$ (inline) or $$...$$ (display block).
2. Keep explanations organized into 4 clear markdown sections:
   ## 1. Overview & Curve Classification
   ## 2. Key Critical Points (Roots, Intercepts, Extrema)
   ## 3. Calculus & Derivatives ($f'(x)$, $f''(x)$)
   ## 4. Visual Behavior on Cartesian Plane
3. Be concise, punchy, and highlight visual insights. Avoid overwhelming walls of text.`;

      const prompt = `Analyze and provide a step-by-step visual and algebraic breakdown for the mathematical function:
$$f(x) = ${expression}$$
Context/Focus: ${context}
${Object.keys(currentValues).length > 0 ? `Current parameter values: ${JSON.stringify(currentValues)}` : ""}

Format your response in structured Markdown with clear headings (##), bullet points, and LaTeX formulas. Highlight key insights that help someone visually understand why the Cartesian graph looks the way it does.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.7-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.2,
        },
      });

      return res.json({
        explanation: response.text || "No explanation generated.",
        success: true,
      });
    } catch (err: any) {
      console.error("Gemini explain error:", err);
      return res.status(500).json({
        error: err.message || "Failed to generate AI explanation",
        success: false,
      });
    }
  });

  // Interactive AI Math Q&A
  app.post("/api/gemini/ask", async (req, res) => {
    try {
      const { expression, question, history = [] } = req.body;

      if (!question || typeof question !== "string") {
        return res.status(400).json({ error: "Question is required" });
      }

      const ai = getGenAI();
      if (!ai) {
        return res.status(503).json({
          error: "GEMINI_API_KEY not configured.",
          offline: true,
        });
      }

      const systemInstruction = `You are Cartesian.ai's interactive AI Math Tutor.
Answer the user's specific math question about the active function or mathematical concept clearly, concisely, and encouragingly.
Always format mathematical equations in LaTeX using $...$ for inline formulas or $$...$$ for display equations.
Keep answers focused, structured, and easy to understand (typically 2-3 concise paragraphs or bullet points).`;

      const prompt = `${expression ? `Active Function on Graph: $$f(x) = ${expression}$$\n\n` : ""}User Question: "${question}"`;

      const response = await ai.models.generateContent({
        model: "gemini-3.7-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.25,
        },
      });

      return res.json({
        answer: response.text || "No response generated.",
        success: true,
      });
    } catch (err: any) {
      console.error("Gemini ask error:", err);
      return res.status(500).json({
        error: err.message || "Failed to answer question",
        success: false,
      });
    }
  });

  // AI Handwritten Equation Recognition & Extraction
  app.post("/api/gemini/recognize-handwriting", async (req, res) => {
    try {
      const { image } = req.body;

      if (!image || typeof image !== "string") {
        return res.status(400).json({ error: "Image data is required" });
      }

      const ai = getGenAI();
      if (!ai) {
        return res.status(503).json({
          error: "GEMINI_API_KEY not configured.",
          offline: true,
        });
      }

      // Extract base64 and mime type
      const match = image.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
      let mimeType = "image/png";
      let base64Data = image;

      if (match) {
        mimeType = match[1];
        base64Data = match[2];
      }

      const systemInstruction = `You are a high-precision optical character recognition (OCR) and mathematical transcription AI for handwritten algebraic equations, Cartesian functions, and math expressions.
Your job is to examine handwritten strokes and transcribe them into:
1. Standard clean JavaScript/mathjs compatible expression for graphing (e.g. "x^2 - 4*x + 3", "sin(2*x) + cos(x)", "3*x^3 - 2*x", "sqrt(x + 4)", "(x^2 - 1)/(x + 2)")
2. Formal LaTeX representation (e.g. "f(x) = x^2 - 4x + 3")
3. Confidence score (0.0 to 1.0)
4. A brief 1-sentence note describing what was recognized.
Respond ONLY with valid JSON matching the schema.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.7-flash",
        contents: {
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType: mimeType,
              },
            },
            {
              text: "Transcribe the handwritten equation in this image into standard graphable algebraic expression(s) and LaTeX.",
            },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              rawExpression: {
                type: Type.STRING,
                description: "Clean mathematical expression in terms of x suitable for mathjs parsing (e.g., 'x^3 - 3*x + 2', 'sin(x)*cos(x)')",
              },
              latex: {
                type: Type.STRING,
                description: "LaTeX representation of the equation (e.g., 'y = x^3 - 3x + 2')",
              },
              detectedName: {
                type: Type.STRING,
                description: "Brief name or classification (e.g. 'Cubic Polynomial', 'Trigonometric Wave')",
              },
              notes: {
                type: Type.STRING,
                description: "Short note on detected handwriting transcription",
              },
              confidence: {
                type: Type.NUMBER,
                description: "Confidence from 0 to 1",
              },
            },
            required: ["rawExpression", "latex", "detectedName"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return res.json({
        ...parsed,
        success: true,
      });
    } catch (err: any) {
      console.error("Gemini handwriting OCR error:", err);
      return res.status(500).json({
        error: err.message || "Failed to transcribe handwriting",
        success: false,
      });
    }
  });

  // AI Socratic Tutor Hint for Guided Learning
  app.post("/api/gemini/socratic-hint", async (req, res) => {
    try {
      const { expression, goal, hintLevel = 1, userQuery } = req.body;

      const ai = getGenAI();
      if (!ai) {
        return res.status(503).json({
          error: "GEMINI_API_KEY not configured.",
          offline: true,
        });
      }

      const systemInstruction = `You are a warm, encouraging Socratic math mentor.
When a student asks for guidance or a hint about a function f(x):
- At Hint Level 1: Give a subtle nudge or conceptual question to get them thinking (do not reveal answers).
- At Hint Level 2: Point to the key algebraic formula or geometric principle (e.g., setting f(x)=0, taking derivative f'(x)=0, checking denominator).
- At Hint Level 3: Walk through the next concrete algebraic step clearly with LaTeX.
Never give away everything at once; cultivate genuine mathematical intuition and confidence.`;

      const prompt = `Student is working with function: $$f(x) = ${expression || "x^2 - 4"}$$
Goal/Topic: ${goal || "Find the roots and turning points"}
Current Hint Level Requested: ${hintLevel} (1=gentle nudge, 2=guiding principle, 3=step-by-step walkthrough)
${userQuery ? `Student's question: "${userQuery}"` : ""}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.7-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.3,
        },
      });

      return res.json({
        hint: response.text || "Think about the behavior of the curve as x changes.",
        hintLevel,
        success: true,
      });
    } catch (err: any) {
      console.error("Gemini socratic error:", err);
      return res.status(500).json({
        error: err.message || "Failed to generate hint",
        success: false,
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Graphing Calculator server running on http://localhost:${PORT}`);
  });
}

startServer();
