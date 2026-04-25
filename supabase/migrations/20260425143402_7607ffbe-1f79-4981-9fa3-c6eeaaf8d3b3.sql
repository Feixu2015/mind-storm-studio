
-- reviews: 审视主表
CREATE TABLE public.reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '新审视',
  target_question TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public access reviews" ON public.reviews FOR ALL USING (true) WITH CHECK (true);
CREATE TRIGGER reviews_updated_at BEFORE UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- review_sources: 来源对话/节点
CREATE TABLE public.review_sources (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  review_id UUID NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL,
  node_id UUID,
  excerpt TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.review_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public access review_sources" ON public.review_sources FOR ALL USING (true) WITH CHECK (true);
CREATE INDEX idx_review_sources_review ON public.review_sources(review_id);

-- review_dimensions: 各剖析维度
CREATE TABLE public.review_dimensions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  review_id UUID NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '新维度',
  description TEXT NOT NULL DEFAULT '',
  preset_key TEXT,
  prompt TEXT NOT NULL DEFAULT '',
  generated_html TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.review_dimensions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public access review_dimensions" ON public.review_dimensions FOR ALL USING (true) WITH CHECK (true);
CREATE INDEX idx_review_dimensions_review ON public.review_dimensions(review_id);
CREATE TRIGGER review_dimensions_updated_at BEFORE UPDATE ON public.review_dimensions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- review_dimension_presets: 维度预设
CREATE TABLE public.review_dimension_presets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  preset_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  prompt_template TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'Layers',
  is_builtin BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.review_dimension_presets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public access review_dimension_presets" ON public.review_dimension_presets FOR ALL USING (true) WITH CHECK (true);
CREATE TRIGGER review_dimension_presets_updated_at BEFORE UPDATE ON public.review_dimension_presets FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 内置预设
INSERT INTO public.review_dimension_presets (preset_key, title, description, icon, is_builtin, sort_order, prompt_template) VALUES
('multi_view', '多视角分析', '从用户/技术/商业/伦理等多个视角剖析同一问题', 'Eye', true, 1,
'你是资深剖析专家。基于以下"思考成果"，从至少 4 个不同视角（如用户体验、技术实现、商业价值、风险与伦理、长期影响）对核心问题做深度剖析。\n\n请输出一个完整的、可独立运行的 HTML 单文件页面：\n- 使用现代深色科技风（HSL 颜色，青色 hsl(185 70% 48%) 强调）\n- 每个视角作为一个卡片/分屏，含小标题、要点列表、关键洞察\n- 顶部展示原始问题，底部给出综合结论\n- 包含轻量交互（hover、tab 切换或视角对比）\n- 仅用 inline CSS/JS，无外部依赖\n\n【思考成果】\n{CONTEXT}\n\n【核心问题】\n{QUESTION}\n\n直接输出完整 HTML，不要任何解释文字。'),
('exploded_view', '爆炸图拆解', '将复杂系统/概念拆成所有组件并展示其关系', 'Boxes', true, 2,
'你是系统结构剖析师。基于以下"思考成果"，把核心对象拆解成所有关键组成部件，绘制一张 HTML 爆炸视图。\n\n输出完整 HTML 单文件：\n- 中央展示完整对象，周围以放射状/网格方式展示拆解出的部件\n- 每个部件有名称、职责、与中心的关联线（用 SVG 或 CSS 绘制）\n- 鼠标悬停部件高亮其连接\n- 深色科技风、青色强调，inline 样式\n\n【思考成果】\n{CONTEXT}\n【核心对象】\n{QUESTION}\n\n直接输出完整 HTML。'),
('flow_timeline', '流程时序', '把过程/演化用时间轴和流程图呈现', 'GitCommit', true, 3,
'你是流程可视化专家。基于以下"思考成果"，把核心过程绘制成 HTML 时序/流程图。\n\n输出完整 HTML 单文件：\n- 横向时间轴或流程节点，含阶段、关键动作、产出、风险点\n- 节点之间用 SVG 连线，关键节点可点击展开详情\n- 深色科技风、青色强调\n- inline 样式与脚本\n\n【思考成果】\n{CONTEXT}\n【核心过程】\n{QUESTION}\n\n直接输出完整 HTML。'),
('principle_diagram', '原理示意', '用图解方式说明背后的原理与机制', 'Atom', true, 4,
'你是原理图解专家。基于以下"思考成果"，用一张交互式 HTML 原理示意图解释其内在机制。\n\n输出完整 HTML 单文件：\n- 用 SVG 绘制核心原理（输入、变换、输出、反馈环路）\n- 每个元素旁边有公式/规则/解释文字\n- 提供"动画演示"按钮，让数据沿路径流动\n- 深色科技风、青色强调，inline 一切\n\n【思考成果】\n{CONTEXT}\n【核心原理】\n{QUESTION}\n\n直接输出完整 HTML。'),
('comparison_matrix', '对比矩阵', '把多个方案/对象用矩阵化对比', 'Grid3x3', true, 5,
'你是对比剖析专家。基于以下"思考成果"，提取多个方案/对象，用 HTML 矩阵清晰对比。\n\n输出完整 HTML 单文件：\n- 一张可排序、可高亮的对比表\n- 行：被对比项；列：评估维度（如成本、复杂度、效果、风险等）\n- 单元格用颜色编码（青色优、灰色平、红色劣）\n- 顶部有"推荐"摘要，底部有详细说明\n- 深色科技风\n\n【思考成果】\n{CONTEXT}\n【对比目标】\n{QUESTION}\n\n直接输出完整 HTML。'),
('swot', 'SWOT剖析', '优势、劣势、机会、威胁四象限剖析', 'LayoutGrid', true, 6,
'你是战略剖析师。基于以下"思考成果"，做一份 HTML 版 SWOT 剖析。\n\n输出完整 HTML 单文件：\n- 2x2 四象限：优势(S)/劣势(W)/机会(O)/威胁(T)\n- 每个象限内含 3-6 条要点，每条带影响等级标签\n- 中央展示核心命题\n- 底部给出"战略建议"区块（SO/WO/ST/WT 组合策略）\n- 深色科技风、青色强调\n\n【思考成果】\n{CONTEXT}\n【剖析对象】\n{QUESTION}\n\n直接输出完整 HTML。');
