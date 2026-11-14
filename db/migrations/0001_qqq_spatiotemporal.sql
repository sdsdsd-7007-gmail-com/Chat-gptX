-- QQQ Spatio-Temporal Engine v0.1.0
-- Apply only to a disposable local development database first.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE IF NOT EXISTS public.qqq_spatiotemporal_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL CHECK (length(trim(event_type)) BETWEEN 1 AND 128),
  occurred_at timestamptz NOT NULL,
  time_zone text NOT NULL,
  location geography(Point, 4326),
  source text NOT NULL,
  engine_version text NOT NULL,
  confidence double precision CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
  evidence_id text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'verified', 'rejected', 'quarantined')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS qqq_spatiotemporal_events_occurred_at_idx ON public.qqq_spatiotemporal_events (occurred_at DESC);
CREATE INDEX IF NOT EXISTS qqq_spatiotemporal_events_location_gix ON public.qqq_spatiotemporal_events USING GIST (location);
CREATE INDEX IF NOT EXISTS qqq_spatiotemporal_events_type_idx ON public.qqq_spatiotemporal_events (event_type, occurred_at DESC);
COMMENT ON TABLE public.qqq_spatiotemporal_events IS 'QQQ v0.1.0 local development store; no tenant authorization policy is implemented.';
