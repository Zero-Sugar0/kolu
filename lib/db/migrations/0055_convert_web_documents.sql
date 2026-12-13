-- The web artifact is removed. Its documents become code documents, so the HTML source
-- stays readable and can still be copied or downloaded. The kind is stored in the
-- "text" column (see 0000_initial). Every version of a document is converted.
UPDATE "Document" SET "text" = 'code' WHERE "text" = 'web';
