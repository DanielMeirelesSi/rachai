CREATE TABLE rooms (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE members (
  id INTEGER PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  pix_key TEXT,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (room_id, name_key)
);

CREATE TABLE expenses (
  id INTEGER PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  cents INTEGER NOT NULL CHECK (cents > 0),
  paid_by INTEGER NOT NULL REFERENCES members(id),
  custom INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX expenses_room ON expenses(room_id);
CREATE INDEX expenses_paid_by ON expenses(paid_by);

CREATE TABLE shares (
  expense_id INTEGER NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  member_id INTEGER NOT NULL REFERENCES members(id),
  cents INTEGER NOT NULL CHECK (cents >= 0),
  PRIMARY KEY (expense_id, member_id)
) WITHOUT ROWID;
CREATE INDEX shares_member ON shares(member_id);

CREATE TABLE payments (
  id INTEGER PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  from_id INTEGER NOT NULL REFERENCES members(id),
  to_id INTEGER NOT NULL REFERENCES members(id),
  cents INTEGER NOT NULL CHECK (cents > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (from_id <> to_id)
);
CREATE INDEX payments_room ON payments(room_id);
CREATE INDEX payments_from ON payments(from_id);
CREATE INDEX payments_to ON payments(to_id);
