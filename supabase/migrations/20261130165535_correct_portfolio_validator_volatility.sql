-- The validator calls pg_catalog.to_char(timestamp without time zone, text),
-- which PostgreSQL classifies as STABLE rather than IMMUTABLE.
-- Match the validator's declared volatility to its actual dependencies.
alter function private.validate_portfolio_payload(jsonb) stable;
