-- The texts of the emails and the block under every email, edited by Admin. One set for the club, not
-- one per semester. Only adds.

-- A row means that Admin changed this text. Without a row the default in the code is used.
CREATE TABLE niw_private.email_template (
    key text PRIMARY KEY CHECK (key IN ('cvPassed', 'cvNotPassed', 'interviewConfirmation', 'accepted', 'notAccepted')),
    subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 150 AND subject !~ '[\r\n]'),
    message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 3000),
    updated_by uuid REFERENCES niw_private.app_user(id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- One row at most: {"clubName", "campus", "address", "links": [{"label", "url"}],
-- "officers": [{"name", "title", "email", "phone"}]}. It holds personal details of the officers.
CREATE TABLE niw_private.email_signature (
    only_one boolean PRIMARY KEY DEFAULT true CHECK (only_one),
    content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
    updated_by uuid REFERENCES niw_private.app_user(id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);
