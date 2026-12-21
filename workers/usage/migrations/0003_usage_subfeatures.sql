-- Apply once after 0002 and before deploying the Worker. Existing visits keep f and start with no f2 bits.
ALTER TABLE budget ADD COLUMN f2 INTEGER NOT NULL DEFAULT 0;
