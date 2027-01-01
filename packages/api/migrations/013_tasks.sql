-- Task board. A task belongs to a project and is given to one member of its team.
CREATE TABLE niw_private.project_task (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES niw_private.project(id) ON DELETE CASCADE,
    title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
    description text NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
    due_at timestamptz NOT NULL,
    status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'waiting', 'done')),
    -- Empty after that person left the team: the task stays, and the lead gives it to someone else.
    assignee_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (project_id, assignee_id)
        REFERENCES niw_private.project_member(project_id, user_id) ON DELETE SET NULL (assignee_id)
);
CREATE INDEX project_task_project_idx ON niw_private.project_task (project_id, due_at);
CREATE INDEX project_task_due_idx ON niw_private.project_task (due_at) WHERE status IN ('todo', 'in_progress');

-- What the lead attaches to explain the task, and what the assignee hands in as evidence. Either a link or a file.
CREATE TABLE niw_private.project_task_item (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id uuid NOT NULL REFERENCES niw_private.project_task(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('attachment', 'evidence')),
    name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 160),
    url text CHECK (length(url) <= 500),
    content bytea CHECK (octet_length(content) BETWEEN 1 AND 10485760),
    added_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT project_task_item_link_or_file CHECK ((url IS NULL) <> (content IS NULL))
);
CREATE INDEX project_task_item_task_idx ON niw_private.project_task_item (task_id);

-- Every answer of the lead. A returned task always says why.
CREATE TABLE niw_private.project_task_review (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id uuid NOT NULL REFERENCES niw_private.project_task(id) ON DELETE CASCADE,
    reviewer_id uuid NOT NULL REFERENCES niw_private.app_user(id),
    decision text NOT NULL CHECK (decision IN ('approved', 'returned')),
    comment text NOT NULL DEFAULT '' CHECK (length(comment) <= 1000),
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT project_task_review_says_why CHECK (decision = 'approved' OR btrim(comment) <> '')
);
CREATE INDEX project_task_review_task_idx ON niw_private.project_task_review (task_id, created_at);

-- One row per person per deadline. The primary key is what stops a second email; a new deadline gets a new one.
CREATE TABLE niw_private.project_task_reminder (
    task_id uuid NOT NULL REFERENCES niw_private.project_task(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES niw_private.app_user(id),
    due_at timestamptz NOT NULL,
    status text NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'sent', 'failed')),
    changed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (task_id, user_id, due_at)
);
