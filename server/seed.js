const defaults = { open: true, deadline: 0, order: categories.map((_, i) => i) };

async function ensureEdition(db) {
  const current = await query(db, 'SELECT config FROM preferences WHERE edition=?', edition).first();
  if (current) return;

  const stamp = Date.UTC(2026, 11, 1);
  await db.batch([
    ...PROJECTS.map(({ id, ...content }, i) => query(db,
      "INSERT OR IGNORE INTO entries(id,edition,state,content,position,submitted,published,updated) VALUES(?,?,'published',?,?,?,?,?)",
      id, edition, JSON.stringify(content), (i + 1) * 100, stamp + i, stamp + i, stamp + i)),
    ...WORKSHOP_PHOTOS.map(({ src, alt }, i) => query(db,
      'INSERT OR IGNORE INTO photographs(id,edition,src,alt,position) VALUES (?,?,?,?,?)',
      'frame-' + (i + 1), edition, src, alt, i + 1)),
    query(db, 'INSERT OR IGNORE INTO preferences(edition,config) VALUES(?,?)', edition, JSON.stringify(defaults))
  ]);
}
