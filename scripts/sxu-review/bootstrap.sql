-- Runs once on a new, empty container volume. Values come from the container
-- environment, are quoted by psql/format, and are never echoed intentionally.
\getenv writer SXU_REVIEW_WRITER_USER
\getenv writer_password SXU_REVIEW_WRITER_PASSWORD
\getenv reviewer SXU_REVIEW_BOOTSTRAP_REVIEWER_USER
\getenv reviewer_password SXU_REVIEW_BOOTSTRAP_REVIEWER_PASSWORD
\getenv administrator POSTGRES_USER
\getenv administrator_password POSTGRES_PASSWORD
\getenv review_database POSTGRES_DB
SELECT (:'writer' ~ '^[A-Za-z_][A-Za-z0-9_.@-]{0,62}$'
    AND :'reviewer' ~ '^[A-Za-z_][A-Za-z0-9_.@-]{0,62}$'
    AND :'review_database' ~ '^[A-Za-z_][A-Za-z0-9_.@-]{0,62}$'
    AND :'administrator' ~ '^[A-Za-z_][A-Za-z0-9_.@-]{0,62}$'
    AND :'writer' <> 'sxu_reviewers' AND :'reviewer' NOT IN ('sxu_reviewers', 'sxu_review_writer', :'writer', :'administrator')
    AND :'writer' <> :'administrator' AND :'administrator' NOT IN ('sxu_reviewers', 'sxu_review_writer')
    AND length(:'writer_password') BETWEEN 1 AND 512
    AND length(:'reviewer_password') BETWEEN 1 AND 512
    AND length(:'administrator_password') BETWEEN 1 AND 512
    AND :'writer_password' <> :'reviewer_password'
    AND :'writer_password' <> :'administrator_password'
    AND :'reviewer_password' <> :'administrator_password') AS valid \gset
\if :valid
\else
\echo 'Invalid or conflicting SXU review database configuration; initialization refused.'
SELECT 1 / 0;
\endif
CREATE ROLE sxu_reviewers NOLOGIN;
SELECT (:'writer' = 'sxu_review_writer') AS default_writer \gset
\if :default_writer
SELECT format('CREATE ROLE %I LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L', :'writer', :'writer_password') \gexec
\else
CREATE ROLE sxu_review_writer NOLOGIN;
SELECT format('CREATE ROLE %I LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L', :'writer', :'writer_password') \gexec
SELECT format('GRANT sxu_review_writer TO %I', :'writer') \gexec
\endif
SELECT format('CREATE ROLE %I LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L', :'reviewer', :'reviewer_password') \gexec
SELECT format('GRANT sxu_reviewers TO %I', :'reviewer') \gexec
SELECT format('REVOKE CONNECT ON DATABASE %I FROM PUBLIC', :'review_database') \gexec
SELECT format('GRANT CONNECT ON DATABASE %I TO sxu_review_writer, sxu_reviewers', :'review_database') \gexec
\i /opt/sxu-review/schema.sql
