"use client";

import { useState, useRef, useEffect } from "react";
import { MessageSquare, X, Send, Sparkles, Loader2, Bot, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantContext {
  city: string;
  aqi: number;
  pm25: number;
  pm10: number;
  o3: number;
  no2: number;
  temperature: number;
  windSpeed: number;
  cleanestWindow: string;
  sensitivities: string[];
  aqiThreshold: number;
}

const QUICK_PROMPTS = [
  "Is it safe to go for a 5km run right now?",
  "When is the cleanest hour today to open my windows?",
  "What mask type do I need for today's PM2.5 level?",
];

export function AiAssistant({ context }: { context: AssistantContext }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: `Hi! I'm AeroPulse AI. I'm monitoring **${context.city}** (AQI **${context.aqi}**, PM2.5 **${context.pm25} µg/m³**). Ask me about outdoor workouts, ventilation, or mask guidance.`,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function sendMessage(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || isStreaming) return;

    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: trimmed },
    ];
    setMessages([...nextMessages, { role: "assistant", content: "" }]);
    setInput("");
    setChatError(null);
    setIsStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages,
          context,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error("Stream error");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "assistant",
            content: accumulated,
          };
          return updated;
        });
      }
    } catch {
      setChatError("AI assistant request failed. Check your connection or GEMINI_API_KEY.");
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: "assistant",
          content: "Sorry, I had trouble reaching the advisory service. Please try again.",
        };
        return updated;
      });
    } finally {
      setIsStreaming(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open AeroPulse AI Health Assistant"
        aria-expanded={open}
        className={cn(
          "fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-xl shadow-sky-500/25 transition-all hover:bg-sky-400 active:scale-95",
          open && "hidden"
        )}
      >
        <MessageSquare className="h-4 w-4" aria-hidden="true" />
        <span>Ask AeroPulse AI</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AeroPulse Health Assistant"
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-800 bg-slate-950/95 shadow-2xl backdrop-blur-xl"
        >
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  AeroPulse Health Assistant
                </h3>
                <p className="text-[11px] text-slate-400">
                  {context.city} · AQI {context.aqi} · {context.temperature}°C
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Action Prompts */}
          <div className="border-b border-slate-800/80 bg-slate-900/40 px-4 py-2.5">
            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-400">
              <Sparkles className="h-3 w-3 text-sky-400" />
              Quick Prompts
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => sendMessage(prompt)}
                  className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-left text-[11px] text-slate-300 transition-colors hover:border-sky-500/40 hover:text-sky-300 disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Error Banner */}
          {chatError && (
            <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{chatError}</span>
            </div>
          )}

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex",
                  msg.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
                    msg.role === "user"
                      ? "bg-sky-500 text-slate-950 font-medium"
                      : "border border-slate-800 bg-slate-900 text-slate-200"
                  )}
                >
                  {msg.content || (
                    <span className="inline-flex items-center gap-1.5 text-slate-400">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Analyzing air quality...
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="border-t border-slate-800 p-3"
          >
            <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 focus-within:border-sky-500/60">
              <input
                type="text"
                value={input}
                aria-label="Ask AeroPulse AI a question"
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about running, masks, windows..."
                className="flex-1 bg-transparent py-1.5 text-xs text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim() || isStreaming}
                className="rounded-lg bg-sky-500 p-2 text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-40"
                aria-label="Send message"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
