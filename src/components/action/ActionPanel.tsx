import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Plus, Loader2, CheckCircle2, Circle, Clock,
  PlayCircle, FileText, ArrowRight, Trash2, MessageSquare,
  Target, Lightbulb, MapPin, Shield, BarChart3, X, Sparkles,
  ChevronDown, ChevronUp, RotateCcw, Lock, LinkIcon
} from "lucide-react";
import {
  Blueprint, BlueprintTask, BlueprintSource, loadBlueprints, loadBlueprintTasks,
  loadBlueprint, confirmBlueprint, completeTask, reviewBlueprint,
  deleteBlueprint, createBlueprint, linkBlueprintConversation,
  canCompleteTask, reopenBlueprint, regenerateBlueprint, loadBlueprintSources,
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

// Guided steps for the blueprint detail
const GUIDE_STEPS = [
  { key: "overview", label: "蓝图概览", icon: Target },
  { key: "plan", label: "行动规划", icon: MapPin },
  { key: "tasks", label: "任务执行", icon: FileText },
  { key: "review", label: "AI 评审", icon: Sparkles },
] as const;

type GuideStep = typeof GUIDE_STEPS[number]["key"];

export function ActionPanel({ 
  conversations, 
  onCreateThinkSession,
  onSelectConversation 
}: { 
  conversations: ConversationSummary[]; 
  onCreateThinkSession: (blueprintId: string) => void;
  onSelectConversation: (conversationId: string) => void;
}) {
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [activeBlueprint, setActiveBlueprint] = useState<Blueprint | null>(null);
  const [tasks, setTasks] = useState<BlueprintTask[]>([]);
  const [sources, setSources] = useState<BlueprintSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreator, setShowCreator] = useState(false);
  const [creating, setCreating] = useState(false);
  // 添加所有对话的引用，用于获取对话标题
  const allConversations = useRef<ConversationSummary[]>(conversations);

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
    // 加载来源对话
    const s = await loadBlueprintSources(bp.id);
    setSources(s);
  }, []);

  const refreshActive = useCallback(async () => {
    if (!activeBlueprint) return;
    const updated = await loadBlueprint(activeBlueprint.id);
    if (updated) setActiveBlueprint(updated);
    const t = await loadBlueprintTasks(activeBlueprint.id);
    setTasks(t);
    // 刷新来源对话
    const s = await loadBlueprintSources(activeBlueprint.id);
    setSources(s);
    await refresh();
  }, [activeBlueprint, refresh]);

  const handleConfirm = async () => {
    if (!activeBlueprint) return;
    await confirmBlueprint(activeBlueprint.id);
    await refreshActive();
    toast({ title: "蓝图已确认，开始执行" });
  };

  const handleCompleteTask = async (taskId: string, output: string) => {
    if (!activeBlueprint) return;
    await completeTask(taskId, output, activeBlueprint.id);
    await refreshActive();
  };

  const handleReview = async () => {
    if (!activeBlueprint) return;
    toast({ title: "正在生成评审..." });
    try {
      await reviewBlueprint(activeBlueprint.id);
      await refreshActive();
      toast({ title: "评审完成" });
    } catch (e: any) {
      toast({ title: "评审失败", description: e.message, variant: "destructive" });
    }
  };

  const handleReopen = async () => {
    if (!activeBlueprint) return;
    await reopenBlueprint(activeBlueprint.id);
    await refreshActive();
    toast({ title: "已重新开启行动，任务已重置" });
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

  const handleRegenerate = async () => {
    if (!activeBlueprint) return;
    try {
      toast({ title: "正在重新生成行动蓝图..." });
      const newBlueprintId = await regenerateBlueprint(activeBlueprint.id);
      await refresh();
      const newBlueprint = await loadBlueprint(newBlueprintId);
      if (newBlueprint) {
        setActiveBlueprint(newBlueprint);
        const t = await loadBlueprintTasks(newBlueprintId);
        setTasks(t);
        toast({ title: "行动蓝图已重新生成" });
      }
    } catch (e: any) {
      toast({ title: "重新生成失败", description: e.message, variant: "destructive" });
    }
  };

  return (
    <div className="flex h-full">
      {/* Blueprint list sidebar */}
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

      {/* Blueprint detail - guided layout */}
      <div className="flex-1 min-w-0 overflow-y-auto">
        {activeBlueprint ? (
          <BlueprintDetail
            blueprint={activeBlueprint}
            sources={sources}
            allConversations={allConversations.current}
            tasks={tasks}
            onConfirm={handleConfirm}
            onRegenerate={handleRegenerate}
            onCompleteTask={handleCompleteTask}
            onReview={handleReview}
            onReopen={handleReopen}
            onThinkAgain={handleThinkAgain}
            onSelectConversation={onSelectConversation}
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

/* ─── Guided Blueprint Detail ─── */

function BlueprintDetail({
  blueprint: bp,
  sources,
  allConversations,
  tasks,
  onConfirm,
  onRegenerate,
  onCompleteTask,
  onReview,
  onReopen,
  onThinkAgain,
  onSelectConversation, // 添加选择对话函数
}: {
  blueprint: Blueprint;
  sources: BlueprintSource[];
  allConversations: ConversationSummary[];
  tasks: BlueprintTask[];
  onConfirm: () => void;
  onRegenerate: () => void;
  onCompleteTask: (taskId: string, output: string) => void;
  onReview: () => void;
  onReopen: () => void;
  onThinkAgain: () => void;
  onSelectConversation: (conversationId: string) => void; // 添加类型定义
}) {

  // Determine which step is active based on status
  const getActiveStep = (): GuideStep => {
    if (bp.status === "draft") return "overview";
    if (bp.status === "confirmed" || bp.status === "in_progress") return "tasks";
    if (bp.status === "completed") return "review";
    if (bp.status === "reviewed") return "review";
    return "overview";
  };

  const [currentStep, setCurrentStep] = useState<GuideStep>(getActiveStep());

  useEffect(() => {
    setCurrentStep(getActiveStep());
  }, [bp.status]);

  const stepIndex = GUIDE_STEPS.findIndex(s => s.key === currentStep);

  const stepStatus = (key: GuideStep): "done" | "active" | "locked" => {
    const idx = GUIDE_STEPS.findIndex(s => s.key === key);
    if (key === "overview") return "done";
    if (key === "plan") {
      return bp.status === "draft" ? "active" : "done";
    }
    if (key === "tasks") {
      if (bp.status === "draft") return "locked";
      if (bp.status === "in_progress" || bp.status === "confirmed") return "active";
      return "done";
    }
    if (key === "review") {
      if (["draft", "confirmed", "in_progress"].includes(bp.status)) return "locked";
      return bp.status === "reviewed" ? "done" : "active";
    }
    return "locked";
  };

  return (
    <div className="max-w-3xl mx-auto p-6">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-1">{bp.title}</h2>
        <div className="flex items-center gap-3">
          <span className={`text-xs ${STATUS_COLORS[bp.status]}`}>{STATUS_LABELS[bp.status]}</span>
          <span className="text-[10px] text-muted-foreground">
            {new Date(bp.created_at).toLocaleDateString("zh-CN")}
          </span>
          {sources && sources.length > 0 && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <LinkIcon className="w-4 h-4 text-muted-foreground cursor-pointer hover:text-foreground" />
                </TooltipTrigger>
                <TooltipContent side="right" className="max-w-[300px]">
                  <div className="space-y-1">
                    <p className="text-xs font-medium">来源对话：</p>
                    {sources.map((source) => {
                      const conversation = allConversations.find(conv => conv.id === source.conversation_id);
                      return (
                        <button
                          key={source.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectConversation(source.conversation_id);
                          }}
                          className="text-xs text-primary hover:underline block text-left w-full"
                        >
                          {conversation ? conversation.title : `对话 ${source.conversation_id.substring(0, 8)}...`}
                        </button>
                      );

                    })}
                  </div>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        {bp.intent && (
          <p className="text-xs text-muted-foreground mt-2 bg-secondary rounded-lg p-3">💡 意图：{bp.intent}</p>
        )}
      </div>

      {/* Stepper navigation */}
      <div className="flex items-center gap-0 mb-8 border border-border rounded-xl overflow-hidden">
        {GUIDE_STEPS.map((step, i) => {
          const status = stepStatus(step.key);
          const Icon = step.icon;
          const isActive = currentStep === step.key;
          return (
            <button
              key={step.key}
              onClick={() => status !== "locked" && setCurrentStep(step.key)}
              disabled={status === "locked"}
              className={`flex-1 flex items-center justify-center gap-1.5 py-3 px-2 text-xs font-medium transition-colors relative ${
                isActive
                  ? "bg-primary/10 text-primary"
                  : status === "done"
                  ? "bg-secondary/50 text-foreground hover:bg-secondary"
                  : status === "active"
                  ? "bg-secondary/30 text-foreground hover:bg-secondary/50 cursor-pointer"
                  : "text-muted-foreground/40 cursor-not-allowed"
              } ${i > 0 ? "border-l border-border" : ""}`}
            >
              {status === "done" && !isActive ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
              ) : status === "locked" ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Icon className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{step.label}</span>
            </button>
          );
        })}
      </div>

      {/* Step content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
          {currentStep === "overview" && <StepOverview bp={bp} />}
          {currentStep === "plan" && (
            <StepPlan bp={bp} onConfirm={onConfirm} onRegenerate={onRegenerate} />
          )}
          {currentStep === "tasks" && (
            <StepTasks tasks={tasks} bp={bp} onCompleteTask={onCompleteTask} />
          )}
          {currentStep === "review" && (
            <StepReview
              bp={bp}
              tasks={tasks}
              onReview={onReview}
              onReopen={onReopen}
              onThinkAgain={onThinkAgain}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ─── Step: Overview ─── */
function StepOverview({ bp }: { bp: Blueprint }) {
  const sections = [
    { icon: Lightbulb, label: "意义", content: bp.significance },
    { icon: MapPin, label: "核心概念", content: bp.concepts },
  ].filter(s => s.content);

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <Target className="w-4 h-4 text-primary" /> 蓝图概览
      </h3>
      {sections.length === 0 ? (
        <p className="text-xs text-muted-foreground">暂无概览内容</p>
      ) : (
        sections.map(({ icon: Icon, label, content }) => (
          <div key={label} className="border border-border rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Icon className="w-4 h-4 text-primary" />
              <span className="text-xs font-semibold">{label}</span>
            </div>
            <div className="text-xs text-muted-foreground leading-relaxed chat-prose">
              <ReactMarkdown>{content}</ReactMarkdown>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

/* ─── Step: Plan ─── */
function StepPlan({ bp, onConfirm, onRegenerate }: { bp: Blueprint; onConfirm: () => void; onRegenerate: () => void }) {
  const sections = [
    { icon: ArrowRight, label: "行动指南", content: bp.action_guide },
    { icon: Shield, label: "外部条件", content: bp.external_conditions },
    { icon: Shield, label: "内部条件", content: bp.internal_conditions },
    { icon: BarChart3, label: "结果评估标准", content: bp.result_evaluation },
  ].filter(s => s.content);

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <MapPin className="w-4 h-4 text-primary" /> 行动规划
      </h3>
      {sections.map(({ icon: Icon, label, content }) => (
        <div key={label} className="border border-border rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Icon className="w-4 h-4 text-primary" />
            <span className="text-xs font-semibold">{label}</span>
          </div>
          <div className="text-xs text-muted-foreground leading-relaxed chat-prose">
            <ReactMarkdown>{content}</ReactMarkdown>
          </div>
        </div>
      ))}
      {bp.status === "draft" && (
        <div className="pt-4 border-t border-border flex gap-2">
          <button
            onClick={onRegenerate}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-secondary text-foreground text-xs font-medium hover:bg-secondary/80 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            重新生成行动蓝图及规划
          </button>
          <button
            onClick={onConfirm}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            确认蓝图并开始执行
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── Step: Tasks ─── */
function StepTasks({
  tasks,
  bp,
  onCompleteTask,
}: {
  tasks: BlueprintTask[];
  bp: Blueprint;
  onCompleteTask: (taskId: string, output: string) => void;
}) {
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskOutput, setTaskOutput] = useState("");

  // Group tasks by phase, with fallback for missing phase field
  const tasksWithPhase = tasks.map(task => ({
    ...task,
    phase: task.phase || "默认阶段"  // 如果数据库中没有phase字段，使用默认值
  }));

  const tasksByPhase = tasksWithPhase.reduce((acc, task) => {
    if (!acc[task.phase]) {
      acc[task.phase] = [];
    }
    acc[task.phase].push(task);
    return acc;
  }, {} as Record<string, BlueprintTask[]>);

  const phases = Object.keys(tasksByPhase);
  const completedCount = tasksWithPhase.filter(t => t.status === "completed").length;
  const progress = tasksWithPhase.length > 0 ? Math.round((completedCount / tasksWithPhase.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" /> 任务执行
        </h3>
        <span className="text-[10px] text-muted-foreground">{completedCount}/{tasksWithPhase.length} 已完成</span>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-secondary rounded-full h-1.5">
        <div
          className="bg-primary h-1.5 rounded-full transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Handle case when there are no tasks */}
      {tasksWithPhase.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p className="text-xs">暂无任务</p>
          <p className="text-[10px] mt-1">这可能是因为蓝图创建时AI未生成任务</p>
        </div>
      ) : (
        /* Grouped by phase */
        phases.map(phase => (
          <div key={phase} className="space-y-2">
            <h4 className="text-xs font-semibold text-muted-foreground pl-2 border-l-2 border-primary/50">
              {phase}
            </h4>
            {tasksByPhase[phase].map((task, idx) => {
              const canComplete = canCompleteTask(task, tasksWithPhase);
              const isEditing = editingTaskId === task.id;
              const isLocked = !canComplete && task.status !== "completed";

              const statusIcon = task.status === "completed" ? CheckCircle2
                : task.status === "in_progress" ? PlayCircle
                : task.status === "skipped" ? Clock
                : isLocked ? Lock : Circle;
              const StatusIcon = statusIcon;

              return (
                <div
                  key={task.id}
                  className={`border rounded-lg p-3 transition-colors ${
                    task.status === "completed"
                      ? "border-green-500/20 bg-green-500/5"
                      : task.status === "in_progress"
                      ? "border-primary/30 bg-primary/5"
                      : isLocked
                      ? "border-border opacity-50"
                      : "border-border"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10px] text-muted-foreground font-mono w-4 text-center">
                        {tasksWithPhase.findIndex(t => t.id === task.id) + 1}
                      </span>
                      <StatusIcon className={`w-4 h-4 shrink-0 ${
                        task.status === "completed" ? "text-green-400" :
                        task.status === "in_progress" ? "text-yellow-400" :
                        "text-muted-foreground"
                      }`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium">{task.title}</p>
                      {task.description && (
                        <p className="text-[10px] text-muted-foreground mt-0.5">{task.description}</p>
                      )}
                      {task.depends_on && (
                        <p className="text-[10px] text-muted-foreground/60 mt-0.5 italic">
                          依赖: 任务 {tasksWithPhase.findIndex(t => t.id === task.depends_on) + 1}
                        </p>
                      )}

                      {/* Show output if completed */}
                      {task.output && task.status === "completed" && (
                        <div className="mt-2 text-[10px] bg-secondary rounded p-2 text-foreground">
                          <span className="text-muted-foreground font-medium">输出：</span>{task.output}
                        </div>
                      )}

                      {/* Complete button - only when dependencies met and task is in_progress */}
                      {task.status === "in_progress" && canComplete && !isEditing && (
                        <button
                          onClick={() => { setEditingTaskId(task.id); setTaskOutput(task.output || ""); }}
                          className="mt-2 text-[10px] text-primary hover:underline"
                        >
                          填写输出结果
                        </button>
                      )}

                      {/* Edit form - simplified to only focus on output/result */}
                      {isEditing && (
                        <div className="mt-2 space-y-2">
                          <textarea
                            value={taskOutput}
                            onChange={(e) => setTaskOutput(e.target.value)}
                            placeholder="输入任务的输出/结果..."
                            className="w-full text-xs bg-secondary border border-border rounded-lg p-2 resize-none h-20 focus:outline-none focus:ring-1 focus:ring-ring"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                if (!taskOutput.trim()) {
                                  toast({ title: "请填写任务输出", variant: "destructive" });
                                  return;
                                }
                                onCompleteTask(task.id, taskOutput);
                                setEditingTaskId(null);
                              }}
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
        ))
      )}

      {bp.status === "completed" && (
        <div className="pt-3 text-center">
          <p className="text-xs text-green-400 font-medium">✅ 所有任务已完成，可前往评审阶段</p>
        </div>
      )}
    </div>
  );
}

/* ─── Step: Review ─── */
function StepReview({
  bp,
  tasks,
  onReview,
  onReopen,
  onThinkAgain,
}: {
  bp: Blueprint;
  tasks: BlueprintTask[];
  onReview: () => void;
  onReopen: () => void;
  onThinkAgain: () => void;
}) {
  const allDone = tasks.every(t => t.status === "completed" || t.status === "skipped");

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-primary" /> AI 评审
      </h3>

      {/* Review results if available */}
      {bp.ai_summary && (
        <div className="space-y-3">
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

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2 pt-4 border-t border-border">
        {/* Generate / Re-generate review */}
        {allDone && (
          <button
            onClick={onReview}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {bp.ai_summary ? "重新 AI 评审" : "生成 AI 评审"}
          </button>
        )}

        {/* Reopen: go back to action phase */}
        {(bp.status === "completed" || bp.status === "reviewed") && (
          <button
            onClick={onReopen}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary text-foreground text-xs font-medium hover:bg-secondary/80 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重新行动（重置任务）
          </button>
        )}

        {/* Think again */}
        {(bp.status === "reviewed" || bp.status === "completed") && (
          <button
            onClick={onThinkAgain}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary text-foreground text-xs font-medium hover:bg-secondary/80 transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            基于此蓝图发起新思考
          </button>
        )}
      </div>

      {!allDone && (
        <p className="text-xs text-muted-foreground/60 italic">需要先完成所有任务才能进行评审</p>
      )}
    </div>
  );
}

export default ActionPanel;

/* ─── Blueprint Creator Modal ─── */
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
