
-- Conversations table: each row is a full conversation tree
CREATE TABLE public.conversations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '新对话',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Conversation nodes: each node in the tree
CREATE TABLE public.conversation_nodes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  parent_node_id UUID REFERENCES public.conversation_nodes(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '新分支',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Messages within nodes
CREATE TABLE public.messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  node_id UUID NOT NULL REFERENCES public.conversation_nodes(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Disable RLS for now (public app, no auth)
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Public access policies (no auth)
CREATE POLICY "Public access conversations" ON public.conversations FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public access nodes" ON public.conversation_nodes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public access messages" ON public.messages FOR ALL USING (true) WITH CHECK (true);

-- Indexes
CREATE INDEX idx_nodes_conversation ON public.conversation_nodes(conversation_id);
CREATE INDEX idx_nodes_parent ON public.conversation_nodes(parent_node_id);
CREATE INDEX idx_messages_node ON public.messages(node_id);
CREATE INDEX idx_messages_sort ON public.messages(node_id, sort_order);
