-- Migration number: 0002 	 2026-12-30T03:22:59.785Z
CREATE INDEX members_ring_order ON members (sort, id);
