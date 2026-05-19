import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

app.use(express.json({ limit: '1mb' }));

// API: Analyze telemetry and generate a clone profile
app.post("/api/analyze", async (req, res) => {
  try {
    const { telemetry } = req.body;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze this gameplay telemetry from my roguelite shooter "ECHO CLONE". 
      Create a clone profile that describes how a replica of this player should behave.
      
      TELEMETRY DATA:
      ${JSON.stringify(telemetry)}
      
      OUTPUT JSON format:
      {
        "personality": "string (e.g. The Berserker, The Ghost)",
        "reasoning": "string explaining why (shown to user)",
        "traits": {
          "aggression": number (0-1),
          "dodgeFrequency": number (0-1),
          "preferredRange": "close" | "medium" | "far",
          "accuracy": number (0-1),
          "movementPattern": "erratic" | "smooth" | "flanking" | "stiff"
        }
      }`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["personality", "reasoning", "traits"],
          properties: {
            personality: { type: Type.STRING },
            reasoning: { type: Type.STRING },
            traits: {
              type: Type.OBJECT,
              required: ["aggression", "dodgeFrequency", "preferredRange", "accuracy", "movementPattern"],
              properties: {
                aggression: { type: Type.NUMBER },
                dodgeFrequency: { type: Type.NUMBER },
                preferredRange: { type: Type.STRING, enum: ["close", "medium", "far"] },
                accuracy: { type: Type.NUMBER },
                movementPattern: { type: Type.STRING, enum: ["erratic", "smooth", "flanking", "stiff"] }
              }
            }
          }
        }
      }
    });

    const profile = JSON.parse(response.text || "{}");
    res.json(profile);
  } catch (error) {
    console.error("AI Analysis Error:", error);
    res.status(500).json({ error: "Failed to analyze telemetry" });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
