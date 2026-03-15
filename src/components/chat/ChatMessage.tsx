import ReactMarkdown from "react-markdown";
import { motion } from "framer-motion";
import { User, Bot, GitBranch, Copy, Check } from "lucide-react";
import { Message } from "@/types/chat";
import { useState, useCallback } from "react";

interface ChatMessageProps {
  message: Message;
  index: number;
  onBranch?: (messageIndex: number) => void;
  messageIndex: number;
}

export default function ChatMessage({
  message,
  index,
  onBranch,
  messageIndex,
}: ChatMessageProps) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(message.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [message.content]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.2 }}
      className={`group flex gap-3 px-4 py-3 ${isUser ? "bg-card/50" : ""}`}
    >
      {/* Avatar */}
      <div
        className={`
          w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5
          ${isUser ? "bg-secondary" : "bg-primary/15 text-primary"}
        `}
      >
        {isUser ? (
          <User className="w-3.5 h-3.5 text-secondary-foreground" />
        ) : (
          <Bot className="w-3.5 h-3.5" />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-medium text-muted-foreground">
            {isUser ? "你" : "AI"}
          </span>

          {/* Branch button */}
          {onBranch && (
            <button
              onClick={() => onBranch(messageIndex)}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-secondary text-muted-foreground hover:text-primary"
              title="从此处创建分支"
            >
              <GitBranch className="w-3 h-3" />
            </button>
          )}

          {/* Copy markdown button for AI messages */}
          {!isUser && message.content && (
            <button
              onClick={handleCopy}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-secondary text-muted-foreground hover:text-primary"
              title="复制为 Markdown"
            >
              {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
            </button>
          )}
        </div>

        <div className="chat-prose text-sm leading-relaxed">
          <ReactMarkdown>{message.content || "▊"}</ReactMarkdown>
        </div>
      </div>
    </motion.div>
  );
}
