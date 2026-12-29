ALTER TABLE niw_private.app_user ADD COLUMN auth_user_id uuid UNIQUE;
-- NULL means provisioning is incomplete. Never infer a binding from a submitted email.
