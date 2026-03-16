
-- Knowledge topics table
CREATE TABLE public.knowledge_topics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  label TEXT NOT NULL UNIQUE,
  weight INTEGER NOT NULL DEFAULT 1,
  color TEXT NOT NULL DEFAULT '#00b8d4',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Junction table: conversations <-> topics
CREATE TABLE public.conversation_topics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES public.knowledge_topics(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(conversation_id, topic_id)
);

-- RLS
ALTER TABLE public.knowledge_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_topics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public access knowledge_topics" ON public.knowledge_topics FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Public access conversation_topics" ON public.conversation_topics FOR ALL TO public USING (true) WITH CHECK (true);
