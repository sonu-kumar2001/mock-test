-- Destructive rollback requires a separately reviewed backup/restore plan.
DO $$ BEGIN
    RAISE EXCEPTION 'Automatic rollback of application data is disabled; restore from a reviewed backup';
END; $$;
