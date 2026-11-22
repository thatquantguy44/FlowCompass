-- Local-only SXU review history. Run deliberately as the database owner after
-- creating NOLOGIN role sxu_reviewers and the sxu_review_writer role.
-- Do not run on a market-data database. Passwords and user logins are provisioned separately.
BEGIN;
CREATE SCHEMA sxu_review;
REVOKE ALL ON SCHEMA sxu_review FROM PUBLIC;
CREATE TABLE sxu_review.reviews (
  sequence bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reviewer_id text NOT NULL CHECK (length(reviewer_id) BETWEEN 1 AND 63),
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 128),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  record_hash text NOT NULL UNIQUE CHECK (record_hash ~ '^[0-9a-f]{64}$'),
  record jsonb NOT NULL CHECK (octet_length(record::text) <= 32768),
  UNIQUE (reviewer_id, idempotency_key)
);
REVOKE ALL ON ALL TABLES IN SCHEMA sxu_review FROM PUBLIC;
GRANT USAGE ON SCHEMA sxu_review TO sxu_review_writer, sxu_reviewers;
GRANT SELECT, INSERT ON sxu_review.reviews TO sxu_review_writer;
GRANT SELECT ON sxu_review.reviews TO sxu_reviewers;
GRANT USAGE, SELECT ON SEQUENCE sxu_review.reviews_sequence_seq TO sxu_review_writer;
COMMIT;
