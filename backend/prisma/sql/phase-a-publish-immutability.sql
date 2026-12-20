-- Phase A: published election results cannot be unpublished or destroyed.
-- Safe to re-run. Apply only to the intended database.

CREATE OR REPLACE FUNCTION ew_prevent_published_election_tamper()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."resultsPublishedAt" IS NOT NULL THEN
      RAISE EXCEPTION 'Published election results cannot be deleted';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD."resultsPublishedAt" IS NOT NULL AND NEW."resultsPublishedAt" IS NULL THEN
    RAISE EXCEPTION 'Published results markers cannot be cleared';
  END IF;

  IF OLD."resultsPublishedAt" IS NOT NULL
     AND OLD."resultsSnapshotHash" IS NOT NULL
     AND NEW."resultsSnapshotHash" IS NULL THEN
    RAISE EXCEPTION 'Published snapshot hash cannot be cleared';
  END IF;

  IF OLD."resultsPublishedAt" IS NOT NULL
     AND OLD."resultsSnapshotJson" IS NOT NULL
     AND NEW."resultsSnapshotJson" IS NULL THEN
    RAISE EXCEPTION 'Published snapshot cannot be cleared';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ew_election_publish_immutable ON "Election";
CREATE TRIGGER ew_election_publish_immutable
BEFORE UPDATE OR DELETE ON "Election"
FOR EACH ROW
EXECUTE FUNCTION ew_prevent_published_election_tamper();

CREATE OR REPLACE FUNCTION ew_prevent_published_child_delete()
RETURNS trigger AS $$
DECLARE
  published_at timestamp;
BEGIN
  SELECT "resultsPublishedAt" INTO published_at
  FROM "Election"
  WHERE id = OLD."electionId";

  IF published_at IS NOT NULL THEN
    RAISE EXCEPTION 'Published election records cannot be deleted';
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ew_ballot_publish_immutable ON "Ballot";
CREATE TRIGGER ew_ballot_publish_immutable
BEFORE DELETE ON "Ballot"
FOR EACH ROW
EXECUTE FUNCTION ew_prevent_published_child_delete();

DROP TRIGGER IF EXISTS ew_release_publish_immutable ON "ResultsRelease";
CREATE TRIGGER ew_release_publish_immutable
BEFORE DELETE ON "ResultsRelease"
FOR EACH ROW
EXECUTE FUNCTION ew_prevent_published_child_delete();
