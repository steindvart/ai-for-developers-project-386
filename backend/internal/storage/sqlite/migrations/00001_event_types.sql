-- +goose Up
CREATE TABLE event_types (
    id               TEXT    PRIMARY KEY,
    title            TEXT    NOT NULL,
    description      TEXT    NOT NULL,
    duration_minutes INTEGER NOT NULL
) STRICT;

-- +goose Down
DROP TABLE event_types;
