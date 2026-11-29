import React, { useState } from 'react';
import { 
  Sparkles, 
  Database, 
  Code, 
  Copy, 
  Check, 
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  ThumbsUp,
  RotateCcw,
  ChevronDown
} from 'lucide-react';
import FunctionCard from '../FunctionCard/FunctionCard';
import SaveToKBPrompt from '../SaveToKBPrompt/SaveToKBPrompt';
import CodeViewer from '../CodeViewer/CodeViewer';
import ThinkingAccordion from '../ThinkingAccordion/ThinkingAccordion';

export default function MessageBubble({ message, onKBSaved, onRetry }) {
  const isUser = message.role === 'user';
  const isKBHit = message.answer_source === 'kb_hit';
  const isLLMFallback = message.answer_source === 'llm_fallback';
  const isGuardrailBlocked = message.answer_source === 'guardrail_blocked' || message.query_intent === 'out_of_scope';
  const isSecurityBlocked = message.answer_source === 'security_blocked' || message.query_intent === 'prompt_injection';
  const isStreaming = Boolean(message.is_streaming);
  const [showAttachedCode, setShowAttachedCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showRetrievedFunctions, setShowRetrievedFunctions] = useState(false);

  // Compute grounding stats for display (supporting live stream & history)
  const groundingStats = message.grounding_stats || (
    isKBHit 
      ? {
          kb_percentage: Math.max(65, Math.min(95, Math.round((message.similarity_score || 0.8) * 100))),
          llm_percentage: 100 - Math.max(65, Math.min(95, Math.round((message.similarity_score || 0.8) * 100))),
          attribution_label: "Runbook Grounded",
          similarity_score: message.similarity_score || 0.0
        }
      : isLLMFallback
      ? {
          kb_percentage: 0,
          llm_percentage: 100,
          attribution_label: "General AI Knowledge",
          similarity_score: 0.0
        }
      : (isSecurityBlocked || isGuardrailBlocked)
      ? {
          kb_percentage: 0,
          llm_percentage: 0,
          attribution_label: "Policy Guardrail",
          similarity_score: 0.0
        }
      : null
  );

  const handleCopyMessage = () => {
    if (!message.message) return;
    navigator.clipboard.writeText(message.message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Helper to parse markdown-like bold, code spans, lists, and code blocks
  const renderFormattedContent = (text) => {
    if (!text) return null;

    // Split text by code fence blocks ```lang\ncode\n```
    const regex = /```([a-zA-Z0-9_#+]*)\n([\s\S]*?)```/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push({
          type: 'text',
          content: text.substring(lastIndex, match.index)
        });
      }
      parts.push({
        type: 'code',
        language: match[1] || 'code',
        content: match[2]
      });
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < text.length) {
      parts.push({
        type: 'text',
        content: text.substring(lastIndex)
      });
    }

    // Secondary line-by-line renderer for text segments
    const renderTextSegment = (textContent, isLastSegment) => {
      const lines = textContent.split('\n');
      return (
        <div className="space-y-2 leading-relaxed text-sm text-text-primary">
          {lines.map((line, lIdx) => {
            const trimmed = line.trim();
            if (!trimmed) {
              return <div key={lIdx} className="h-1.5" />;
            }

            // Headings (### or ##)
            if (trimmed.startsWith('### ')) {
              return (
                <h4 key={lIdx} className="font-bold text-sm sm:text-base text-text-primary pt-2 pb-0.5 font-display">
                  {parseInlineMarkdown(trimmed.replace(/^###\s+/, ''))}
                </h4>
              );
            }
            if (trimmed.startsWith('## ')) {
              return (
                <h3 key={lIdx} className="font-extrabold text-base sm:text-lg text-text-primary pt-3 pb-1 font-display">
                  {parseInlineMarkdown(trimmed.replace(/^##\s+/, ''))}
                </h3>
              );
            }

            // Gemini-style bullet points with hollow circle bullets (○)
            if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
              const bulletText = trimmed.replace(/^[-*]\s+/, '');
              return (
                <div key={lIdx} className="flex items-start space-x-3 pl-2 my-1">
                  <span className="text-text-muted text-base leading-none select-none mt-0.5">○</span>
                  <span className="flex-1 text-sm text-text-primary leading-relaxed">
                    {parseInlineMarkdown(bulletText)}
                  </span>
                </div>
              );
            }

            // Numbered lists
            const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
            if (numMatch) {
              return (
                <div key={lIdx} className="flex items-start space-x-3 pl-2 my-1">
                  <span className="text-brand-primary font-mono text-xs font-bold select-none mt-0.5">{numMatch[1]}.</span>
                  <span className="flex-1 text-sm text-text-primary leading-relaxed">
                    {parseInlineMarkdown(numMatch[2])}
                  </span>
                </div>
              );
            }

            // Blockquotes
            if (trimmed.startsWith('> ')) {
              return (
                <blockquote key={lIdx} className="border-l-2 border-brand-orangeBorder pl-3 py-1.5 text-text-secondary italic bg-bg-input/40 rounded-r-xl my-1.5">
                  {parseInlineMarkdown(trimmed.replace(/^>\s+/, ''))}
                </blockquote>
              );
            }

            // Standard line with inline markdown support
            return (
              <p key={lIdx} className="leading-relaxed">
                {parseInlineMarkdown(line)}
                {isStreaming && isLastSegment && lIdx === lines.length - 1 && (
                  <span className="inline-block w-2 h-4 ml-1 bg-brand-primary align-middle animate-pulse" />
                )}
              </p>
            );
          })}
        </div>
      );
    };

    // Helper for bold and inline code spans
    const parseInlineMarkdown = (lineStr) => {
      const spanRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
      const spans = [];
      let curIdx = 0;
      let spanMatch;

      while ((spanMatch = spanRegex.exec(lineStr)) !== null) {
        if (spanMatch.index > curIdx) {
          spans.push(lineStr.substring(curIdx, spanMatch.index));
        }
        const token = spanMatch[0];
        if (token.startsWith('**') && token.endsWith('**')) {
          spans.push(
            <strong key={spanMatch.index} className="font-semibold text-text-primary">
              {token.slice(2, -2)}
            </strong>
          );
        } else if (token.startsWith('`') && token.endsWith('`')) {
          spans.push(
            <code key={spanMatch.index} className="font-mono text-xs px-1.5 py-0.5 rounded-md bg-bg-input text-brand-primary border border-border-subtle">
              {token.slice(1, -1)}
            </code>
          );
        }
        curIdx = spanMatch.index + token.length;
      }

      if (curIdx < lineStr.length) {
        spans.push(lineStr.substring(curIdx));
      }

      return spans.length > 0 ? spans : lineStr;
    };

    return (
      <div className="space-y-3">
        {parts.map((p, idx) => {
          if (p.type === 'code') {
            return (
              <CodeViewer
                key={idx}
                code={p.content.trim()}
                language={p.language}
              />
            );
          }
          return (
            <React.Fragment key={idx}>
              {renderTextSegment(p.content, idx === parts.length - 1)}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  const shouldShowSaveToKB = !isUser && 
    isLLMFallback && 
    !isGuardrailBlocked &&
    !isSecurityBlocked &&
    !isStreaming && 
    message.message && 
    message.query_intent !== 'greeting' &&
    message.query_intent !== 'out_of_scope' &&
    message.query_intent !== 'prompt_injection' &&
    message.answer_source !== 'guardrail_blocked' &&
    message.answer_source !== 'security_blocked' &&
    (message.message.includes('```') || message.message.length > 180);

  // ── Gemini-Style User Message (Right-aligned sleek rounded bubble) ──
  if (isUser) {
    return (
      <div className="flex justify-end w-full animate-fade-in-up py-1.5">
        <div className="max-w-[85%] sm:max-w-[75%] rounded-[24px] rounded-br-md px-5 py-3.5 bg-bg-card border border-border-subtle/80 text-text-primary text-sm shadow-xs leading-relaxed space-y-2">
          <div className="whitespace-pre-wrap">{message.message}</div>

          {message.attached_code && (
            <div className="pt-2 border-t border-border-subtle/60 text-xs">
              <button
                onClick={() => setShowAttachedCode(!showAttachedCode)}
                className="text-brand-primary hover:underline flex items-center space-x-1.5 font-mono text-[11px]"
              >
                <Code className="w-3.5 h-3.5" />
                <span>
                  {showAttachedCode 
                    ? 'Hide Attached File' 
                    : message.attached_file_name 
                    ? `View Attached File (${message.attached_file_name})` 
                    : 'View Attached Code'}
                </span>
              </button>
              {showAttachedCode && (
                <div className="mt-2">
                  <CodeViewer 
                    code={message.attached_code} 
                    language="code" 
                    title={message.attached_file_name || "Attached Code Context"} 
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Gemini-Style Assistant Message (Left-aligned clean canvas) ──
  return (
    <div className="flex items-start space-x-3.5 sm:space-x-4 w-full animate-fade-in-up py-2">
      {/* DevKnow Spark Icon (Like Gemini Spark) */}
      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-brand-primary/10 border border-brand-orangeBorder/30 text-brand-primary flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
        <Sparkles className="w-4 h-4 text-brand-primary" />
      </div>

      {/* Message Column */}
      <div className="flex-1 min-w-0 space-y-2.5">
        {/* Top Header (Clean & Minimal: DevKnow label only) */}
        <div className="flex items-center justify-between">
          <span className="font-bold text-xs text-text-primary font-display">
            DevKnow
          </span>

          {isSecurityBlocked ? (
            <span className="flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-500 border border-rose-500/30">
              <ShieldAlert className="w-3 h-3 text-rose-500" />
              <span>Security Alert</span>
            </span>
          ) : isGuardrailBlocked ? (
            <span className="flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/30">
              <ShieldAlert className="w-3 h-3 text-amber-500" />
              <span>Domain Guardrail</span>
            </span>
          ) : null}
        </div>

        {/* Collapsible Thinking / Reasoning Process (Claude / Gemini 2.0 style) */}
        {(message.thinking_steps || isStreaming) && (
          <ThinkingAccordion
            thinkingSteps={message.thinking_steps}
            isStreaming={isStreaming && !message.message}
            latencyMs={message.latency_ms}
            groundingStats={groundingStats}
          />
        )}

        {/* Retrieved Functions Cards (Collapsible One-Line Accordion) */}
        {message.retrieved_functions && message.retrieved_functions.length > 0 && (
          <div className="my-2 rounded-xl border border-border-subtle bg-bg-panel/70 overflow-hidden transition-all duration-200">
            <button
              onClick={() => setShowRetrievedFunctions(!showRetrievedFunctions)}
              className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-bg-hover transition-colors select-none group"
            >
              <div className="flex items-center space-x-2 text-xs">
                <div className="w-5 h-5 rounded-md bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                  <Database className="w-3.5 h-3.5" />
                </div>
                <span className="font-semibold text-text-secondary group-hover:text-text-primary text-[11px]">
                  Retrieved Runbook Functions ({message.retrieved_functions.length})
                </span>
                <span className="text-[10px] text-text-muted hidden sm:inline opacity-75">
                  • Cited organizational functions
                </span>
              </div>

              <div className="flex items-center space-x-1.5 text-text-muted text-[11px]">
                <span className="text-[10px] uppercase font-mono tracking-wider opacity-60">
                  {showRetrievedFunctions ? 'Hide' : `${message.retrieved_functions.length} functions`}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    showRetrievedFunctions ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {/* Expanded Functions List */}
            {showRetrievedFunctions && (
              <div className="px-3 pb-3 pt-1 border-t border-border-subtle/60 space-y-2">
                {message.retrieved_functions.map((fn) => (
                  <FunctionCard key={fn.id} func={fn} isExpandedDefault={false} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Text Content */}
        <div className="text-text-primary text-sm leading-relaxed">
          {message.message ? (
            renderFormattedContent(message.message)
          ) : isStreaming ? (
            /* ── Sleek Modern Shimmer Placeholder (Gemini / Claude style, NO hollow boxes) ── */
            <div className="space-y-2.5 py-2 max-w-xl animate-pulse" role="status" aria-label="Synthesizing response">
              <div className="h-3 bg-brand-primary/20 rounded-full w-5/6" />
              <div className="h-3 bg-border-subtle/70 rounded-full w-full" />
              <div className="h-3 bg-border-subtle/50 rounded-full w-3/4" />
            </div>
          ) : message.is_error ? (
            /* ── Explicit Error Alert Card ── */
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs space-y-2.5">
              <div className="flex items-center space-x-2 font-semibold">
                <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
                <span>Response Generation Error</span>
              </div>
              <p className="text-text-secondary leading-relaxed">
                {message.message || "Unable to receive response from backend. The backend server might be restarting or unreachable on port 5000."}
              </p>
              {onRetry && message.user_query && (
                <button
                  onClick={() => onRetry(message.user_query)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-bg-card hover:bg-bg-hover text-brand-primary border border-brand-orangeBorder/40 font-semibold text-xs transition-colors shadow-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry Question</span>
                </button>
              )}
            </div>
          ) : null}
        </div>

        {/* Bottom Actions Row & Simple Classic Grounding Badges (Small, clean, on the same line) */}
        {!isStreaming && message.message && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 text-text-muted mt-1">
            <div className="flex items-center space-x-2">
              <button
                onClick={handleCopyMessage}
                className="flex items-center space-x-1.5 text-xs hover:text-text-primary px-2.5 py-1 rounded-lg hover:bg-bg-card border border-border-subtle/50 transition-colors shadow-2xs"
                title="Copy response content"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-emerald-500 text-[11px] font-medium">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span className="text-[11px]">Copy</span>
                  </>
                )}
              </button>
            </div>

            {/* Small, Simple, Classic Grounding Badges */}
            <div className="flex flex-wrap items-center gap-2">
              {isKBHit && (
                <>
                  <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                    <span>From Runbook</span>
                    {message.similarity_score !== undefined && (
                      <span className="opacity-75 font-mono">({Math.round(message.similarity_score * 100)}%)</span>
                    )}
                  </span>

                  {groundingStats && (
                    <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-medium bg-bg-card border border-border-subtle text-text-secondary">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                      <span>KB: {groundingStats.kb_percentage}%</span>
                      <span className="opacity-40">•</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-primary inline-block" />
                      <span>LLM: {groundingStats.llm_percentage}%</span>
                    </span>
                  )}
                </>
              )}

              {isLLMFallback && (
                <>
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-bg-input text-text-muted border border-border-subtle">
                    <span>General AI</span>
                  </span>
                  {groundingStats && (
                    <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full font-mono text-[10px] bg-bg-card border border-border-subtle text-text-muted">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-primary inline-block" />
                      <span>LLM: 100%</span>
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Save to KB Prompt if response was an LLM fallback and has technical content */}
        {shouldShowSaveToKB && (
          <SaveToKBPrompt
            query={message.user_query || 'Developer query'}
            responseText={message.message}
            similarityScore={message.similarity_score}
            onSaved={onKBSaved}
          />
        )}
      </div>
    </div>
  );
}
