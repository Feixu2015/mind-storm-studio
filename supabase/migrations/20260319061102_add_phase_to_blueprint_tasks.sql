-- Add phase column to blueprint_tasks table
ALTER TABLE public.blueprint_tasks ADD COLUMN phase TEXT NOT NULL DEFAULT '默认阶段';