-- +goose Up
-- Bookings of any event types never overlap (ADR 0003). Intervals are
-- half-open, so a booking may start exactly when another ends. SQLite runs
-- one write at a time, so the check and the insert cannot interleave with
-- another insert.
-- +goose StatementBegin
CREATE TRIGGER bookings_no_overlap
BEFORE INSERT ON bookings
WHEN EXISTS (
    SELECT 1 FROM bookings
    WHERE start_at < NEW.end_at AND end_at > NEW.start_at
)
BEGIN
    SELECT RAISE(ABORT, 'bookings_no_overlap: booking overlaps another booking');
END;
-- +goose StatementEnd

-- +goose Down
DROP TRIGGER bookings_no_overlap;
