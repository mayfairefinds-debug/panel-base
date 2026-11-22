-- Buyer contact details remain in Shopify, never in this access-status table.
CREATE TABLE IF NOT EXISTS download_access (
 order_id TEXT PRIMARY KEY CHECK(length(order_id) BETWEEN 1 AND 24),
 revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)),
 nonce TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 granted_at INTEGER NOT NULL,
 sent_at INTEGER,
 lease_until INTEGER NOT NULL DEFAULT 0,
 lease_owner TEXT NOT NULL DEFAULT ''
);
