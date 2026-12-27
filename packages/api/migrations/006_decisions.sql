-- Review decisions (CV round and interview round), result delivery log, departmental booking links.
CREATE TYPE niw_private.review_round AS ENUM ('cv', 'interview');
CREATE TYPE niw_private.review_status AS ENUM ('approved', 'rejected');

-- One row per (application, round, department). A missing row, or a NULL status, is "pending";
-- a row may hold only a note (interview notes are saved before the decision).
CREATE TABLE niw_private.application_decision (
    application_id uuid NOT NULL REFERENCES niw_private.applications(id) ON DELETE CASCADE,
    round niw_private.review_round NOT NULL,
    department_id text NOT NULL REFERENCES niw_private.department(id),
    status niw_private.review_status,
    note text CHECK (note IS NULL OR char_length(note) <= 4000),
    decided_by uuid NOT NULL REFERENCES niw_private.app_user(id),
    -- 'admin' here, on a department's row, is the visible override.
    decided_by_role niw_private.user_role NOT NULL,
    decided_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (application_id, round, department_id)
);

-- One result email per application and round. claimed_at is taken before sending; sent_at after.
CREATE TABLE niw_private.result_delivery (
    application_id uuid NOT NULL REFERENCES niw_private.applications(id) ON DELETE CASCADE,
    round niw_private.review_round NOT NULL,
    outcome text NOT NULL CHECK (outcome IN ('pass', 'reject', 'accept')),
    department_id text REFERENCES niw_private.department(id),
    claimed_at timestamptz NOT NULL DEFAULT now(),
    sent_at timestamptz,
    PRIMARY KEY (application_id, round)
);

-- Departmental external booking links, e.g. {"tech": "https://...", "hr": "https://..."}. Edited by Admin.
ALTER TABLE niw_private.semester ADD COLUMN booking_links jsonb NOT NULL DEFAULT '{}'::jsonb;
