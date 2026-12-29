-- Workshop schedule. A draft may be incomplete; members only ever see published and cancelled workshops.
CREATE TABLE niw_private.workshop (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    semester_id text NOT NULL REFERENCES niw_private.semester(id),
    title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
    starts_at timestamptz,
    ends_at timestamptz,
    room text NOT NULL DEFAULT '' CHECK (length(room) <= 120),
    description text NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
    form_url text NOT NULL DEFAULT '' CHECK (length(form_url) <= 500),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT workshop_ends_after_start CHECK (ends_at IS NULL OR (starts_at IS NOT NULL AND ends_at > starts_at)),
    CONSTRAINT workshop_published_is_complete
        CHECK (status = 'draft' OR (ends_at IS NOT NULL AND room <> '' AND form_url <> ''))
);
CREATE INDEX workshop_semester_idx ON niw_private.workshop (semester_id, starts_at);

-- One row each time members are told something: one announcement, any number of updates, one cancellation.
CREATE TABLE niw_private.workshop_notice (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workshop_id uuid NOT NULL REFERENCES niw_private.workshop(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('announced', 'updated', 'cancelled')),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX workshop_notice_workshop_idx ON niw_private.workshop_notice (workshop_id);
CREATE UNIQUE INDEX workshop_notice_once_idx ON niw_private.workshop_notice (workshop_id, kind) WHERE kind <> 'updated';

-- One row per person per notice. The primary key is what stops a second email.
CREATE TABLE niw_private.workshop_email (
    notice_id uuid NOT NULL REFERENCES niw_private.workshop_notice(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES niw_private.app_user(id),
    status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'sending', 'sent', 'failed')),
    changed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (notice_id, user_id)
);
