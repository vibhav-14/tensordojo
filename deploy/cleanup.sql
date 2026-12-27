-- Run every night after the backup: rows that no longer mean anything.
\set day 86400000
-- Sign-in attempts are counted for minutes at most.
delete from rate_limit where last_request < extract(epoch from now()) * 1000 - :day;
delete from session where expires_at < now();
delete from verification where expires_at < now();
