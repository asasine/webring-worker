INSERT INTO members (slug, url, sort, name, description)
VALUES
    ('foo', 'https://foo.com', 'a0', 'Foo', 'A website'),
    ('bar', 'https://bar.com', 'a1', 'Bar', 'Another website')
ON CONFLICT(slug) DO NOTHING;
