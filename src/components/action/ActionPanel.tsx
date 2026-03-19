import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Loader2, ChevronRight, CheckCircle2, Circle, Clock,
  PlayCircle, FileText, ArrowRight, Trash2, MessageSquare,
  Target, Lightbulb, MapPin, Shield, BarChart3, X, Sparkles
} from "lucide-react";
import {
  Blueprint, BlueprintTask, loadBlueprints, loadBlueprintTasks,
  loadBlueprint, confirmBlueprint, completeTask, reviewBlueprint,
  deleteBlueprint, createBlueprint, linkBlueprintConversation,
} from "@/lib/blueprintDb";
import type { ConversationSummary } from "@/lib/chatDb";
import { toast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";

interface ActionPanelProps {
  conversations: ConversationSummary[];
  onCreateThinkSession: (blueprintId: string) => void;
}

const STATUS_LABELS: Record<string, string> = {
  draft: "草稿", confirmed: "已确认", in_progress: "执行中",
  completed: "已完成", reviewed: "已评审",
};
const STATUS_COLORS: Record<string, string> = {
  draft: "text-muted-foreground", confirmed: "text-blue-400",
  in_progress: "text-yellow-400", completed: "text-green-400",
  reviewed: "text-primary",
};
const TASK_STATUS_ICONS: Record<string, typeof Circle> = {
  pending: Circle, in_progress: PlayCircle, completed: CheckCircle2, skipped: Clock,
};

export default function ActionPanel({ conversations, onCreateThinkSession }: ActionPanelProps) {
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeBlueprint, setActiveBlueprint] = useState<Blueprint | null>(null);
  const [tasks, setTasks] = useState<BlueprintTask[]>([]);
  const [showCreator, setShowCreator] = useState(false);
  const [creating, setCreating] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const bps = await loadBlueprints();
      setBlueprints(bps);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const selectBlueprint = useCallback(async (bp: Blueprint) => {
    setActiveBlueprint(bp);
    const t = await loadBlueprintTasks(bp.id);
    setTasks(t);
  }, []);

  const handleConfirm = async () => {
    if (!activeBlueprint) return;
    await confirmBlueprint(activeBlueprint.id);
    const updated = await loadBlueprint(activeBlueprint.id);
    if (updated) setActiveBlueprint(updated);
    const t = await loadBlueprintTasks(activeBlueprint.id);
    setTasks(t);
    await refresh();
    toast({ title: "蓝图已确认，开始执行" });
  };

  const handleCompleteTask = async (taskId: string, output: string) => {
    if (!activeBlueprint) return;
    await completeTask(taskId, output, activeBlueprint.id);
    const updated = await loadBlueprint(activeBlueprint.id);
    if (updated) setActiveBlueprint(updated);
    const t = await loadBlueprintTasks(activeBlueprint.id);
    setTasks(t);
    await refresh();
  };

  const handleReview = async () => {
    if (!activeBlueprint) return;
    toast({ title: "正在生成评审..." });
    try {
      await reviewBlueprint(activeBlueprint.id);
      const updated = await loadBlueprint(activeBlueprint.id);
      if (updated) setActiveBlueprint(updated);
      await refresh();
      toast({ title: "评审完成" });
    } catch (e: any) {
      toast({ title: "评审失败", description: e.message, variant: "destructive" });
    }
  };

  const handleDelete = async (id: string) => {
    await deleteBlueprint(id);
    if (activeBlueprint?.id === id) {
      setActiveBlueprint(null);
      setTasks([]);
    }
    refresh();
  };

  const handleThinkAgain = async () => {
    if (!activeBlueprint) return;
    onCreateThinkSession(activeBlueprint.id);
  };

  return (
    <div className="flex h-full">
      {/* Blueprint list */}
      <div className="w-[280px] border-r border-border flex flex-col shrink-0">
        <div className="p-3 border-b border-border flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wide">行动蓝图</span>
          <button
            onClick={() => setShowCreator(true)}
            className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-primary transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : blueprints.length === 0 ? (
            <div className="text-center py-8">
              <Target className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">暂无蓝图</p>
              <p className="text-[10px] text-muted-foreground/60 mt-1">选择对话创建行动蓝图</p>
            </div>
          ) : (
            blueprints.map((bp) => (
              <button
                key={bp.id}
                onClick={() => selectBlueprint(bp)}
                className={`w-full text-left px-3 py-2.5 rounded-lg mb-1 transition-colors group ${
                  activeBlueprint?.id === bp.id ? "bg-secondary" : "hover:bg-secondary/50"
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{bp.title}</p>
                    <p className={`text-[10px] mt-0.5 ${STATUS_COLORS[bp.status]}`}>
                      {STATUS_LABELS[bp.status]}
                    </p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(bp.id); }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-all"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Blueprint detail */}
      <div className="flex-1 min-w-0 overflow-y-auto">
        {activeBlueprint ? (
          <BlueprintDetail
            blueprint={activeBlueprint}
            tasks={tasks}
            onConfirm={handleConfirm}
            onCompleteTask={handleCompleteTask}
            onReview={handleReview}
            onThinkAgain={handleThinkAgain}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <Target className="w-12 h-12 text-muted-foreground/20 mb-3" />
            <p className="text-sm">选择或创建一个行动蓝图</p>
          </div>
        )}
      </div>

      {/* Creator modal */}
      <AnimatePresence>
        {showCreator && (
          <BlueprintCreator
            conversations={conversations}
            creating={creating}
            onClose={() => setShowCreator(false)}
            onCreate={async (intent, sources) => {
              setCreating(true);
              try {
                const id = await createBlueprint(intent, sources);
                await refresh();
                const bp = await loadBlueprint(id);
                if (bp) selectBlueprint(bp);
                setShowCreator(false);
                toast({ title: "蓝图已生成" });
              } catch (e: any) {
                toast({ title: "创建失败", description: e.message, variant: "destructive" });
              } finally {
                setCreating(false);
              }
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function BlueprintDetail({
  blueprint: bp,
  tasks,
  onConfirm,
  onCompleteTask,
  onReview,
  onThinkAgain,
}: {
  blueprint: Blueprint;
  tasks: BlueprintTask[];
  onConfirm: () => void;
  onCompleteTask: (taskId: string, output: string) => void;
  onReview: () => void;
  onThinkAgain: () => void;
}) {
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskOutput, setTaskOutput] = useState("");

  const sections = [
    { icon: Lightbulb, label: "意义", content: bp.significance },
    { icon: MapPin, label: "核心概念", content: bp.concepts },
    { icon: ArrowRight, label: "行动指南", content: bp.action_guide },
    { icon: Shield, label: "外部条件", content: bp.external_conditions },
    { icon: Shield, label: "内部条件", content: bp.internal_conditions },
    { icon: BarChart3, label: "结果评估", content: bp.result_evaluation },
  ];

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-1">{bp.title}</h2>
        <div className="flex items-center gap-3">
          <span className={`text-xs ${STATUS_COLORS[bp.status]}`}>
            {STATUS_LABELS[bp.status]}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {new Date(bp.created_at).toLocaleDateString("zh-CN")}
          </span>
        </div>
        {bp.intent && (
          <p className="text-xs text-muted-foreground mt-2 bg-secondary rounded-lg p-3">
            💡 意图：{bp.intent}
          </p>
        )}
      </div>

      {/* Blueprint sections */}
      <div className="space-y-3 mb-8">
        {sections.map(({ icon: Icon, label, content }) =>
          content ? (
            <div key={label} className="border border-border rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Icon className="w-4 h-4 text-primary" />
                <span className="text-xs font-semibold">{label}</span>
              </div>
              <div className="text-xs text-muted-foreground leading-relaxed chat-prose">
                <ReactMarkdown>{content}</ReactMarkdown>
              </div>
            </div>
          ) : null
        )}
      </div>

      {/* Tasks */}
      <div className="mb-8">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" />
          任务列表
        </h3>
        <div className="space-y-2">
          {tasks.map((task) => {
            const Icon = TASK_STATUS_ICONS[task.status] || Circle;
            const isEditing = editingTaskId === task.id;
            return (
              <div key={task.id} className="border border-border rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${
                    task.status === "completed" ? "text-green-400" :
                    task.status === "in_progress" ? "text-yellow-400" :
                    "text-muted-foreground"
                  }`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium">{task.title}</p>
                    {task.description && (
                      <p className="text-[10px] text-muted-foreground mt-0.5">{task.description}</p>
                    )}
                    {task.output && (
                      <div className="mt-2 text-[10px] bg-secondary rounded p-2 text-foreground">
                        <span className="text-muted-foreground">输出：</span>{task.output}
                      </div>
                    )}
                    {task.status === "in_progress" && !isEditing && (
                      <button
                        onClick={() => { setEditingTaskId(task.id); setTaskOutput(""); }}
                        className="mt-2 text-[10px] text-primary hover:underline"
                      >
                        填写结果并完成
                      </button>
                    )}
                    {isEditing && (
                      <div className="mt-2 space-y-2">
                        <textarea
                          value={taskOutput}
                          onChange={(e) => setTaskOutput(e.target.value)}
                          placeholder="输入任务输出/结果..."
                          className="w-full text-xs bg-secondary border border-border rounded-lg p-2 resize-none h-20 focus:outline-none focus:ring-1 focus:ring-ring"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => { onCompleteTask(task.id, taskOutput); setEditingTaskId(null); }}
                            className="text-[10px] px-3 py-1 rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
                          >
                            完成任务
                          </button>
                          <button
                            onClick={() => setEditingTaskId(null)}
                            className="text-[10px] px-3 py-1 rounded-md bg-secondary text-muted-foreground hover:text-foreground"
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        {bp.status === "draft" && (
          <button onClick={onConfirm} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors">
            <CheckCircle2 className="w-3.5 h-3.5" />
            确认蓝图并开始执行
          </button>
        )}
        {bp.status === "completed" && (
          <button onClick={onReview} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors">
            <Sparkles className="w-3.5 h-3.5" />
            AI 评审结果
          </button>
        )}
        {(bp.status === "reviewed" || bp.status === "completed") && (
          <button onClick={onThinkAgain} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary text-foreground text-xs font-medium hover:bg-secondary/80 transition-colors">
            <MessageSquare className="w-3.5 h-3.5" />
            基于此蓝图发起新思考
          </button>
        )}
      </div>

      {/* Review results */}
      {bp.status === "reviewed" && bp.ai_summary && (
        <div className="mt-6 space-y-4">
          <div className="border border-primary/30 rounded-lg p-4 bg-primary/5">
            <h4 className="text-xs font-semibold text-primary mb-2">📋 总结</h4>
            <div className="text-xs text-muted-foreground chat-prose">
              <ReactMarkdown>{bp.ai_summary}</ReactMarkdown>
            </div>
          </div>
          <div className="border border-border rounded-lg p-4">
            <h4 className="text-xs font-semibold mb-2">🔍 第一层评估：客观评判</h4>
            <div className="text-xs text-muted-foreground chat-prose">
              <ReactMarkdown>{bp.ai_review_local}</ReactMarkdown>
            </div>
          </div>
          <div className="border border-border rounded-lg p-4">
            <h4 className="text-xs font-semibold mb-2">🌐 第二层评估：广维审视</h4>
            <div className="text-xs text-muted-foreground chat-prose">
              <ReactMarkdown>{bp.ai_review_broad}</ReactMarkdown>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BlueprintCreator({
  conversations,
  creating,
  onClose,
  onCreate,
}: {
  conversations: ConversationSummary[];
  creating: boolean;
  onClose: () => void;
  onCreate: (intent: string, sources: { conversationId: string }[]) => void;
}) {
  const [intent, setIntent] = useState("");
  const [selectedConvs, setSelectedConvs] = useState<Set<string>>(new Set());

  const toggleConv = (id: string) => {
    setSelectedConvs(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-card border border-border rounded-xl w-full max-w-lg max-h-[80vh] flex flex-col"
      >
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h3 className="text-sm font-semibold">创建行动蓝图</h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-secondary text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div>
            <label className="text-xs font-medium mb-1.5 block">行动意图</label>
            <textarea
              value={intent}
              onChange={(e) => setIntent(e.target.value)}
              placeholder="描述你想要达成的目标..."
              className="w-full text-xs bg-secondary border border-border rounded-lg p-3 resize-none h-24 focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          <div>
            <label className="text-xs font-medium mb-1.5 block">
              选择关联对话 <span className="text-muted-foreground font-normal">({selectedConvs.size} 已选)</span>
            </label>
            <div className="space-y-1 max-h-[300px] overflow-y-auto">
              {conversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => toggleConv(conv.id)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors ${
                    selectedConvs.has(conv.id) ? "bg-primary/10 border border-primary/30" : "hover:bg-secondary border border-transparent"
                  }`}
                >
                  <div className={`w-3.5 h-3.5 rounded border shrink-0 flex items-center justify-center ${
                    selectedConvs.has(conv.id) ? "bg-primary border-primary" : "border-border"
                  }`}>
                    {selectedConvs.has(conv.id) && <CheckCircle2 className="w-2.5 h-2.5 text-primary-foreground" />}
                  </div>
                  <span className="truncate">{conv.title}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-border flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs bg-secondary text-muted-foreground hover:text-foreground">
            取消
          </button>
          <button
            onClick={() => onCreate(intent, Array.from(selectedConvs).map(id => ({ conversationId: id })))}
            disabled={!intent.trim() || selectedConvs.size === 0 || creating}
            className="px-4 py-2 rounded-lg text-xs bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1.5"
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {creating ? "生成中..." : "生成蓝图"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
