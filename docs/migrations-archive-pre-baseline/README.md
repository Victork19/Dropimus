# Pre-baseline migrations archive

These .sql.txt files are the original 0001 to 0013 chain, squashed
into migrations/0001_dropimus_baseline.sql on GitHub. They are kept
for history only and must never go back into migrations/: the
baseline already contains their schema, so re-adding them breaks
deploys with duplicate column errors (29 Dec 2026, client_info).
Deploy chain is baseline, 0008 (idempotent repair), then 0014 onward.
