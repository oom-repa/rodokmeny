-- Rodokmeny: osoby a vztahy. Uživatelé žijí v neon_auth (Neon Auth); tady jen jejich id jako text.
-- Každý řádek nese user_id – „RLS“ se vynucuje na serveru (každý dotaz filtruje podle přihlášeného uživatele).

CREATE EXTENSION IF NOT EXISTS unaccent;

-- Data: neúplné datum se ukládá jako date + přesnost (exact = den, year = jen rok, circa = cca rok).
CREATE TABLE persons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  given_name text NOT NULL DEFAULT '',
  surname text NOT NULL DEFAULT '',
  birth_surname text,
  sex text NOT NULL DEFAULT 'U' CHECK (sex IN ('M', 'F', 'U')),
  birth_date date,
  birth_precision text NOT NULL DEFAULT 'exact' CHECK (birth_precision IN ('exact', 'year', 'circa')),
  birth_place text,
  death_date date,
  death_precision text NOT NULL DEFAULT 'exact' CHECK (death_precision IN ('exact', 'year', 'circa')),
  death_place text,
  occupation text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX persons_user ON persons (user_id);

CREATE TABLE partnerships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  person1_id uuid NOT NULL REFERENCES persons ON DELETE CASCADE,
  person2_id uuid NOT NULL REFERENCES persons ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'marriage' CHECK (type IN ('marriage', 'partnership')),
  wedding_date date,
  wedding_precision text NOT NULL DEFAULT 'exact' CHECK (wedding_precision IN ('exact', 'year', 'circa')),
  wedding_place text,
  divorce_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX partnerships_user ON partnerships (user_id);

CREATE TABLE parent_child (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  parent_id uuid NOT NULL REFERENCES persons ON DELETE CASCADE,
  child_id uuid NOT NULL REFERENCES persons ON DELETE CASCADE,
  partnership_id uuid REFERENCES partnerships ON DELETE SET NULL,
  type text NOT NULL DEFAULT 'biological' CHECK (type IN ('biological', 'adoptive')),
  UNIQUE (parent_id, child_id)
);
CREATE INDEX parent_child_user ON parent_child (user_id);

CREATE TABLE godparents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  godparent_id uuid NOT NULL REFERENCES persons ON DELETE CASCADE,
  godchild_id uuid NOT NULL REFERENCES persons ON DELETE CASCADE,
  UNIQUE (godparent_id, godchild_id)
);
CREATE INDEX godparents_user ON godparents (user_id);

-- Portréty v Neon Object Storage (privátní bucket); platí nejnovější fotka osoby.
CREATE TABLE photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  person_id uuid NOT NULL REFERENCES persons ON DELETE CASCADE,
  storage_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX photos_person ON photos (person_id, created_at DESC);
