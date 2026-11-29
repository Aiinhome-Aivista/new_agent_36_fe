import React, { useState, useRef, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Code2,
  Trash2,
  Sparkles,
  Plus,
  ArrowUp,
  AlertCircle,
  RotateCcw,
  FileCode,
  X,
  Paperclip,
} from "lucide-react";
import MessageBubble from "../MessageBubble/MessageBubble";
import { api } from "../../services/api";

export default function ChatInterface({
  sessionId,
  onSessionChange,
  onConversationUpdated,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [messages, setMessages] = useState([]);
  const [inputQuery, setInputQuery] = useState("");
  const [attachedCode, setAttachedCode] = useState("");
  const [attachedFile, setAttachedFile] = useState(null);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("all");
  const [isLoading, setIsLoading] = useState(false);
  const [isSessionLoading, setIsSessionLoading] = useState(false);
  const [sessionError, setSessionError] = useState(null);
  const [streamingMessage, setStreamingMessage] = useState(null);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const attachMenuRef = useRef(null);

  // Close attach menu on click outside or Escape key
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        attachMenuRef.current &&
        !attachMenuRef.current.contains(event.target) &&
        !event.target.closest("#attach-button")
      ) {
        setShowAttachMenu(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowAttachMenu(false);
      }
    };
    if (showAttachMenu) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showAttachMenu]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingMessage]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [inputQuery]);

  // Check URL search parameters (when navigated from Landing Page starter cards)
  useEffect(() => {
    const q = searchParams.get("q");
    const lang = searchParams.get("lang");
    if (q) {
      setInputQuery(q);
      if (lang) setSelectedLanguage(lang);
      // Clean query from URL
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  // Load conversation on sessionId change
  useEffect(() => {
    if (sessionId) {
      loadConversation(sessionId);
    } else {
      setMessages([]);
      setSessionError(null);
    }
  }, [sessionId]);

  const loadConversation = async (sid, retryCount = 0) => {
    try {
      setIsSessionLoading(true);
      setSessionError(null);
      const data = await api.getConversation(sid);
      if (data.success && data.messages) {
        setMessages(data.messages);
      } else {
        setMessages([]);
      }
    } catch (e) {
      if (retryCount < 1) {
        setTimeout(() => loadConversation(sid, retryCount + 1), 1000);
      } else {
        setSessionError("Unable to connect to backend server on port 5000.");
        setMessages([]);
      }
    } finally {
      setIsSessionLoading(false);
    }
  };

  const handleFileAttach = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      alert("File size exceeds 2 MB limit.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result || "";
      setAttachedFile({
        name: file.name,
        size: file.size,
      });
      setAttachedCode(content);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleRemoveFile = () => {
    setAttachedFile(null);
    setAttachedCode("");
  };

  const handleSend = async (e, retryQuery = null) => {
    if (e) e.preventDefault();
    let query = (typeof retryQuery === "string" ? retryQuery : inputQuery).trim();
    if ((!query && !attachedCode) || isLoading) return;

    if (!query && attachedFile) {
      query = `Please review and explain this attached file (${attachedFile.name}) according to our company standards.`;
    }

    const userMessage = {
      role: "user",
      message: query,
      attached_code: !retryQuery && attachedCode.trim() ? attachedCode.trim() : null,
      attached_file_name: !retryQuery && attachedFile?.name ? attachedFile.name : null,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!retryQuery) {
      setInputQuery("");
      setAttachedCode("");
      setAttachedFile(null);
    }
    setIsLoading(true);

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    let activeAssistantMsg = {
      role: "assistant",
      message: "",
      user_query: query,
      answer_source: "none",
      similarity_score: 0.0,
      retrieved_functions: [],
      query_intent: null,
      thinking_steps: [],
      grounding_stats: null,
      latency_ms: 0,
      is_streaming: true,
    };

    setStreamingMessage(activeAssistantMsg);
    let streamFinished = false;

    await api.sendChatStream({
      query: query,
      sessionId: sessionId,
      selectedLanguage: selectedLanguage,
      attachedCode: userMessage.attached_code,
      onMetadata: (metadata) => {
        activeAssistantMsg = {
          ...activeAssistantMsg,
          answer_source: metadata.source,
          similarity_score: metadata.similarity_score,
          retrieved_functions: metadata.retrieved_functions || [],
          query_intent: metadata.intent,
          thinking_steps: metadata.thinking_steps || [],
          grounding_stats: metadata.grounding_stats || null,
          latency_ms: metadata.latency_ms || 0,
        };
        setStreamingMessage({ ...activeAssistantMsg });
      },
      onToken: (token) => {
        activeAssistantMsg.message += token;
        setStreamingMessage({ ...activeAssistantMsg });
      },
      onDone: (doneData) => {
        if (streamFinished) return;
        streamFinished = true;
        setIsLoading(false);
        const finalMsg = { ...activeAssistantMsg, is_streaming: false };
        setMessages((prev) => [...prev, finalMsg]);
        setStreamingMessage(null);
        onConversationUpdated?.();
      },
      onError: (err) => {
        if (streamFinished) return;
        streamFinished = true;
        setIsLoading(false);
        console.error("[DevKnow Stream Connection Error]:", err);
        const fallbackText =
          activeAssistantMsg.retrieved_functions?.length > 0
            ? activeAssistantMsg.message ||
              "I have retrieved the relevant organizational function(s) above. You can view their complete implementation details in the function cards."
            : activeAssistantMsg.message ||
              "Unable to reach the assistant service. Please check your connection and try again.";
        const finalMsg = {
          ...activeAssistantMsg,
          message: fallbackText,
          is_streaming: false,
          is_error: !activeAssistantMsg.message,
        };
        setMessages((prev) => [...prev, finalMsg]);
        setStreamingMessage(null);
        onConversationUpdated?.();
      },
    });
  };

  const handleClearChat = async () => {
    if (sessionId) {
      await api.deleteConversation(sessionId).catch(() => {});
      onConversationUpdated?.();
    }
    setMessages([]);
    setStreamingMessage(null);
  };

  return (
    <div className="flex flex-col h-full bg-bg-base relative transition-colors duration-250">
      {/* Top Subtle Header Bar with Clear Chat */}
      {messages.length > 0 && (
        <div className="px-6 py-2 flex items-center justify-end z-10 shrink-0 border-b border-border-subtle/40 bg-bg-base">
          <button
            onClick={handleClearChat}
            className="flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs text-text-muted hover:text-red-500 hover:bg-red-500/10 transition-colors"
            title="Clear Conversation"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Chat</span>
          </button>
        </div>
      )}

      {/* ── Messages Scroll Area (Gemini-style spacious center column, NO divide-y) ── */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 custom-scrollbar">
        <div className="max-w-3xl sm:max-w-4xl mx-auto space-y-6">
          {/* Skeleton Loader while loading session conversation messages */}
          {isSessionLoading && (
            <div className="space-y-6 animate-pulse py-4">
              {/* User question skeleton bubble */}
              <div className="flex justify-end">
                <div className="w-2/3 sm:w-1/2 rounded-2xl rounded-tr-xs bg-bg-card border border-border-subtle/60 p-4 space-y-2">
                  <div className="h-3.5 w-3/4 bg-border-subtle/80 rounded" />
                </div>
              </div>

              {/* Assistant response skeleton bubble */}
              <div className="flex space-x-3 items-start">
                <div className="w-8 h-8 rounded-xl bg-brand-primary/20 shrink-0 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-brand-primary opacity-60" />
                </div>
                <div className="flex-1 rounded-2xl bg-bg-card border border-border-subtle/60 p-5 space-y-3">
                  <div className="h-4 w-1/4 bg-brand-primary/20 rounded" />
                  <div className="h-3 w-5/6 bg-border-subtle/80 rounded" />
                  <div className="h-3 w-4/6 bg-border-subtle/70 rounded" />
                  <div className="h-3 w-1/2 bg-border-subtle/60 rounded" />
                </div>
              </div>

              {/* Second User question skeleton */}
              <div className="flex justify-end">
                <div className="w-1/2 sm:w-1/3 rounded-2xl rounded-tr-xs bg-bg-card border border-border-subtle/60 p-4 space-y-2">
                  <div className="h-3.5 w-4/5 bg-border-subtle/80 rounded" />
                </div>
              </div>

              {/* Second Assistant response skeleton */}
              <div className="flex space-x-3 items-start">
                <div className="w-8 h-8 rounded-xl bg-brand-primary/20 shrink-0 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-brand-primary opacity-60" />
                </div>
                <div className="flex-1 rounded-2xl bg-bg-card border border-border-subtle/60 p-5 space-y-3">
                  <div className="h-4 w-1/3 bg-brand-primary/20 rounded" />
                  <div className="h-3 w-full bg-border-subtle/80 rounded" />
                  <div className="h-3 w-4/5 bg-border-subtle/70 rounded" />
                </div>
              </div>
            </div>
          )}

          {/* Backend Connection Error Banner */}
          {sessionError && (
            <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-400 animate-fade-in-up">
              <div className="flex items-center space-x-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{sessionError} Please verify DevKnow is running on port 5000.</span>
              </div>
              <button
                onClick={() => loadConversation(sessionId)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-bg-card hover:bg-bg-hover text-text-primary border border-border-subtle text-xs transition-colors shrink-0 shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5 text-brand-primary" />
                <span>Retry Connection</span>
              </button>
            </div>
          )}

          {/* Empty Conversation Welcome Screen */}
          {!isSessionLoading && messages.length === 0 && !streamingMessage && !sessionError && (
            <div className="h-full flex flex-col items-center justify-center py-16 text-center max-w-lg mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-brand-primary/10 text-brand-primary flex items-center justify-center mb-4 shadow-xs">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-text-primary mb-2 font-display">
                Hello, Developer
              </h2>
              <p className="text-xs sm:text-sm text-text-secondary leading-relaxed mb-8 max-w-md">
                Ask questions to search company runbooks, understand complex
                code implementations, or optimize logic with zero
                hallucinations.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left w-full text-xs">
                {[
                  "Find functions that validate parts or breakers",
                  "Explain the IsRealBreakerPart method",
                  "Can you improve this function's performance?",
                  "Convert this C# rule to Python",
                ].map((suggestion, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setInputQuery(suggestion);
                      textareaRef.current?.focus();
                    }}
                    className="p-3 rounded-2xl border border-border-subtle bg-bg-card hover:bg-bg-hover hover:border-brand-orangeBorder text-text-primary transition-all text-left shadow-xs"
                  >
                    "{suggestion}"
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Render All Messages */}
          {!isSessionLoading && messages.map((msg, index) => (
            <MessageBubble 
              key={msg.id || index} 
              message={msg} 
              onKBSaved={onConversationUpdated} 
              onRetry={(q) => handleSend(null, q)}
            />
          ))}

          {/* Active Streaming Message */}
          {streamingMessage && (
            <MessageBubble 
              message={streamingMessage} 
              onKBSaved={onConversationUpdated} 
            />
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* ── Gemini Floating Rounded Input Area ── */}
      <div className="w-full pb-4 px-4 bg-gradient-to-t from-bg-base via-bg-base to-transparent pt-2 shrink-0">
        <div className="max-w-3xl sm:max-w-4xl mx-auto">
          <form onSubmit={handleSend} className="space-y-2">
            {/* Attached File Chip (ChatGPT / Claude style) */}
            {attachedFile && (
              <div className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-bg-card border border-border-subtle shadow-xs w-fit text-xs animate-fade-in-up">
                <FileCode className="w-4 h-4 text-brand-primary shrink-0" />
                <span className="font-semibold text-text-primary truncate max-w-xs">{attachedFile.name}</span>
                <span className="text-[10px] text-text-muted font-mono">({(attachedFile.size / 1024).toFixed(1)} KB)</span>
                <button
                  type="button"
                  onClick={handleRemoveFile}
                  className="p-0.5 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
                  title="Remove attached file"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Gemini Floating Pill Container */}
            <div className="rounded-[28px] bg-bg-card border border-border-subtle focus-within:border-brand-primary p-3 shadow-lg transition-all duration-200">
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask DevKnow, search code, or paste snippets directly..."
                className="w-full bg-transparent text-sm text-text-primary placeholder-text-placeholder focus:outline-none resize-none px-3 py-1.5 max-h-36 leading-relaxed"
              />

              {/* Bottom Controls Row inside Pill */}
              <div className="flex items-center justify-between pt-2 px-1">
                {/* Left: Attach File (+) button with Gemini-style Popover Menu */}
                <div className="flex items-center space-x-2 relative">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={(e) => {
                      setShowAttachMenu(false);
                      handleFileAttach(e);
                    }}
                    accept=".py,.cs,.ts,.js,.jsx,.tsx,.java,.go,.sql,.cpp,.c,.txt,.md,.json,.yaml,.yml"
                    className="hidden"
                  />

                  {/* Gemini-Style Popover Menu */}
                  {showAttachMenu && (
                    <div
                      ref={attachMenuRef}
                      className="absolute bottom-12 left-0 z-50 w-48 rounded-2xl bg-bg-card border border-border-subtle shadow-2xl p-1.5 space-y-1 animate-fade-in-up"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowAttachMenu(false);
                          fileInputRef.current?.click();
                        }}
                        className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs sm:text-[13px] text-text-primary hover:bg-bg-hover transition-colors font-medium text-left select-none group"
                      >
                        <Paperclip className="w-4 h-4 text-text-muted group-hover:text-text-primary shrink-0 transition-colors" />
                        <span>Upload files</span>
                      </button>
                    </div>
                  )}

                  <button
                    id="attach-button"
                    type="button"
                    onClick={() => setShowAttachMenu((prev) => !prev)}
                    className={`p-2 rounded-full text-xs flex items-center justify-center transition-all ${
                      showAttachMenu
                        ? "bg-bg-hover text-text-primary border border-border-subtle"
                        : attachedFile
                        ? "bg-brand-primary/10 text-brand-primary border border-brand-primary/30"
                        : "text-text-muted hover:text-text-primary hover:bg-bg-hover"
                    }`}
                    title={showAttachMenu ? "Close menu" : "Attach file"}
                  >
                    {showAttachMenu ? (
                      <X className="w-4 h-4 transition-transform duration-150" />
                    ) : (
                      <Plus className="w-4 h-4 transition-transform duration-150" />
                    )}
                  </button>
                </div>

                {/* Right: Grounding Status + Send Button */}
                <div className="flex items-center space-x-2">
                  <span className="hidden sm:inline-flex items-center space-x-1.5 text-[11px] text-text-muted px-2.5 py-1 rounded-full bg-bg-input">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Grounded KB</span>
                  </span>

                  <button
                    type="submit"
                    disabled={isLoading || (!inputQuery.trim() && !attachedFile)}
                    className="w-8 h-8 rounded-full bg-brand-button hover:bg-brand-hover text-white disabled:opacity-30 flex items-center justify-center transition-all shadow-xs active:scale-95"
                    title="Send message"
                  >
                    {isLoading ? (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <ArrowUp className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Gemini-style Disclaimer */}
          <p className="text-[11px] text-text-muted text-center pt-2 select-none">
            DevKnow is an AI assistant and can make mistakes. Verify critical
            code and runbook logic.
          </p>
        </div>
      </div>
    </div>
  );
}
