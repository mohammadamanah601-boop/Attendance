-- Remote Employee Activity Tracker — schema
-- Target: PostgreSQL 13+
-- Run via `npm run db:migrate` or `psql -f db/schema.sql`

CREATE TABLE IF NOT EXISTS employees (
    id                  BIGSERIAL PRIMARY KEY,
    name                VARCHAR(150)  NOT NULL,
    email               VARCHAR(255)  NOT NULL UNIQUE,
    -- Null once redeemed by /api/client/register (single-use).
    registration_token  VARCHAR(64)   UNIQUE,
    status              VARCHAR(10)   NOT NULL DEFAULT 'offline'
                            CHECK (status IN ('active', 'idle', 'offline')),
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(status);

-- One row per device a registration token has been redeemed on.
-- device_identifier is globally unique so a device can only ever be
-- mapped to a single employee at a time.
CREATE TABLE IF NOT EXISTS device_mappings (
    id                  BIGSERIAL PRIMARY KEY,
    employee_id         BIGINT       NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    device_identifier   VARCHAR(255) NOT NULL UNIQUE,
    registered_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_device_mappings_employee_id ON device_mappings(employee_id);

CREATE TABLE IF NOT EXISTS pings (
    id                  BIGSERIAL PRIMARY KEY,
    employee_id         BIGINT       NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    triggered_at        TIMESTAMPTZ  NOT NULL,
    responded_at        TIMESTAMPTZ,
    response_status     VARCHAR(10)  NOT NULL
                            CHECK (response_status IN ('success', 'missed', 'failed')),
    screenshot_url      TEXT,
    triggered_by        VARCHAR(10)  NOT NULL DEFAULT 'random'
                            CHECK (triggered_by IN ('random', 'manual'))
);

-- Idempotent for databases migrated before `triggered_by` existed.
ALTER TABLE pings ADD COLUMN IF NOT EXISTS triggered_by VARCHAR(10) NOT NULL DEFAULT 'random';
ALTER TABLE pings DROP CONSTRAINT IF EXISTS pings_triggered_by_check;
ALTER TABLE pings ADD CONSTRAINT pings_triggered_by_check CHECK (triggered_by IN ('random', 'manual'));

CREATE INDEX IF NOT EXISTS idx_pings_employee_id_triggered_at ON pings(employee_id, triggered_at DESC);
CREATE INDEX IF NOT EXISTS idx_pings_screenshot_url ON pings(triggered_at DESC) WHERE screenshot_url IS NOT NULL;

-- An admin-initiated "are you there?" request, delivered to the desktop
-- client the next time it polls (see GET /api/client/pending-ping). Once
-- the employee responds, `ping_id` links back to the resulting row in
-- `pings` so the admin can see the outcome.
CREATE TABLE IF NOT EXISTS manual_ping_requests (
    id                  BIGSERIAL PRIMARY KEY,
    employee_id         BIGINT       NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    requested_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    delivered_at        TIMESTAMPTZ,
    ping_id             BIGINT       REFERENCES pings(id) ON DELETE SET NULL
);

-- Used both to find an employee's oldest undelivered request and to check
-- "is there already a pending request for this employee" before creating
-- a new one.
CREATE INDEX IF NOT EXISTS idx_manual_ping_requests_pending
    ON manual_ping_requests(employee_id, requested_at)
    WHERE delivered_at IS NULL;

CREATE TABLE IF NOT EXISTS activity_logs (
    id                  BIGSERIAL PRIMARY KEY,
    employee_id         BIGINT       NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    active_app_name     VARCHAR(255) NOT NULL,
    recorded_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_employee_id_recorded_at ON activity_logs(employee_id, recorded_at DESC);
