import React, { useEffect, useRef, useState } from "react";
import { MessageCircle, RefreshCw, SendHorizontal, ShoppingCart, Sparkles, X } from "lucide-react";
import { ContactLink } from "./Shared";
import { FounderAvatar } from "./FounderAvatar";

export interface ChatMessage {
  from: "bot" | "user";
  text: string;
}

interface AskDaraWidgetProps {
  chatOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  chatMsgs: ChatMessage[];
  chatInput: string;
  onInputChange: (value: string) => void;
  chatLoading: boolean;
  chatMode: "ai" | "fallback";
  chatNotice: string;
  aiAvailable: boolean | null;
  onSend: (text: string) => void;
  onRetryAi: () => void;
  onOrderClick: () => void;
  launcherRef: React.RefObject<HTMLButtonElement>;
  inputRef: React.RefObject<HTMLInputElement>;
  endRef: React.RefObject<HTMLDivElement>;
}

const QUICK_SUGGESTIONS = [
  "Website pricing",
  "Our services",
  "Redesign my website",
  "How to order",
] as const;

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*\n]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function AskDaraWidget({
  chatOpen,
  onToggle,
  onClose,
  chatMsgs,
  chatInput,
  onInputChange,
  chatLoading,
  chatMode,
  chatNotice,
  aiAvailable,
  onSend,
  onRetryAi,
  onOrderClick,
  launcherRef,
  inputRef,
  endRef,
}: AskDaraWidgetProps) {
  const hasWavedRef = useRef(false);
  const [waving, setWaving] = useState(false);

  // Trigger brief friendly wave animation once on first open
  useEffect(() => {
    if (chatOpen && !hasWavedRef.current) {
      hasWavedRef.current = true;
      setWaving(true);
      const timer = window.setTimeout(() => setWaving(false), 1600);
      return () => window.clearTimeout(timer);
    }
  }, [chatOpen]);

  const isLiveAiActive = aiAvailable === true && chatMode === "ai";
  const isFallback = chatMode === "fallback";

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        className={`chat-launcher${chatOpen ? " is-open" : ""}`}
        onClick={onToggle}
        aria-label={chatOpen ? "Close Ask Dara assistant" : "Open Ask Dara AI assistant"}
        aria-expanded={chatOpen}
        aria-controls="ask-dara-panel"
      >
        <span className="chat-launcher-avatar">
          <FounderAvatar size={44} idle={!chatOpen} />
          {isLiveAiActive && (
            <span className="chat-status-dot" aria-hidden="true" />
          )}
        </span>
        <span className="chat-launcher-copy">
          <strong className="chat-launcher-title">Ask Dara</strong>
          <span className="chat-launcher-sub">DBD AI assistant</span>
        </span>
        {isLiveAiActive && <span className="skip">Live AI available</span>}
      </button>

      {chatOpen && (
        <section
          id="ask-dara-panel"
          aria-label="Ask Dara, DBD AI assistant"
          className="chat-panel"
        >
          <header className="chat-header">
            <div className="chat-header-id">
              <div className="chat-header-avatar">
                <FounderAvatar size={44} idle waving={waving} />
                {isLiveAiActive && (
                  <span className="chat-status-dot" aria-hidden="true" />
                )}
              </div>
              <div className="chat-header-copy">
                <div className="chat-header-title-row">
                  <strong>Ask Dara</strong>
                  <span className="chat-ai-badge">
                    <Sparkles size={11} aria-hidden="true" />
                    AI Assistant
                  </span>
                </div>
                <span className="chat-header-sub">
                  Automated DBD guide · Not Dara personally
                </span>
              </div>
            </div>
            <button
              type="button"
              className="chat-close-btn"
              aria-label="Close Ask Dara chat"
              onClick={onClose}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          {isFallback && chatNotice && (
            <div role="status" className="chat-fallback-notice">
              <span>{chatNotice}</span>
              <button
                type="button"
                className="chat-retry-btn"
                disabled={chatLoading}
                onClick={onRetryAi}
              >
                <RefreshCw size={12} aria-hidden="true" />
                Retry AI
              </button>
            </div>
          )}

          <div role="log" aria-live="polite" className="chat-messages">
            {chatMsgs.map((m, i) =>
              m.from === "bot" ? (
                <div key={i} className="chat-row is-bot">
                  <div className="chat-mini-avatar">
                    <FounderAvatar size={28} />
                  </div>
                  <div className="chat-bubble is-bot">{renderFormattedText(m.text)}</div>
                </div>
              ) : (
                <div key={i} className="chat-row is-user">
                  <div className="chat-bubble is-user">{m.text}</div>
                </div>
              ),
            )}

            {chatLoading && (
              <div className="chat-row is-bot" aria-label="Ask Dara is typing">
                <div className="chat-mini-avatar">
                  <FounderAvatar size={28} />
                </div>
                <div className="chat-typing-dots">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="chat-chips" role="group" aria-label="Suggested questions">
            {QUICK_SUGGESTIONS.map((chip) => (
              <button
                key={chip}
                type="button"
                className="chat-chip"
                disabled={chatLoading}
                onClick={() => {
                  onSend(chip);
                  inputRef.current?.focus();
                }}
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            className="chat-composer"
            onSubmit={(e) => {
              e.preventDefault();
              onSend(chatInput);
              inputRef.current?.focus();
            }}
          >
            <label className="skip" htmlFor="chat-input">
              Message Ask Dara, DBD AI assistant
            </label>
            <input
              ref={inputRef}
              id="chat-input"
              value={chatInput}
              maxLength={400}
              readOnly={chatLoading}
              aria-busy={chatLoading}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder="Ask about pricing, services, or ordering…"
            />
            <button
              type="submit"
              className="chat-send-btn"
              disabled={chatLoading || !chatInput.trim()}
              aria-label="Send message"
            >
              <SendHorizontal size={18} aria-hidden="true" />
            </button>
          </form>

          <div className="chat-footer-actions">
            <ContactLink
              className="btn chat-wa-btn"
              onUnavailable={onOrderClick}
            >
              <MessageCircle size={16} aria-hidden="true" />
              Chat on WhatsApp
            </ContactLink>
            <button
              type="button"
              className="btn chat-order-btn"
              onClick={onOrderClick}
            >
              <ShoppingCart size={16} aria-hidden="true" />
              Place an Order
            </button>
          </div>
        </section>
      )}
    </>
  );
}
