UPDATE blueprint_tasks SET status='completed', output='已完成', completed_at=now() WHERE status IN ('in_progress','pending');
UPDATE blueprints SET status='completed', updated_at=now();