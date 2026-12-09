-- Zpětná vazba z appky (tlačítko „Zpětná vazba“, otázky po exportu a importu).
-- Kopie jde i jako issue do soukromého repa se zpětnou vazbou (pokud je nastavený FEEDBACK_GITHUB_TOKEN).
CREATE TABLE feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL,
  message text NOT NULL DEFAULT '',
  who text,
  ref text,
  rating smallint CHECK (rating IN (-1, 1)),
  question text,
  attachment text,
  user_id text,
  account text,
  role text,
  version text,
  context jsonb NOT NULL DEFAULT '{}',
  issue_url text
);
CREATE INDEX feedback_created ON feedback (created_at DESC);
