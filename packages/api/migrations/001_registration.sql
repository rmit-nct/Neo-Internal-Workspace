-- Adopt the existing registration tables in place on previously bootstrapped databases.
CREATE TABLE IF NOT EXISTS niw_private.semester (
    id text PRIMARY KEY,
    starts date NOT NULL,
    ends date NOT NULL,
    opened boolean NOT NULL,
    CHECK (starts <= ends)
);
CREATE TABLE IF NOT EXISTS niw_private.staff (
    name text PRIMARY KEY,
    role text NOT NULL,
    dept text
);
CREATE TABLE IF NOT EXISTS niw_private.codes (
    email text PRIMARY KEY,
    digest text NOT NULL,
    expires timestamptz NOT NULL,
    tries int NOT NULL,
    sent timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS niw_private.applications (
    id uuid PRIMARY KEY,
    term text REFERENCES niw_private.semester(id),
    email text NOT NULL,
    fields jsonb NOT NULL,
    cv bytea NOT NULL,
    verified timestamptz NOT NULL DEFAULT now(),
    UNIQUE (term, email)
);
