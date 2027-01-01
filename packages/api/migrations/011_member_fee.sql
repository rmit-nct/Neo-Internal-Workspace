-- One fee per member's semester roster key. The roster owner can add a composite FK
-- when its shared table is approved; identity and semester already have real FKs.
CREATE TABLE niw_private.member_fee (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES niw_private.app_user(id),
    semester_id text NOT NULL REFERENCES niw_private.semester(id),
    amount_vnd integer NOT NULL DEFAULT 150000 CHECK (amount_vnd > 0),
    transfer_ref text NOT NULL UNIQUE CHECK (transfer_ref ~ '^NCT[0-9A-F]{20}$'),
    created_at timestamptz NOT NULL DEFAULT now(),
    paid_at timestamptz,
    UNIQUE (user_id, semester_id)
);

CREATE INDEX member_fee_semester_idx ON niw_private.member_fee (semester_id);
