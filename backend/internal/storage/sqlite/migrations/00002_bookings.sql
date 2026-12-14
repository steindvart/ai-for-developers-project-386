-- +goose Up
-- Instants are Unix seconds in UTC, so overlap checks compare numbers (ADR 0003).
CREATE TABLE bookings (
    id            TEXT    PRIMARY KEY,
    event_type_id TEXT    NOT NULL REFERENCES event_types (id),
    start_at      INTEGER NOT NULL,
    end_at        INTEGER NOT NULL,
    guest_name    TEXT    NOT NULL,
    guest_email   TEXT    NOT NULL,
    created_at    INTEGER NOT NULL,
    CHECK (end_at > start_at)
) STRICT;

CREATE INDEX bookings_start_at ON bookings (start_at);

-- +goose Down
DROP TABLE bookings;
