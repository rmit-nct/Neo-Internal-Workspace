ALTER TABLE niw_private.semester
    ADD COLUMN registration_opens_at timestamptz,
    ADD COLUMN registration_closes_at timestamptz,
    ADD CONSTRAINT registration_window_order CHECK (
        coalesce(registration_opens_at, starts::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') <
        coalesce(registration_closes_at, (ends + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
    );

CREATE VIEW niw_private.registration_window AS
SELECT id, starts, ends, opened, opens_at, closes_at,
       opened AND statement_timestamp() >= opens_at AND statement_timestamp() < closes_at AS accepting
FROM (
    SELECT id, starts, ends, opened,
           coalesce(registration_opens_at, starts::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AS opens_at,
           coalesce(registration_closes_at, (ends + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AS closes_at
    FROM niw_private.semester WHERE is_current
) current_term;

ALTER TABLE niw_private.applications ADD COLUMN spam boolean NOT NULL DEFAULT false;
