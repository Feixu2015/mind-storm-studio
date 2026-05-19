
CREATE TABLE public.conversation_insights (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  error TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  recommendation JSONB NOT NULL DEFAULT '{}'::jsonb,
  related JSONB NOT NULL DEFAULT '[]'::jsonb,
  hexagon JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.conversation_insights ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public access conversation_insights" ON public.conversation_insights FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER conversation_insights_updated_at
BEFORE UPDATE ON public.conversation_insights
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE public.hexagon_dimension_config (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  dimensions JSONB NOT NULL DEFAULT '["广度","深度","交集","规律","涌现","升华"]'::jsonb,
  is_singleton BOOLEAN NOT NULL DEFAULT true UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.hexagon_dimension_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public access hexagon_dimension_config" ON public.hexagon_dimension_config FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER hexagon_dimension_config_updated_at
BEFORE UPDATE ON public.hexagon_dimension_config
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

INSERT INTO public.hexagon_dimension_config (dimensions) VALUES ('["广度","深度","交集","规律","涌现","升华"]'::jsonb);
