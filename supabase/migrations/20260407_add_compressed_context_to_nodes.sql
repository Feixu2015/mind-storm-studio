-- 为conversation_nodes表添加压缩上下文字段
ALTER TABLE public.conversation_nodes 
ADD COLUMN IF NOT EXISTS compressed_context TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS context_compressed_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
ADD COLUMN IF NOT EXISTS original_message_count INTEGER DEFAULT 0;

-- 更新RSL策略以允许更新
CREATE POLICY "Allow update on own nodes" ON public.conversation_nodes FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.conversations c
    JOIN public.conversation_nodes cn ON c.id = cn.conversation_id
    WHERE cn.id = conversation_nodes.id
  ));

-- 为新字段创建索引
CREATE INDEX IF NOT EXISTS idx_nodes_compressed_context ON public.conversation_nodes USING gin(to_tsvector('english', COALESCE(compressed_context, '')));