export function saveRaidSignup(db, raid, settings, user, { character, className, role, status, flyerSpec = null, quick = false }) {
  const now = (flyerSpec || quick) ? new Date().toISOString() : null;
  const roleLimit = settings.roles?.[role] ?? raid.size;
  return db.prepare(`INSERT INTO raid_signups (raid_id, member, character, class_name, role, status, flyer_spec)
    SELECT id, ?, ?, ?, ?, CASE
      WHEN ? <> 'Going' THEN ?
      WHEN ? THEN 'Pending'
      WHEN ? AND ((SELECT COUNT(*) FROM raid_signups WHERE raid_id = raids.id AND status = 'Going' AND member <> ?) >= size
        OR (SELECT COUNT(*) FROM raid_signups WHERE raid_id = raids.id AND status = 'Going' AND role = ? AND member <> ?) >= ?) THEN 'Waitlist'
      ELSE 'Going' END, ?
    FROM raids WHERE id = ? AND state = 'Open' AND (? IS NULL OR starts_at > ?)
    ON CONFLICT (raid_id, member) DO UPDATE SET character = excluded.character, class_name = excluded.class_name, role = excluded.role,
    status = excluded.status,
    flyer_spec = CASE WHEN excluded.flyer_spec IS NOT NULL THEN excluded.flyer_spec
      WHEN excluded.character = raid_signups.character AND excluded.class_name = raid_signups.class_name THEN raid_signups.flyer_spec ELSE NULL END,
    readiness = CASE WHEN excluded.character = raid_signups.character AND excluded.class_name = raid_signups.class_name THEN raid_signups.readiness ELSE '{}' END,
    readiness_note = CASE WHEN excluded.character = raid_signups.character AND excluded.class_name = raid_signups.class_name THEN raid_signups.readiness_note ELSE '' END,
    reviewed_at = CASE WHEN excluded.character = raid_signups.character AND excluded.class_name = raid_signups.class_name THEN raid_signups.reviewed_at ELSE NULL END,
    group_no = CASE WHEN excluded.status = 'Going' AND excluded.role = raid_signups.role THEN raid_signups.group_no ELSE NULL END
    WHERE ? = 0 OR raid_signups.status = 'Declined'`)
    .bind(user, character, className, role, status, status, Number(Boolean(settings.review)), Number(Boolean(settings.waitlist)),
      user, role, user, roleLimit, flyerSpec, raid.id, now, now, Number(quick)).run();
}
