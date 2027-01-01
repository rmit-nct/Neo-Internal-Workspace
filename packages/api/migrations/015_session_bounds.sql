-- The local Auth test fixture supplies auth.sessions after migrations run.
CREATE FUNCTION niw_private.session_bounds(subject uuid, session_key uuid)
RETURNS TABLE(created_at timestamptz, not_after timestamptz)
LANGUAGE plpgsql STABLE STRICT SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  RETURN QUERY
    SELECT s.created_at, s.not_after
    FROM auth.sessions AS s
    JOIN niw_private.app_user AS u ON u.auth_user_id = s.user_id
    WHERE s.id = session_key AND s.user_id = subject AND u.active;
END
$function$;
REVOKE ALL ON FUNCTION niw_private.session_bounds(uuid,uuid) FROM PUBLIC;
-- Fail closed if installation-specific default privileges exposed the function.
DO $check$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_proc AS p,
    LATERAL pg_catalog.aclexplode(p.proacl) AS acl
    WHERE p.oid = 'niw_private.session_bounds(uuid,uuid)'::regprocedure AND acl.grantee <> p.proowner)
  THEN RAISE EXCEPTION 'Unexpected default privileges for private session function'; END IF;
END
$check$;
