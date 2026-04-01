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
  Eye,
  Plug,
  Check,
  X,
  ChevronDown,
  Link2,
  Lock,
} from "lucide-react";

interface Integration {
  id: string;
  name: string;
  icon: string;
  description: string;
  category: string;
  authType: string;
  connected: boolean;
  dataCount?: number;
}

interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  action?: { type: string; description: string; status: string };
  showIntegration?: string;
  integrationCard?: {
    integrationId: string;
    status: "prompt" | "authenticating" | "connected" | "failed";
  };
}

interface AgentStep {
  id: string;
  description: string;
  status: "pending" | "running" | "done";
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "system",
      content:
        "Hello! I'm CUA, your AI assistant. I can answer questions, help with computer tasks, and access data from your connected tools. Try asking me anything, or type \"connect slack\" to link a tool.",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showScreen, setShowScreen] = useState(false);
  const [showIntegrationsPanel, setShowIntegrationsPanel] = useState(false);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [agentSteps, setAgentSteps] = useState<AgentStep[]>([]);
  const [sessionStatus, setSessionStatus] = useState("idle");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const stepsEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);
  useEffect(() => { stepsEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [agentSteps]);

  // Fetch integrations list
  const fetchIntegrations = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations");
      const data = await res.json();
      setIntegrations(data.integrations || []);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { fetchIntegrations(); }, [fetchIntegrations]);

  // Connect an integration
  const handleConnect = async (integrationId: string, credentials: Record<string, string> = {}) => {
    // Update the message card to show authenticating
    setMessages((prev) =>
      prev.map((m) =>
        m.integrationCard?.integrationId === integrationId
          ? { ...m, integrationCard: { integrationId, status: "authenticating" as const } }
          : m
      )
    );

    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ integrationId, credentials }),
      });

      const data = await res.json();

      if (data.success) {
        // Update card status
        setMessages((prev) =>
          prev.map((m) =>
            m.integrationCard?.integrationId === integrationId
              ? { ...m, integrationCard: { integrationId, status: "connected" as const } }
              : m
          )
        );

        // Add confirmation message
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: "assistant",
            content: data.message + " You can now ask me questions about your " +
              integrations.find((i) => i.id === integrationId)?.name + " data.",
            timestamp: new Date(),
          },
        ]);

        fetchIntegrations();
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.integrationCard?.integrationId === integrationId
              ? { ...m, integrationCard: { integrationId, status: "failed" as const } }
              : m
          )
        );
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.integrationCard?.integrationId === integrationId
            ? { ...m, integrationCard: { integrationId, status: "failed" as const } }
            : m
        )
      );
    }
  };

  // Simulate agent steps
  const simulateSteps = useCallback(async (content: string) => {
    const stepRegex = /(?:^|\n)\s*(?:\d+[\.\)]\s*\*{0,2}|[-•]\s*\*{0,2})(.+?)(?=\n|$)/gm;
    const matches = [...content.matchAll(stepRegex)];
    const steps = matches.map((m) => m[1].replace(/\*{1,2}/g, "").trim()).filter((s) => s.length > 5).slice(0, 8);
    if (steps.length === 0) return;
    setShowScreen(true);
    setSessionStatus("executing");
    for (let i = 0; i < steps.length; i++) {
      const step: AgentStep = { id: `s-${Date.now()}-${i}`, description: steps[i], status: "running" };
      setAgentSteps((prev) => [...prev, step]);
      await new Promise((r) => setTimeout(r, 700 + Math.random() * 900));
      setAgentSteps((prev) => prev.map((s) => (s.id === step.id ? { ...s, status: "done" } : s)));
    }
    setSessionStatus("completed");
    setTimeout(() => setSessionStatus("idle"), 3000);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMsg: Message = { id: Date.now().toString(), role: "user", content: input.trim(), timestamp: new Date() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);
    setAgentSteps([]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages.filter((m) => m.role !== "system"), userMsg].map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await res.json();

      // If the agent wants to show an integration card
      if (data.showIntegration) {
        const integration = integrations.find((i) => i.id === data.showIntegration);
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: "assistant",
            content: data.content,
            timestamp: new Date(),
            integrationCard: { integrationId: data.showIntegration, status: "prompt" },
          },
        ]);
      } else {
        const assistantMsg: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: data.content || "Sorry, something went wrong.",
          timestamp: new Date(),
          action: data.action,
        };
        setMessages((prev) => [...prev, assistantMsg]);

        if (data.action) simulateSteps(data.content);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: (Date.now() + 1).toString(), role: "assistant", content: "Connection error.", timestamp: new Date() },
      ]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmit(e); }
  };

  const connectedCount = integrations.filter((i) => i.connected).length;

  return (
    <main className="relative w-full h-screen overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 z-0">
        <img src="https://hoirqrkdgbmvpwutwuwj.supabase.co/storage/v1/object/public/assets/assets/46011e44-1f9d-4c5e-b716-300b8ce1381e_3840w.jpg" alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-black/40" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-black/10" />
      </div>

      <div className="relative z-10 flex flex-col h-full">
        {/* Header */}
        <header className="flex items-center justify-between px-6 md:px-8 py-4 fade-in-up">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-sm bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center">
              <Monitor className="w-4 h-4 text-white/80" />
            </div>
            <div>
              <h1 className="text-white font-serif text-lg tracking-tight leading-none">CUA</h1>
              <span className="text-[9px] uppercase tracking-[0.2em] text-white/40 font-sans font-light">AI Agent</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={() => setShowIntegrationsPanel(!showIntegrationsPanel)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-sm backdrop-blur-md border transition-all duration-300 ${showIntegrationsPanel ? "bg-white/15 border-white/30 text-white/80" : "bg-white/5 border-white/10 text-white/40 hover:text-white/60"}`}>
              <Plug className="w-3.5 h-3.5" />
              <span className="text-[10px] uppercase tracking-widest font-sans">Integrations</span>
              {connectedCount > 0 && (
                <span className="text-[9px] bg-emerald-500/30 text-emerald-300 px-1.5 py-0.5 rounded-sm">{connectedCount}</span>
              )}
            </button>

            <button onClick={() => setShowScreen(!showScreen)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-sm backdrop-blur-md border transition-all duration-300 ${showScreen ? "bg-white/15 border-white/30 text-white/80" : "bg-white/5 border-white/10 text-white/40 hover:text-white/60"}`}>
              <Eye className="w-3.5 h-3.5" />
              <span className="text-[10px] uppercase tracking-widest font-sans hidden sm:inline">Screen</span>
            </button>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-sm bg-white/5 backdrop-blur-md border border-white/10">
              <div className={`w-1.5 h-1.5 rounded-full ${sessionStatus === "executing" ? "bg-amber-400 animate-pulse" : sessionStatus === "completed" ? "bg-emerald-400" : "bg-white/30"}`} />
              <span className="text-[10px] uppercase tracking-widest text-white/50 font-sans">
                {sessionStatus === "executing" ? "Working" : sessionStatus === "completed" ? "Done" : "Ready"}
              </span>
            </div>
          </div>
        </header>

        {/* Integrations Panel (slide-down) */}
        {showIntegrationsPanel && (
          <div className="mx-6 md:mx-8 mb-3 bg-black/40 backdrop-blur-md border border-white/10 rounded-sm p-4 fade-in-up">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] uppercase tracking-widest text-white/50 font-sans">Available Integrations</span>
              <button onClick={() => setShowIntegrationsPanel(false)} className="text-white/30 hover:text-white/60"><X className="w-3.5 h-3.5" /></button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {integrations.map((ig) => (
                <button key={ig.id} onClick={() => {
                  if (!ig.connected) {
                    setMessages((prev) => [...prev, {
                      id: Date.now().toString(), role: "assistant",
                      content: `Let's connect your ${ig.name} account.`,
                      timestamp: new Date(),
                      integrationCard: { integrationId: ig.id, status: "prompt" },
                    }]);
                    setShowIntegrationsPanel(false);
                  }
                }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-sm border transition-all ${ig.connected ? "bg-emerald-500/10 border-emerald-500/30" : "bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20"}`}>
                  <span className="text-lg">{ig.icon}</span>
                  <div className="text-left">
                    <span className="text-white/80 text-xs font-sans block">{ig.name}</span>
                    {ig.connected ? (
                      <span className="text-emerald-400/70 text-[9px] uppercase tracking-widest">Connected</span>
                    ) : (
                      <span className="text-white/30 text-[9px] uppercase tracking-widest">Connect</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Main Area */}
        <div className="flex-1 flex overflow-hidden">
          {/* Chat */}
          <div className={`flex flex-col transition-all duration-500 ${showScreen ? "w-1/2" : "w-full"}`}>
            <div className="flex-1 overflow-y-auto px-6 md:px-8 py-4">
              <div className="max-w-2xl mx-auto space-y-4">
                {messages.map((msg) => (
                  <div key={msg.id}>
                    <div className={`message-enter flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                      {msg.role !== "user" && (
                        <div className="flex-shrink-0 w-7 h-7 rounded-sm bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center mt-1">
                          {msg.role === "system" ? <Sparkles className="w-3.5 h-3.5 text-white/60" /> : <Bot className="w-3.5 h-3.5 text-white/60" />}
                        </div>
                      )}

                      <div className={`max-w-[85%] ${msg.role === "user" ? "bg-white/15 backdrop-blur-md border border-white/20" : "bg-black/30 backdrop-blur-md border border-white/10"} rounded-sm px-4 py-3`}>
                        <p className="text-white/90 text-sm font-sans font-light leading-relaxed whitespace-pre-wrap">{msg.content}</p>

                        {msg.action && (
                          <div className="mt-3 pt-3 border-t border-white/10 flex items-center gap-2">
                            <Terminal className="w-3 h-3 text-white/50" />
                            <span className="text-[10px] uppercase tracking-widest text-white/50">{msg.action.type}</span>
                            <div className={`w-1.5 h-1.5 rounded-full ${msg.action.status === "completed" ? "bg-emerald-400" : "bg-amber-400 animate-pulse"}`} />
                            <span className={`text-[10px] uppercase tracking-widest ${msg.action.status === "completed" ? "text-emerald-400/80" : "text-amber-400/80"}`}>
                              {msg.action.status === "executing" ? "Agent Executing" : msg.action.status}
                            </span>
                          </div>
                        )}
                      </div>

                      {msg.role === "user" && (
                        <div className="flex-shrink-0 w-7 h-7 rounded-sm bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center mt-1">
                          <User className="w-3.5 h-3.5 text-white/60" />
                        </div>
                      )}
                    </div>

                    {/* Inline Integration Card */}
                    {msg.integrationCard && (
                      <div className="ml-10 mt-2 message-enter">
                        <IntegrationCard
                          integrationId={msg.integrationCard.integrationId}
                          status={msg.integrationCard.status}
                          integration={integrations.find((i) => i.id === msg.integrationCard?.integrationId)}
                          onConnect={(creds) => handleConnect(msg.integrationCard!.integrationId, creds)}
                        />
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
                        <span className="text-white/40 text-sm font-sans font-light">Thinking...</span>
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
                  <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-sm px-4 py-3">
                    <div className="flex items-end gap-3">
                      <textarea ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={handleKeyDown}
                        placeholder="Ask anything, or type 'connect slack' to add a tool..."
                        rows={1} className="flex-1 bg-transparent text-white text-sm font-sans font-light placeholder:text-white/30 outline-none resize-none leading-relaxed max-h-32" disabled={isLoading} autoFocus />
                      <button type="submit" disabled={!input.trim() || isLoading}
                        className="flex-shrink-0 text-[10px] uppercase tracking-widest bg-white text-stone-900 px-4 py-2 rounded-sm font-medium hover:bg-white/90 transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2">
                        <Send className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>

          {/* Screen Panel */}
          {showScreen && (
            <div className="w-1/2 flex flex-col border-l border-white/10 fade-in-up">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/20 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <Monitor className="w-3.5 h-3.5 text-white/50" />
                  <span className="text-[10px] uppercase tracking-widest text-white/50 font-sans">Agent Screen</span>
                </div>
              </div>
              <div className="flex-1 flex flex-col bg-black/40 backdrop-blur-sm overflow-hidden">
                <div className="flex-1 relative bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 m-3 rounded-sm border border-white/5 overflow-hidden">
                  <div className="absolute inset-0 opacity-20">
                    <div className="absolute top-1/4 left-1/4 w-32 h-32 bg-blue-500/20 rounded-full blur-3xl" />
                    <div className="absolute bottom-1/3 right-1/4 w-40 h-40 bg-purple-500/20 rounded-full blur-3xl" />
                  </div>
                  {sessionStatus === "executing" && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                      <div className="w-4 h-4 bg-white rounded-full animate-ping opacity-30" />
                      <div className="absolute inset-0 w-4 h-4 bg-white rounded-full opacity-60" />
                    </div>
                  )}
                  <div className="absolute bottom-0 left-0 right-0 h-8 bg-black/60 backdrop-blur-md border-t border-white/10 flex items-center px-3">
                    <span className="text-[8px] text-white/30 font-mono ml-auto">{new Date().toLocaleTimeString()}</span>
                  </div>
                </div>
                <div className="h-44 border-t border-white/10 bg-black/30 overflow-y-auto px-4 py-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Terminal className="w-3 h-3 text-white/40" />
                    <span className="text-[10px] uppercase tracking-widest text-white/40 font-sans">Activity Log</span>
                  </div>
                  {agentSteps.length === 0 ? (
                    <p className="text-white/20 text-xs font-sans font-light italic">Waiting for a task...</p>
                  ) : (
                    <div className="space-y-1.5">
                      {agentSteps.map((step) => (
                        <div key={step.id} className="flex items-start gap-2 message-enter">
                          <div className={`mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0 ${step.status === "done" ? "bg-emerald-400" : "bg-amber-400 animate-pulse"}`} />
                          <span className={`text-xs font-sans font-light ${step.status === "done" ? "text-white/50" : "text-white/70"}`}>{step.description}</span>
                        </div>
                      ))}
                      <div ref={stepsEndRef} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

// Inline Integration Card Component
function IntegrationCard({
  integrationId,
  status,
  integration,
  onConnect,
}: {
  integrationId: string;
  status: "prompt" | "authenticating" | "connected" | "failed";
  integration?: Integration;
  onConnect: (credentials: Record<string, string>) => void;
}) {
  const [apiKey, setApiKey] = useState("");

  if (!integration) return null;

  return (
    <div className={`bg-black/40 backdrop-blur-md border rounded-sm p-4 max-w-sm transition-all ${
      status === "connected" ? "border-emerald-500/30" : status === "failed" ? "border-red-500/30" : "border-white/15"
    }`}>
      <div className="flex items-center gap-3 mb-3">
        <span className="text-2xl">{integration.icon}</span>
        <div>
          <h4 className="text-white/90 text-sm font-sans font-medium">{integration.name}</h4>
          <p className="text-white/40 text-[10px] uppercase tracking-widest">{integration.description}</p>
        </div>
      </div>

      {status === "prompt" && (
        <div className="space-y-3">
          {integration.authType === "oauth2" ? (
            <button onClick={() => onConnect({})}
              className="w-full flex items-center justify-center gap-2 bg-white/10 hover:bg-white/15 border border-white/20 text-white/80 text-xs font-sans py-2.5 rounded-sm transition-all">
              <Lock className="w-3 h-3" />
              <span className="uppercase tracking-widest text-[10px]">Authenticate with {integration.name}</span>
            </button>
          ) : (
            <div className="space-y-2">
              <input type="text" value={apiKey} onChange={(e) => setApiKey(e.target.value)}
                placeholder={`Enter ${integration.authType === "api_key" ? "API Key" : "Token"}`}
                className="w-full bg-white/5 border border-white/10 text-white/80 text-xs font-sans px-3 py-2 rounded-sm outline-none placeholder:text-white/20 focus:border-white/30" />
              <button onClick={() => onConnect({ apiKey })} disabled={!apiKey.trim()}
                className="w-full flex items-center justify-center gap-2 bg-white text-stone-900 text-[10px] uppercase tracking-widest font-medium py-2 rounded-sm hover:bg-white/90 transition-all disabled:opacity-30">
                <Link2 className="w-3 h-3" />
                Connect
              </button>
            </div>
          )}
        </div>
      )}

      {status === "authenticating" && (
        <div className="flex items-center justify-center gap-2 py-3">
          <Loader2 className="w-4 h-4 text-white/40 animate-spin" />
          <span className="text-white/40 text-xs font-sans">Authenticating & syncing data...</span>
        </div>
      )}

      {status === "connected" && (
        <div className="flex items-center gap-2 py-2">
          <Check className="w-4 h-4 text-emerald-400" />
          <span className="text-emerald-400/80 text-xs font-sans">Connected successfully</span>
        </div>
      )}

      {status === "failed" && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 py-2">
            <X className="w-4 h-4 text-red-400" />
            <span className="text-red-400/80 text-xs font-sans">Connection failed</span>
          </div>
          <button onClick={() => onConnect({})}
            className="w-full text-[10px] uppercase tracking-widest text-white/40 hover:text-white/60 py-1">
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
