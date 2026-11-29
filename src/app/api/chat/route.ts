import { NextRequest } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { buildLocalAdvisory } from "@/lib/aqi-utils";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatContext {
  city?: string;
  aqi?: number;
  pm25?: number;
  pm10?: number;
  o3?: number;
  no2?: number;
  temperature?: number;
  windSpeed?: number;
  cleanestWindow?: string;
  sensitivities?: string[];
  aqiThreshold?: number;
}

function streamTextResponse(text: string): Response {
  const encoder = new TextEncoder();
  const words = text.split(/(?<=\s)/);
  const stream = new ReadableStream({
    async start(controller) {
      for (const word of words) {
        controller.enqueue(encoder.encode(word));
        await new Promise((r) => setTimeout(r, 14));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages: ChatMessage[] = Array.isArray(body.messages) ? body.messages : [];
    const context: ChatContext = body.context ?? {};
    const lastUserMessage =
      [...messages].reverse().find((m) => m.role === "user")?.content ??
      "Give me an air quality summary.";

    const city = context.city || "your area";
    const aqi = context.aqi ?? 48;
    const pm25 = context.pm25 ?? 11.2;
    const temperature = context.temperature ?? 20;
    const windSpeed = context.windSpeed ?? 12;
    const cleanestWindow = context.cleanestWindow || "05:00 – 07:00";
    const sensitivities = context.sensitivities ?? [];
    const aqiThreshold = context.aqiThreshold ?? 120;

    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const systemInstruction = [
          "You are AeroPulse AI, a concise, evidence-based urban air quality & respiratory health assistant.",
          `Current Location: ${city}`,
          `Live US AQI: ${aqi} | PM2.5: ${pm25} µg/m³ | PM10: ${context.pm10 ?? "N/A"} µg/m³ | O3: ${context.o3 ?? "N/A"} µg/m³ | NO2: ${context.no2 ?? "N/A"} µg/m³`,
          `Weather: ${temperature}°C, Wind ${windSpeed} km/h`,
          `Cleanest 24h Forecast Window: ${cleanestWindow}`,
          `User Health Profile: ${sensitivities.length ? sensitivities.join(", ") : "General adult"} (Alert threshold: AQI > ${aqiThreshold})`,
          "Give practical, personalized advice referencing the exact numbers above. Keep responses clear, structured, and under 180 words.",
        ].join("\n");

        const responseStream = await ai.models.generateContentStream({
          model: "gemini-2.5-flash",
          contents: messages.map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }],
          })),
          config: {
            systemInstruction,
            temperature: 0.4,
            maxOutputTokens: 450,
          },
        });

        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          async start(controller) {
            try {
              for await (const chunk of responseStream) {
                if (chunk.text) {
                  controller.enqueue(encoder.encode(chunk.text));
                }
              }
            } finally {
              controller.close();
            }
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-cache",
          },
        });
      } catch {
        // Fall back to rule-based advisory if Gemini API call fails
      }
    }

    const fallbackText = buildLocalAdvisory({
      question: lastUserMessage,
      city,
      aqi,
      pm25,
      temperature,
      windSpeed,
      sensitivities,
      cleanestWindow,
    });

    return streamTextResponse(fallbackText);
  } catch {
    return streamTextResponse(
      "I couldn't process that request right now. Please check your connection and try again."
    );
  }
}
