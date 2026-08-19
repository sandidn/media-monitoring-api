CREATE TABLE mentions (
    id BIGSERIAL PRIMARY KEY,

    external_id TEXT NOT NULL,

    source TEXT NOT NULL,

    title TEXT,

    content TEXT NOT NULL,

    url TEXT NOT NULL,

    author TEXT,

    published_at TIMESTAMPTZ,

    engagement INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT mentions_source_external_id_unique
        UNIQUE (source, external_id)
);

CREATE INDEX mentions_published_at_idx
    ON mentions (published_at);

CREATE INDEX mentions_source_idx
    ON mentions (source);