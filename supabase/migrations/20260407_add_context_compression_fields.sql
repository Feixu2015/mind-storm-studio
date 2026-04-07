-- 添加上下文压缩相关字段到conversation_nodes表
ALTER TABLE public.conversation_nodes ADD COLUMN IF NOT EXISTS compressed_context TEXT;
ALTER TABLE public.conversation_nodes ADD COLUMN IF NOT EXISTS context_compressed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.conversation_nodes ADD COLUMN IF NOT EXISTS original_message_count INTEGER;
-- 添加updated_at字段
ALTER TABLE public.conversation_nodes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- 更新updated_at触发器
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 确保所有conversation_nodes表都有更新触发器
DROP TRIGGER IF EXISTS handle_conversation_nodes_updated_at ON public.conversation_nodes;
CREATE TRIGGER handle_conversation_nodes_updated_at 
  BEFORE UPDATE ON public.conversation_nodes 
  FOR EACH ROW 
  EXECUTE FUNCTION public.handle_updated_at();