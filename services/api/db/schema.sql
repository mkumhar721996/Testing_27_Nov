CREATE TABLE IF NOT EXISTS organizations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    currency text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
    organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    user_sub text NOT NULL,
    role text NOT NULL CHECK (role IN ('admin', 'member')),
    PRIMARY KEY (organization_id, user_sub)
);

CREATE INDEX IF NOT EXISTS memberships_user_sub_idx ON memberships (user_sub);

-- The last-used organization per user, keyed by the Auth0 subject.
CREATE TABLE IF NOT EXISTS active_organizations (
    user_sub text PRIMARY KEY,
    organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    updated_at timestamptz NOT NULL DEFAULT now()
);
