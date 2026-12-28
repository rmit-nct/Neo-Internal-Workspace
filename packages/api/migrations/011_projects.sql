-- Tech projects. Each project belongs to one semester, and so does its team.
CREATE TABLE niw_private.project (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    semester_id text NOT NULL REFERENCES niw_private.semester(id),
    name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
    description text NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
    status text NOT NULL DEFAULT 'planning' CHECK (status IN ('planning', 'active', 'paused', 'done')),
    github_repo text CHECK (github_repo ~ '^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$'),
    -- [{"kind": "meeting" | "resource", "label": text, "url": text}], checked by projects.mjs.
    links jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(links) = 'array'),
    lead_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, semester_id)
);
CREATE INDEX project_semester_idx ON niw_private.project (semester_id);

-- Only people on that semester's roster can join. Leaving the roster also leaves the project.
CREATE TABLE niw_private.project_member (
    project_id uuid NOT NULL,
    semester_id text NOT NULL,
    user_id uuid NOT NULL,
    PRIMARY KEY (project_id, user_id),
    FOREIGN KEY (project_id, semester_id) REFERENCES niw_private.project(id, semester_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id, semester_id) REFERENCES niw_private.roster_member(user_id, semester_id) ON DELETE CASCADE
);
CREATE INDEX project_member_user_idx ON niw_private.project_member (user_id, semester_id);

-- lead_id is one NOT NULL column, so a project always has exactly one lead, and the lead is one of its members.
-- Deferred: the project and its team are written by the same statement and checked when it commits.
ALTER TABLE niw_private.project ADD CONSTRAINT project_lead_is_member
    FOREIGN KEY (id, lead_id) REFERENCES niw_private.project_member(project_id, user_id) DEFERRABLE INITIALLY DEFERRED;
