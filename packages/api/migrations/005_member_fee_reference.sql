-- The public transfer format is independent of the shared, opaque semester ID.
-- A series is fixed to one term/year; each department has its own counter.
CREATE TABLE niw_private.member_fee_reference_series (
    semester_id text PRIMARY KEY REFERENCES niw_private.semester(id),
    semester_code text NOT NULL CHECK (semester_code IN ('A','B','C')),
    reference_year integer NOT NULL CHECK (reference_year BETWEEN 1000 AND 9999),
    UNIQUE (semester_code, reference_year)
);

CREATE TABLE niw_private.member_fee_reference_counter (
    semester_id text NOT NULL REFERENCES niw_private.member_fee_reference_series(semester_id),
    department_id text NOT NULL REFERENCES niw_private.department(id),
    last_number integer NOT NULL CHECK (last_number BETWEEN 1 AND 99999),
    PRIMARY KEY (semester_id, department_id)
);

-- Adopt known legacy YYYY-A/B/C identifiers only when the year matches settings.
-- Other opaque IDs require an explicit term code via the semester settings service.
INSERT INTO niw_private.member_fee_reference_series(semester_id, semester_code, reference_year)
SELECT id, right(id,1), extract(year from coalesce(semester_start, starts))::integer
FROM niw_private.semester
WHERE id ~ '^[0-9]{4}-[ABC]$'
  AND substring(id from '^[0-9]{4}')::integer = extract(year from coalesce(semester_start, starts));

-- Do not rewrite already issued references, even for unpaid fees. Legacy payment
-- references remain matchable, while the service issues the new format only.
ALTER TABLE niw_private.member_fee DROP CONSTRAINT member_fee_transfer_ref_check;
ALTER TABLE niw_private.member_fee ADD CONSTRAINT member_fee_transfer_ref_check CHECK (
    transfer_ref ~ '^NCT[0-9A-F]{20}$'
    OR transfer_ref ~ '^NCTSEM[ABC][0-9]{4}(T|HR|M)[0-9]{5}$'
);
