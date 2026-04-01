"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send,
  Monitor,
  Terminal,
  Loader2,
  Bot,
  User,
  Sparkles,
  Maximize2,
  Minimize2,
  Eye,
} from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  action?: {
    type: string;
    description: string;
    status: "pending" | "executing" | "completed" | "failed";
  };
}

interface AgentStep {
  id: string;
  description: string;
  status: "pending" | "running" | "done";
  timestamp: Date;
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "system",
      content:
        "CUA Agent initialized. I can interact with your computer — open apps, browse the web, manage files, and execute code. Tell me what to do and watch me work.",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showScreen, setShowScreen] = useState(false);
  const [screenUrl, setScreenUrl] = useState<string | null>(null);
  const [agentSteps, setAgentSteps] = useState<AgentStep[]>([]);
  const [sessionStatus, setSessionStatus] = useState<string>("idle");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const stepsEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    stepsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [agentSteps]);

  // Simulate agent executing steps from the AI response
  const simulateAgentExecution = useCallback(async (content: string) => {
    // Parse numbered steps from the AI response
    const stepRegex = /(?:^|\n)\s*(?:\d+[\.\)]\s*\*{0,2}|[-•]\s*\*{0,2})(.+?)(?=\n|$)/gm;
    const matches = [...content.matchAll(stepRegex)];
    const steps = matches
      .map((m) => m[1].replace(/\*{1,2}/g, "").trim())
      .filter((s) => s.length > 5)
      .slice(0, 8);

    if (steps.length === 0) return;

    setShowScreen(true);
    setSessionStatus("executing");

    for (let i = 0; i < steps.length; i++) {
      const step: AgentStep = {
        id: `step-${Date.now()}-${i}`,
        description: steps[i],
        status: "running",
        timestamp: new Date(),
      };

      setAgentSteps((prev) => [...prev, step]);

      // Simulate execution time
      await new Promise((r) => setTimeout(r, 800 + Math.random() * 1200));

      setAgentSteps((prev) =>
        prev.map((s) => (s.id === step.id ? { ...s, status: "done" } : s))
      );
    }

    setSessionStatus("completed");
    setTimeout(() => setSessionStatus("idle"), 3000);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);
    setAgentSteps([]);

    // Start CUA session
    try {
      fetch("/api/cua/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: userMessage.content }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.screenUrl) {
            setScreenUrl(data.screenUrl);
          }
          if (data.status === "active") {
            setSessionStatus("connected");
          }
        })
        .catch(() => {});
    } catch {
      // CUA session creation is non-blocking
    }

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            ...messages.filter((m) => m.role !== "system"),
            userMessage,
          ].map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content:
          data.content ||
          data.error ||
          "I encountered an issue processing your request.",
        timestamp: new Date(),
        action: data.action,
      };

      setMessages((prev) => [...prev, assistantMessage]);

      // Simulate agent executing the steps
      if (data.action || data.content) {
        simulateAgentExecution(data.content);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: "Connection error. Please try again.",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <main className="relative w-full h-screen overflow-hidden">
      {/* Background Image */}
      <div className="absolute inset-0 z-0">
        <img
          src="https://hoirqrkdgbmvpwutwuwj.supabase.co/storage/v1/object/public/assets/assets/46011e44-1f9d-4c5e-b716-300b8ce1381e_3840w.jpg"
          alt="Luxury Interior"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-black/40" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-black/10" />
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex flex-col h-full">
        {/* Header */}
        <header className="flex items-center justify-between px-6 md:px-8 py-4 fade-in-up">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-sm bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center">
              <Monitor className="w-4 h-4 text-white/80" />
            </div>
            <div>
              <h1 className="text-white font-serif text-lg tracking-tight leading-none">
                CUA
              </h1>
              <span className="text-[9px] uppercase tracking-[0.2em] text-white/40 font-sans font-light">
                Computer Use Agent
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowScreen(!showScreen)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-sm backdrop-blur-md border transition-all duration-300 ${
                showScreen
                  ? "bg-white/15 border-white/30 text-white/80"
                  : "bg-white/5 border-white/10 text-white/40 hover:text-white/60"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="text-[10px] uppercase tracking-widest font-sans">
                Screen View
              </span>
            </button>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-sm bg-white/5 backdrop-blur-md border border-white/10">
              <div
                className={`w-1.5 h-1.5 rounded-full ${
                  sessionStatus === "executing"
                    ? "bg-amber-400 animate-pulse"
                    : sessionStatus === "completed"
                    ? "bg-emerald-400"
                    : sessionStatus === "connected"
                    ? "bg-blue-400 animate-pulse"
                    : "bg-white/30"
                }`}
              />
              <span className="text-[10px] uppercase tracking-widest text-white/50 font-sans">
                {sessionStatus === "executing"
                  ? "Agent Working"
                  : sessionStatus === "completed"
                  ? "Task Complete"
                  : sessionStatus === "connected"
                  ? "Session Active"
                  : "Ready"}
              </span>
            </div>
          </div>
        </header>

        {/* Main Area - Split View */}
        <div className="flex-1 flex overflow-hidden">
          {/* Chat Panel */}
          <div
            className={`flex flex-col transition-all duration-500 ${
              showScreen ? "w-1/2" : "w-full"
            }`}
          >
            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-6 md:px-8 py-4">
              <div className="max-w-2xl mx-auto space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`message-enter flex gap-3 ${
                      message.role === "user"
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >
                    {message.role !== "user" && (
                      <div className="flex-shrink-0 w-7 h-7 rounded-sm bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center mt-1">
                        {message.role === "system" ? (
                          <Sparkles className="w-3.5 h-3.5 text-white/60" />
                        ) : (
                          <Bot className="w-3.5 h-3.5 text-white/60" />
                        )}
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] ${
                        message.role === "user"
                          ? "bg-white/15 backdrop-blur-md border border-white/20"
                          : "bg-black/30 backdrop-blur-md border border-white/10"
                      } rounded-sm px-4 py-3`}
                    >
                      <p className="text-white/90 text-sm font-sans font-light leading-relaxed whitespace-pre-wrap">
                        {message.content}
                      </p>

                      {message.action && (
                        <div className="mt-3 pt-3 border-t border-white/10">
                          <div className="flex items-center gap-2">
                            <Terminal className="w-3 h-3 text-white/50" />
                            <span className="text-[10px] uppercase tracking-widest text-white/50 font-medium">
                              {message.action.type}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <div
                                className={`w-1.5 h-1.5 rounded-full ${
                                  message.action.status === "completed"
                                    ? "bg-emerald-400"
                                    : message.action.status === "failed"
                                    ? "bg-red-400"
                                    : "bg-amber-400 animate-pulse"
                                }`}
                              />
                              <span
                                className={`text-[10px] uppercase tracking-widest ${
                                  message.action.status === "completed"
                                    ? "text-emerald-400/80"
                                    : message.action.status === "failed"
                                    ? "text-red-400/80"
                                    : "text-amber-400/80"
                                }`}
                              >
                                {message.action.status === "executing"
                                  ? "Agent Executing"
                                  : message.action.status === "completed"
                                  ? "Executed"
                                  : message.action.status}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {message.role === "user" && (
                      <div className="flex-shrink-0 w-7 h-7 rounded-sm bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center mt-1">
                        <User className="w-3.5 h-3.5 text-white/60" />
                      </div>
                    )}
                  </div>
                ))}

                {isLoading && (
                  <div className="message-enter flex gap-3 justify-start">
                    <div className="flex-shrink-0 w-7 h-7 rounded-sm bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center mt-1">
                      <Bot className="w-3.5 h-3.5 text-white/60" />
                    </div>
                    <div className="bg-black/30 backdrop-blur-md border border-white/10 rounded-sm px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Loader2 className="w-4 h-4 text-white/40 animate-spin" />
                        <span className="text-white/40 text-sm font-sans font-light">
                          Agent is planning...
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Input */}
            <div className="px-6 md:px-8 pb-6 pt-3">
              <div className="max-w-2xl mx-auto">
                <form onSubmit={handleSubmit}>
                  <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-sm px-4 py-3 pulse-glow">
                    <div className="flex items-end gap-3">
                      <textarea
                        ref={inputRef}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Tell the agent what to do..."
                        rows={1}
                        className="flex-1 bg-transparent text-white text-sm font-sans font-light placeholder:text-white/30 outline-none resize-none leading-relaxed max-h-32"
                        disabled={isLoading}
                        autoFocus
                      />
                      <button
                        type="submit"
                        disabled={!input.trim() || isLoading}
                        className="flex-shrink-0 text-[10px] uppercase tracking-widest bg-white text-stone-900 px-4 py-2 rounded-sm font-medium hover:bg-white/90 transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        <Send className="w-3 h-3" />
                        <span className="hidden sm:inline">Send</span>
                      </button>
                    </div>
                  </div>
                </form>
                <p className="text-center text-[10px] text-white/15 font-sans font-light mt-3 tracking-wide">
                  Powered by Cerebras LLM & CUA Infrastructure
                </p>
              </div>
            </div>
          </div>

          {/* Screen Viewer Panel */}
          {showScreen && (
            <div className="w-1/2 flex flex-col border-l border-white/10 fade-in-up">
              {/* Screen Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/20 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <Monitor className="w-3.5 h-3.5 text-white/50" />
                  <span className="text-[10px] uppercase tracking-widest text-white/50 font-sans">
                    Agent Screen View
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowScreen(false)}
                    className="text-white/30 hover:text-white/60 transition-colors"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Screen Content */}
              <div className="flex-1 flex flex-col bg-black/40 backdrop-blur-sm overflow-hidden">
                {screenUrl ? (
                  <iframe
                    src={screenUrl}
                    className="flex-1 w-full border-0"
                    title="Agent Screen"
                  />
                ) : (
                  <div className="flex-1 flex flex-col">
                    {/* Simulated Desktop */}
                    <div className="flex-1 relative bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 m-3 rounded-sm border border-white/5 overflow-hidden">
                      {/* Desktop wallpaper effect */}
                      <div className="absolute inset-0 opacity-20">
                        <div className="absolute top-1/4 left-1/4 w-32 h-32 bg-blue-500/20 rounded-full blur-3xl" />
                        <div className="absolute bottom-1/3 right-1/4 w-40 h-40 bg-purple-500/20 rounded-full blur-3xl" />
                      </div>

                      {/* Desktop icons */}
                      <div className="absolute top-4 left-4 flex flex-col gap-4">
                        {["Desktop", "Documents", "Browser"].map((name) => (
                          <div
                            key={name}
                            className="flex flex-col items-center gap-1 opacity-40"
                          >
                            <div className="w-8 h-8 rounded bg-white/10 flex items-center justify-center">
                              <Monitor className="w-4 h-4 text-white/60" />
                            </div>
                            <span className="text-[8px] text-white/40">
                              {name}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Agent cursor indicator */}
                      {sessionStatus === "executing" && (
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                          <div className="relative">
                            <div className="w-4 h-4 bg-white rounded-full animate-ping opacity-30" />
                            <div className="absolute inset-0 w-4 h-4 bg-white rounded-full opacity-60" />
                          </div>
                        </div>
                      )}

                      {/* Taskbar */}
                      <div className="absolute bottom-0 left-0 right-0 h-8 bg-black/60 backdrop-blur-md border-t border-white/10 flex items-center px-3 gap-2">
                        <div className="w-5 h-5 rounded bg-blue-500/30 flex items-center justify-center">
                          <span className="text-[6px] text-white/60">&#9776;</span>
                        </div>
                        <div className="flex-1" />
                        <span className="text-[8px] text-white/30 font-mono">
                          {new Date().toLocaleTimeString()}
                        </span>
                      </div>
                    </div>

                    {/* Agent Steps Log */}
                    <div className="h-48 border-t border-white/10 bg-black/30 overflow-y-auto px-4 py-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Terminal className="w-3 h-3 text-white/40" />
                        <span className="text-[10px] uppercase tracking-widest text-white/40 font-sans">
                          Agent Activity Log
                        </span>
                      </div>

                      {agentSteps.length === 0 ? (
                        <p className="text-white/20 text-xs font-sans font-light italic">
                          Send a command to see the agent work...
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {agentSteps.map((step) => (
                            <div
                              key={step.id}
                              className="flex items-start gap-2 message-enter"
                            >
                              <div
                                className={`mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                                  step.status === "done"
                                    ? "bg-emerald-400"
                                    : step.status === "running"
                                    ? "bg-amber-400 animate-pulse"
                                    : "bg-white/20"
                                }`}
                              />
                              <span
                                className={`text-xs font-sans font-light leading-relaxed ${
                                  step.status === "done"
                                    ? "text-white/50"
                                    : step.status === "running"
                                    ? "text-white/70"
                                    : "text-white/30"
                                }`}
                              >
                                {step.description}
                              </span>
                            </div>
                          ))}
                          <div ref={stepsEndRef} />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
