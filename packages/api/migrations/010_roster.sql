-- One row per member per semester. The same key is used by member_fee.
CREATE TABLE niw_private.roster_member (
    user_id uuid NOT NULL REFERENCES niw_private.app_user(id),
    semester_id text NOT NULL REFERENCES niw_private.semester(id),
    department_id text NOT NULL REFERENCES niw_private.department(id),
    full_name text NOT NULL CHECK (length(btrim(full_name)) BETWEEN 1 AND 160),
    added_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, semester_id)
);
CREATE INDEX roster_member_semester_idx ON niw_private.roster_member (semester_id, department_id);
