
-- Blueprints: action plans generated from conversations
CREATE TABLE public.blueprints (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '新蓝图',
  intent TEXT NOT NULL DEFAULT '',
  significance TEXT NOT NULL DEFAULT '',
  concepts TEXT NOT NULL DEFAULT '',
  action_guide TEXT NOT NULL DEFAULT '',
  external_conditions TEXT NOT NULL DEFAULT '',
  internal_conditions TEXT NOT NULL DEFAULT '',
  result_evaluation TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'confirmed', 'in_progress', 'completed', 'reviewed')),
  ai_summary TEXT NOT NULL DEFAULT '',
  ai_review_local TEXT NOT NULL DEFAULT '',
  ai_review_broad TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Blueprint source conversations (many-to-many)
CREATE TABLE public.blueprint_sources (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  blueprint_id UUID NOT NULL REFERENCES public.blueprints(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  node_id UUID REFERENCES public.conversation_nodes(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(blueprint_id, conversation_id, node_id)
);

-- Tasks within a blueprint
CREATE TABLE public.blueprint_tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  blueprint_id UUID NOT NULL REFERENCES public.blueprints(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'skipped')),
  output TEXT NOT NULL DEFAULT '',
  auto_advance BOOLEAN NOT NULL DEFAULT true,
  depends_on UUID REFERENCES public.blueprint_tasks(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE
);

-- Link blueprints back to conversations (for think->action->think loop)
CREATE TABLE public.blueprint_conversations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  blueprint_id UUID NOT NULL REFERENCES public.blueprints(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- RLS policies
ALTER TABLE public.blueprints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blueprint_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blueprint_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blueprint_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public access blueprints" ON public.blueprints FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Public access blueprint_sources" ON public.blueprint_sources FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Public access blueprint_tasks" ON public.blueprint_tasks FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Public access blueprint_conversations" ON public.blueprint_conversations FOR ALL TO public USING (true) WITH CHECK (true);
