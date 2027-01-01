-- Sandbox receipts: one durable row per SePay transaction ID and at most one
-- matched receipt per fee. An ignored delivery can never be replayed as paid.
CREATE TABLE niw_private.member_fee_sepay_event (
    transaction_id bigint PRIMARY KEY CHECK (transaction_id > 0),
    fee_id uuid UNIQUE REFERENCES niw_private.member_fee(id),
    amount_vnd integer NOT NULL CHECK (amount_vnd > 0),
    transfer_ref text,
    outcome text NOT NULL CHECK (outcome IN ('matched','wrong_destination','not_income',
        'invalid_reference','non_sandbox','no_matching_unpaid_fee')),
    received_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((outcome = 'matched') = (fee_id IS NOT NULL))
);
