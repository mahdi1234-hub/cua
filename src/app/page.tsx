"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Monitor, Terminal, Loader2, Bot, User, Sparkles } from "lucide-react";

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

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "system",
      content:
        "CUA Agent initialized. I can interact with your computer — open apps, browse the web, manage files, write code, and more. What would you like me to do?",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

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

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages.filter((m) => m.role !== "system"), userMessage].map(
            (m) => ({ role: m.role, content: m.content })
          ),
        }),
      });

      const data = await res.json();

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.content || data.error || "I encountered an issue processing your request.",
        timestamp: new Date(),
        action: data.action,
      };

      setMessages((prev) => [...prev, assistantMessage]);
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
        <div className="absolute inset-0 bg-black/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex flex-col h-full">
        {/* Header */}
        <header className="flex items-center justify-between px-6 md:px-12 py-6 fade-in-up">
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

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-sm bg-white/5 backdrop-blur-md border border-white/10">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] uppercase tracking-widest text-white/50 font-sans">
                Agent Active
              </span>
            </div>
          </div>
        </header>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-6 md:px-12 py-4">
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`message-enter flex gap-3 ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
                style={{ animationDelay: "0.05s" }}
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
                  className={`max-w-[80%] ${
                    message.role === "user"
                      ? "bg-white/15 backdrop-blur-md border border-white/20"
                      : "bg-black/20 backdrop-blur-md border border-white/10"
                  } rounded-sm px-5 py-4`}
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
                <div className="bg-black/20 backdrop-blur-md border border-white/10 rounded-sm px-5 py-4">
                  <div className="flex items-center gap-3">
                    <Loader2 className="w-4 h-4 text-white/40 animate-spin" />
                    <span className="text-white/40 text-sm font-sans font-light">
                      Agent is thinking...
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="px-6 md:px-12 pb-8 pt-4 fade-in-up" style={{ animationDelay: "0.4s" }}>
          <div className="max-w-3xl mx-auto">
            <form onSubmit={handleSubmit}>
              <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-sm px-5 py-4 pulse-glow">
                <div className="flex items-end gap-4">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Tell the agent what to do on your computer..."
                    rows={1}
                    className="flex-1 bg-transparent text-white text-sm font-sans font-light placeholder:text-white/30 outline-none resize-none leading-relaxed max-h-32"
                    disabled={isLoading}
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || isLoading}
                    className="flex-shrink-0 text-[10px] uppercase tracking-widest bg-white text-stone-900 px-5 py-2.5 rounded-sm font-medium hover:bg-white/90 transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    <Send className="w-3 h-3" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </div>

                <div className="flex items-center gap-4 mt-3 pt-3 border-t border-white/10">
                  <span className="text-[9px] uppercase tracking-[0.15em] text-white/30 font-sans">
                    Capabilities
                  </span>
                  {["Screen Control", "File System", "Web Browse", "Code Execute"].map(
                    (cap) => (
                      <span
                        key={cap}
                        className="text-[9px] uppercase tracking-widest text-white/20 font-sans px-2 py-0.5 border border-white/10 rounded-sm"
                      >
                        {cap}
                      </span>
                    )
                  )}
                </div>
              </div>
            </form>

            <p className="text-center text-[10px] text-white/20 font-sans font-light mt-4 tracking-wide">
              Powered by Cerebras LLM & CUA Infrastructure — End-to-end AI Computer Use
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
