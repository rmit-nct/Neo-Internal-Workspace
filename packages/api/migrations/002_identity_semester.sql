CREATE TABLE niw_private.department (id text PRIMARY KEY);
INSERT INTO niw_private.department VALUES ('tech'), ('hr'), ('marcom');

CREATE TYPE niw_private.user_role AS ENUM ('admin', 'manager', 'member');
CREATE TABLE niw_private.app_user (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text UNIQUE NOT NULL CHECK (email ~ '^s[0-9]{7}@rmit[.]edu[.]vn$'),
    role niw_private.user_role NOT NULL,
    department_id text REFERENCES niw_private.department(id),
    active boolean NOT NULL DEFAULT true,
    CHECK (role = 'admin' OR department_id IS NOT NULL)
);

-- starts/ends remain the inclusive local registration dates used by existing clients.
ALTER TABLE niw_private.semester
    ADD COLUMN is_current boolean NOT NULL DEFAULT false,
    ADD COLUMN semester_start date,
    ADD COLUMN cv_result_at timestamptz,
    ADD COLUMN interview_result_at timestamptz;
CREATE UNIQUE INDEX semester_one_current ON niw_private.semester (is_current) WHERE is_current;

-- Preserve the semester selected by the old API. A single custom legacy row is unambiguous too.
UPDATE niw_private.semester SET is_current = true
WHERE id = '2026-C' OR (SELECT count(*) FROM niw_private.semester) = 1;
