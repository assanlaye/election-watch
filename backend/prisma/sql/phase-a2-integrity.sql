-- Phase A.2: published election integrity.
-- Safe to re-run. Apply only to an isolated/local database after backup.
-- Does not rewrite existing published snapshots or ballots.

CREATE OR REPLACE FUNCTION ew_election_is_published(eid text)
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM "Election"
    WHERE id = eid AND "resultsPublishedAt" IS NOT NULL
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION ew_json_text_array(raw text)
RETURNS text[] AS $$
BEGIN
  IF raw IS NULL OR btrim(raw) = '' THEN
    RETURN ARRAY[]::text[];
  END IF;
  RETURN ARRAY(
    SELECT jsonb_array_elements_text(raw::jsonb)
  );
EXCEPTION WHEN others THEN
  RETURN ARRAY[]::text[];
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION ew_prevent_published_election_tamper()
RETURNS trigger AS $$
DECLARE
  latest_hash text;
  latest_json text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."resultsPublishedAt" IS NOT NULL THEN
      RAISE EXCEPTION 'Published election results cannot be deleted';
    END IF;
    RETURN OLD;
  END IF;

  IF NEW."resultsPublishedAt" IS NOT NULL AND NEW.status <> 'closed' THEN
    RAISE EXCEPTION 'Results can only be published for a closed election';
  END IF;

  IF OLD."resultsPublishedAt" IS NOT NULL AND NEW."resultsPublishedAt" IS NULL THEN
    RAISE EXCEPTION 'Published results markers cannot be cleared';
  END IF;

  IF OLD."resultsPublishedAt" IS NOT NULL
     AND NEW."resultsPublishedAt" IS DISTINCT FROM OLD."resultsPublishedAt" THEN
    RAISE EXCEPTION 'Published result timestamps cannot be changed';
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

  IF OLD."resultsPublishedAt" IS NOT NULL
     AND (
       NEW."resultsSnapshotHash" IS DISTINCT FROM OLD."resultsSnapshotHash"
       OR NEW."resultsSnapshotJson" IS DISTINCT FROM OLD."resultsSnapshotJson"
     ) THEN
    SELECT r."snapshotHash", r."snapshotJson"
      INTO latest_hash, latest_json
    FROM "ResultsRelease" r
    WHERE r."electionId" = NEW.id
    ORDER BY r."createdAt" DESC, r.id DESC
    LIMIT 1;

    IF latest_hash IS NULL
       OR latest_hash IS DISTINCT FROM NEW."resultsSnapshotHash"
       OR latest_json IS DISTINCT FROM NEW."resultsSnapshotJson" THEN
      RAISE EXCEPTION 'Published result snapshot cannot be overwritten';
    END IF;
  END IF;

  IF OLD."resultsPublishedAt" IS NOT NULL THEN
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'closed' THEN
      RAISE EXCEPTION 'Published elections cannot change lifecycle status';
    END IF;
    IF NEW.title IS DISTINCT FROM OLD.title
       OR NEW.year IS DISTINCT FROM OLD.year
       OR NEW.type IS DISTINCT FROM OLD.type
       OR NEW."organizationUnitId" IS DISTINCT FROM OLD."organizationUnitId" THEN
      RAISE EXCEPTION 'Published election identity fields cannot be changed';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ew_election_publish_immutable ON "Election";
CREATE TRIGGER ew_election_publish_immutable
BEFORE UPDATE OR DELETE ON "Election"
FOR EACH ROW
EXECUTE FUNCTION ew_prevent_published_election_tamper();

CREATE OR REPLACE FUNCTION ew_ballot_publish_guard()
RETURNS trigger AS $$
DECLARE
  election_status text;
  closes_at timestamp;
  published_at timestamp;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT status::text, "closesAt", "resultsPublishedAt"
      INTO election_status, closes_at, published_at
    FROM "Election"
    WHERE id = NEW."electionId"
    FOR UPDATE;

    IF election_status IS NULL THEN
      RAISE EXCEPTION 'Election does not exist';
    END IF;
    IF election_status <> 'open' THEN
      RAISE EXCEPTION 'Election is not open for voting';
    END IF;
    IF closes_at IS NULL OR closes_at <= clock_timestamp() THEN
      RAISE EXCEPTION 'Voting period has ended';
    END IF;
    IF published_at IS NOT NULL THEN
      RAISE EXCEPTION 'Published election ballots cannot be inserted';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF ew_election_is_published(OLD."electionId") THEN
      RAISE EXCEPTION 'Published election records cannot be deleted';
    END IF;
    RETURN OLD;
  END IF;

  -- UPDATE: inspect both OLD and NEW so reassignment cannot bypass publication.
  IF ew_election_is_published(OLD."electionId")
     OR ew_election_is_published(NEW."electionId") THEN
    RAISE EXCEPTION 'Published election ballots cannot be modified';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ew_ballot_publish_immutable ON "Ballot";
CREATE TRIGGER ew_ballot_publish_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "Ballot"
FOR EACH ROW
EXECUTE FUNCTION ew_ballot_publish_guard();

CREATE OR REPLACE FUNCTION ew_release_publish_guard()
RETURNS trigger AS $$
DECLARE
  published_at timestamp;
  election_status text;
  prior_ids text[];
  next_ids text[];
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF ew_election_is_published(OLD."electionId") THEN
      RAISE EXCEPTION 'Published election records cannot be deleted';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Result release records cannot be modified';
  END IF;

  SELECT "resultsPublishedAt", status::text
    INTO published_at, election_status
  FROM "Election"
  WHERE id = NEW."electionId";

  IF election_status IS NULL THEN
    RAISE EXCEPTION 'Election does not exist';
  END IF;
  IF election_status <> 'closed' THEN
    RAISE EXCEPTION 'Results can only be released after voting is closed';
  END IF;

  IF published_at IS NOT NULL THEN
    SELECT ew_json_text_array(r."stationIdsJson")
      INTO prior_ids
    FROM "ResultsRelease" r
    WHERE r."electionId" = NEW."electionId"
    ORDER BY r."createdAt" DESC, r.id DESC
    LIMIT 1;

    next_ids := ew_json_text_array(NEW."stationIdsJson");

    IF prior_ids IS NOT NULL AND cardinality(prior_ids) > 0 THEN
      IF NOT (prior_ids <@ next_ids) OR cardinality(next_ids) <= cardinality(prior_ids) THEN
        RAISE EXCEPTION 'Published result releases cannot be republished without station expansion';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ew_release_publish_immutable ON "ResultsRelease";
CREATE TRIGGER ew_release_publish_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "ResultsRelease"
FOR EACH ROW
EXECUTE FUNCTION ew_release_publish_guard();

CREATE OR REPLACE FUNCTION ew_prevent_published_contest_mutation()
RETURNS trigger AS $$
DECLARE
  eid text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    eid := OLD."electionId";
  ELSE
    eid := NEW."electionId";
  END IF;

  IF ew_election_is_published(eid) THEN
    RAISE EXCEPTION 'Published election contest records cannot be changed';
  END IF;

  IF TG_OP = 'UPDATE' AND ew_election_is_published(OLD."electionId") THEN
    RAISE EXCEPTION 'Published election contest records cannot be changed';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ew_candidate_publish_immutable ON "Candidate";
CREATE TRIGGER ew_candidate_publish_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "Candidate"
FOR EACH ROW
EXECUTE FUNCTION ew_prevent_published_contest_mutation();

DROP TRIGGER IF EXISTS ew_station_publish_immutable ON "PollingStation";
CREATE TRIGGER ew_station_publish_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "PollingStation"
FOR EACH ROW
EXECUTE FUNCTION ew_prevent_published_contest_mutation();

DROP TRIGGER IF EXISTS ew_eligible_publish_immutable ON "EligibleVoter";
CREATE TRIGGER ew_eligible_publish_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "EligibleVoter"
FOR EACH ROW
EXECUTE FUNCTION ew_prevent_published_contest_mutation();
