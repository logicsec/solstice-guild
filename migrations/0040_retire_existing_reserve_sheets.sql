-- One-time requested reset, using the request timestamp as a fixed boundary.
-- Retire sheets (including drafts and guest sheets) without deleting players or loot.
-- Sheets created after the request are not affected, including on future deployments.
UPDATE sr_sheets SET deleted_at=1798030373000, revision=revision+1
WHERE deleted_at IS NULL AND created <= 1798030373000;
