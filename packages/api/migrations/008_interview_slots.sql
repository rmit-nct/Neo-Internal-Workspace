-- Interview slots, who booked them, and the deadline for choosing one. Only adds.

-- Applicants may choose and change their slot until this moment. NULL means not set, so nobody can choose.
ALTER TABLE niw_private.semester ADD COLUMN slot_deadline_at timestamptz;

-- One interview time. All departments share one schedule.
CREATE TABLE niw_private.interview_slot (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    term text NOT NULL REFERENCES niw_private.semester(id),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    room text CHECK (char_length(room) BETWEEN 1 AND 100),
    note text CHECK (char_length(note) BETWEEN 1 AND 1000),
    -- A backup slot. Only staff give it to someone; applicants do not see it.
    extra boolean NOT NULL DEFAULT false,
    CHECK (starts_at < ends_at)
);
CREATE INDEX interview_slot_by_time ON niw_private.interview_slot (term, starts_at);

-- A row means that this department cannot interview in this slot.
CREATE TABLE niw_private.interview_slot_unavailable (
    slot_id uuid NOT NULL REFERENCES niw_private.interview_slot(id) ON DELETE CASCADE,
    department_id text NOT NULL REFERENCES niw_private.department(id),
    PRIMARY KEY (slot_id, department_id)
);

-- One person in one slot. The two UNIQUE columns are the last guard behind the locks in the code.
CREATE TABLE niw_private.interview_booking (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    -- An application belongs to one semester, so this is also one slot per person per semester.
    application_id uuid NOT NULL UNIQUE REFERENCES niw_private.applications(id) ON DELETE CASCADE,
    -- No cascade: a slot with a booking cannot be deleted.
    slot_id uuid NOT NULL UNIQUE REFERENCES niw_private.interview_slot(id),
    attendance text NOT NULL DEFAULT 'unknown' CHECK (attendance IN ('unknown', 'present', 'absent')),
    -- NULL means that the applicant chose the slot.
    booked_by uuid REFERENCES niw_private.app_user(id),
    booked_at timestamptz NOT NULL DEFAULT now(),
    -- Counts up when the time or the room of this person changes, also when they move to another slot.
    version int NOT NULL DEFAULT 1,
    -- The confirmation email. The claim is saved before sending and cleared after, as in result_delivery:
    -- a claim that stays means nobody knows whether that email went out.
    claimed_version int,
    claimed_at timestamptz,
    -- The last version that was sent. Lower than `version` means the person needs an update.
    sent_version int,
    sent_at timestamptz,
    CHECK ((claimed_version IS NULL) = (claimed_at IS NULL)),
    CHECK ((sent_version IS NULL) = (sent_at IS NULL))
);
