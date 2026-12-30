-- Migration number: 0001 	 2026-12-30T01:33:19.764Z
CREATE TABLE members (
    id INTEGER PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    url TEXT NOT NULL,
    sort TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL
);
