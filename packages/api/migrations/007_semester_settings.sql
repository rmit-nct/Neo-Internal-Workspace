-- Milestones and the first meeting of a semester, edited by Admin. Only adds columns.
-- Numbers 004 and 005 are taken by the member-fee branch (feature/member-fee).
ALTER TABLE niw_private.semester
    ADD COLUMN kickstart_at timestamptz,
    ADD COLUMN midterm_showcase_at timestamptz,
    ADD COLUMN demo_day_at timestamptz,
    -- {"at": "2027-01-20T11:00:00.000Z", "room": "...", "agenda": "..."}. A missing key means not set.
    ADD COLUMN first_meeting jsonb NOT NULL DEFAULT '{}'::jsonb;
