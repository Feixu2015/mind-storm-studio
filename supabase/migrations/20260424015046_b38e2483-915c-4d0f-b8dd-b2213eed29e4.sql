CREATE TABLE IF NOT EXISTS public.system_prompt_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT '新提示词模板',
  description text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  is_global boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.system_prompt_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public access system prompt templates"
ON public.system_prompt_templates
FOR ALL
USING (true)
WITH CHECK (true);

CREATE UNIQUE INDEX IF NOT EXISTS idx_system_prompt_templates_single_global
ON public.system_prompt_templates (is_global)
WHERE is_global = true AND is_active = true;

CREATE INDEX IF NOT EXISTS idx_system_prompt_templates_active_updated
ON public.system_prompt_templates (is_active, updated_at DESC);

CREATE TRIGGER update_system_prompt_templates_updated_at
BEFORE UPDATE ON public.system_prompt_templates
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.conversations
ADD COLUMN IF NOT EXISTS system_prompt_template_id uuid REFERENCES public.system_prompt_templates(id) ON DELETE SET NULL;

INSERT INTO public.system_prompt_templates (title, description, content, is_global, is_active)
SELECT
  '默认助手',
  '清晰、聚焦、支持 Markdown 的通用对话助手。',
  'You are a helpful, knowledgeable AI assistant. You answer questions clearly and concisely. Use markdown formatting when appropriate. Keep your responses focused and relevant to the topic being discussed.',
  true,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM public.system_prompt_templates WHERE is_global = true AND is_active = true
);