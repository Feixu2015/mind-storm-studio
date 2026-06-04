import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import MarkdownCodeBlock from "./MarkdownCodeBlock";
import { motion } from "framer-motion";
import { User, Bot, GitBranch, Copy, Check, Trash2, AlertTriangle, Edit3, Send, X, ChevronRight } from "lucide-react";
import { Message, ConversationNode } from "@/types/chat";
import { useState, useCallback, useRef, useEffect, KeyboardEvent } from "react";

interface ChatMessageProps {
  message: Message;
  index: number;
  onBranch?: (messageIndex: number) => void;
  messageIndex: number;
  id?: string; // 添加id属性，用于时间轴导航
  onDeleteSingle?: (index: number) => void; // 删除单条消息
  onDeleteFromIndex?: (index: number) => void; // 删除从指定索引开始的所有消息
  totalMessages?: number; // 总消息数，用于计算删除数量
  isEditing?: boolean; // 是否正在编辑此消息
  editingContent?: string; // 编辑中的内容
  onSendEdit?: (content: string) => void; // 发送编辑后的内容
  onCancelEdit?: () => void; // 取消编辑
  onSetEditingContent?: (content: string) => void; // 设置编辑内容
  onSetEditingState?: (index: number | null) => void; // 设置编辑状态
  onUpdateNode?: (nodeId: string, updates: Partial<any>) => void; // 更新节点
  nodeId?: string; // 节点ID
  isLastMessage?: boolean; // 是否是最后一条消息
  childNodes?: ConversationNode[]; // 子分支节点列表
  onSelectNode?: (nodeId: string) => void; // 选择子节点回调
}

export default function ChatMessage({
  message,
  index,
  onBranch,
  messageIndex,
  id,
  onDeleteSingle,
  onDeleteFromIndex,
  totalMessages = 0,
  isEditing = false,
  editingContent = "",
  onSendEdit,
  onCancelEdit,
  onSetEditingContent,
  onSetEditingState,
  onUpdateNode,
  nodeId,
  isLastMessage = false,
  childNodes,
  onSelectNode,
}: ChatMessageProps) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteFromConfirm, setShowDeleteFromConfirm] = useState(false);
  const [showBranchMenu, setShowBranchMenu] = useState(false);
  const deleteButtonRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const branchButtonRef = useRef<HTMLDivElement>(null);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(message.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [message.content]);

  // 格式化时间为易读格式
  const formatTime = (timestamp: Date | string | undefined) => {
    if (!timestamp) return '';
    
    const date = new Date(timestamp);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  };

  // 自动调整文本框高度
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px';
    }
  }, [isEditing, editingContent]);

  // 点击外部关闭确认框
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (deleteButtonRef.current && !deleteButtonRef.current.contains(event.target as Node)) {
        setShowDeleteConfirm(false);
        setShowDeleteFromConfirm(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Click outside to close branch menu
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (branchButtonRef.current && !branchButtonRef.current.contains(event.target as Node)) {
        setShowBranchMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Debug: Log childNodes
  useEffect(() => {
    if (childNodes && childNodes.length > 0) {
      console.log('[ChatMessage] Message index:', index, 'has childNodes:', childNodes.map(c => ({ id: c.id, title: c.title, messages: c.messages.length })));
    } else {
      console.log('[ChatMessage] Message index:', index, 'has NO childNodes');
    }
  }, [childNodes, index]);

  // 处理编辑内容变化
  const handleEditChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onSetEditingContent?.(e.target.value);
  }, [onSetEditingContent]);

  // 处理按键事件
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSendEdit?.(editingContent);
    } else if (e.key === 'Escape') {
      onCancelEdit?.();
    }
  };

  // 计算要删除的消息数量（从当前消息到末尾）
  const messagesToDeleteCount = totalMessages - index;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.2 }}
      className={`group flex gap-3 px-4 py-3 ${isUser ? "bg-card/50" : ""}`}
      id={id} // 添加id到最外层div，以便时间轴导航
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
      <div className="flex-1 min-w-0 relative" ref={deleteButtonRef}>
        {isEditing ? (
          // 编辑模式
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {isUser ? "编辑用户消息" : "编辑AI消息"}
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => onSendEdit?.(editingContent)}
                  className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-primary flex items-center gap-1"
                  title="发送消息"
                >
                  <Send className="w-3 h-3" />
                  <span className="text-xs">发送</span>
                </button>
                <button
                  onClick={onCancelEdit}
                  className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-destructive"
                  title="取消编辑"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
            <textarea
              ref={textareaRef}
              value={editingContent}
              onChange={handleEditChange}
              onKeyDown={handleKeyDown}
              className="w-full bg-secondary border border-input rounded px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
              rows={3}
              placeholder="编辑消息内容..."
            />
          </div>
        ) : (
          // 显示模式
          <>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-medium text-muted-foreground">
                {isUser ? "你" : "AI"}
              </span>
              
              {/* 时间显示 */}
              {message.timestamp && (
                <span className="text-xs text-muted-foreground/70 ml-auto">
                  {formatTime(message.timestamp)}
                </span>
              )}

              {/* 第一组操作按钮：分支、编辑、复制 - 左侧 */}
              <div className="flex items-center gap-1" ref={branchButtonRef}>
                {/* Branch button - always show if onBranch is provided */}
                {onBranch && (
                  <button
                    onClick={() => onBranch(messageIndex)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-secondary text-muted-foreground hover:text-primary"
                    title="从此处创建分支"
                  >
                    <GitBranch className="w-3 h-3" />
                  </button>
                )}
                
                {/* Branch navigation - only show if there are child branches */}
                {childNodes && childNodes.length > 0 && (
                  <div className="relative">
                    <button
                      onClick={() => setShowBranchMenu(!showBranchMenu)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-secondary text-primary flex items-center gap-0.5"
                      title="跳转到子分支"
                    >
                      <GitBranch className="w-3 h-3" />
                      <span className="text-[10px] font-medium">{childNodes.length}</span>
                      <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                    
                    {/* Branch dropdown menu */}
                    {showBranchMenu && (
                      <div className="absolute left-0 top-full mt-1 w-64 bg-popover border border-border rounded-md shadow-lg p-2 z-20">
                        <div className="text-xs font-medium text-foreground mb-2 px-2">
                          子分支 ({childNodes.length})
                        </div>
                        {childNodes.map((childNode) => {
                          // Get first user message as summary
                          const firstUserMsg = childNode.messages.find(m => m.role === 'user');
                          const summary = firstUserMsg 
                            ? firstUserMsg.content.length > 40 
                              ? firstUserMsg.content.substring(0, 40) + '...' 
                              : firstUserMsg.content
                            : '新分支';
                          
                          return (
                            <button
                              key={childNode.id}
                              onClick={() => {
                                onSelectNode?.(childNode.id);
                                setShowBranchMenu(false);
                              }}
                              className="w-full text-left py-2 px-2 hover:bg-secondary rounded text-xs transition-colors border-b border-border/30 last:border-b-0"
                            >
                              <div className="font-medium text-foreground truncate">{childNode.title}</div>
                              <div className="text-muted-foreground mt-0.5 truncate">{summary}</div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Edit button - only for user messages and only if it's the last message */}
                {isUser && isLastMessage && onUpdateNode && nodeId && (
                  <button
                    onClick={() => {
                      // 设置为编辑当前消息的状态
                      onSetEditingContent?.(message.content);
                      // 触发编辑状态
                      onSetEditingState?.(index);
                    }}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-secondary text-muted-foreground hover:text-primary"
                    title="编辑消息"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                )}

                {/* Copy markdown button */}
                {message.content && (
                  <button
                    onClick={handleCopy}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-secondary text-muted-foreground hover:text-primary"
                    title="复制内容"
                  >
                    {copied ? <Check className="w-3 h-3 text-primary" /> : <Copy className="w-3 h-3" />}
                  </button>
                )}
              </div>

              {/* 分隔空间 */}
              <div className="flex-1"></div>

              {/* 第二组操作按钮：删除 - 右侧 */}
              <div className="relative flex items-center gap-1">
                {/* Delete buttons - for all messages if delete functions are provided */}
                {onDeleteSingle && onDeleteFromIndex && (
                  <>
                    <button
                      onClick={() => setShowDeleteConfirm(!showDeleteConfirm)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
                      title="删除此消息"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    
                    {/* Single message delete confirmation */}
                    {showDeleteConfirm && (
                      <div className="absolute z-10 right-full mr-1 top-1/2 transform -translate-y-1/2 bg-popover text-popover-foreground border border-border rounded-md shadow-lg p-2 text-xs w-max flex items-center gap-2">
                        <span>确定删除?</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSingle?.(index);
                            setShowDeleteConfirm(false);
                          }}
                          className="text-destructive hover:text-destructive/90"
                        >
                          是
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowDeleteConfirm(false);
                          }}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          否
                        </button>
                      </div>
                    )}

                    {/* Delete from this message onwards */}
                    <button
                      onClick={() => setShowDeleteFromConfirm(!showDeleteFromConfirm)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
                      title={`删除此消息及之后 ${messagesToDeleteCount} 条消息`}
                    >
                      <AlertTriangle className="w-3 h-3" />
                    </button>
                    
                    {/* Delete from index confirmation */}
                    {showDeleteFromConfirm && (
                      <div className="absolute z-10 right-full mr-1 top-1/2 transform -translate-y-1/2 bg-popover text-popover-foreground border border-border rounded-md shadow-lg p-2 text-xs w-max flex items-center gap-2">
                        <span>删除当前及之后{messagesToDeleteCount}条?</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteFromIndex?.(index);
                            setShowDeleteFromConfirm(false);
                          }}
                          className="text-destructive hover:text-destructive/90"
                        >
                          是
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowDeleteFromConfirm(false);
                          }}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          否
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="chat-prose text-sm leading-relaxed">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{ code: MarkdownCodeBlock as any }}
              >
                {message.content || "▊"}
              </ReactMarkdown>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}