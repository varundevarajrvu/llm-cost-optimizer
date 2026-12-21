-- Tokenfloor schema. Run once in the Supabase SQL editor (or `supabase db push`).
-- Every table has Row Level Security ON and NO policies: the anon/public key can read or write
-- nothing. All access goes through Next.js server routes using the service-role key, which is
-- never sent to the browser.

create table if not exists reports (
  id text primary key,
  created_at timestamptz not null default now(),
  pricing_version text not null,
  -- Workload lines + computed result. Never contains email or company.
  payload jsonb not null
);

create table if not exists leads (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  report_id text references reports (id) on delete set null,
  email text not null,
  company text,
  role text,
  spend_band text,
  wants_call boolean not null default false,
  monthly_savings_micros bigint,
  unique (email, report_id)
);

create table if not exists price_alert_signups (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  email text not null unique,
  model_ids text[] not null default '{}'
);

-- Fixed-window counters keyed by a SHA-256 of the client IP (raw IPs are never stored).
create table if not exists rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

create table if not exists llm_usage_daily (
  day date primary key,
  spend_micros bigint not null default 0,
  calls integer not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0
);

alter table reports enable row level security;
alter table leads enable row level security;
alter table price_alert_signups enable row level security;
alter table rate_limits enable row level security;
alter table llm_usage_daily enable row level security;

-- Atomic "increment and return" so concurrent requests can't both slip under a limit.
create or replace function rate_limit_hit(p_key text, p_window_seconds integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );
  v_count integer;
begin
  insert into rate_limits (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set count = rate_limits.count + 1
  returning count into v_count;
  return v_count;
end;
$$;

create or replace function add_llm_usage(
  p_day date,
  p_spend_micros bigint,
  p_input_tokens bigint,
  p_output_tokens bigint
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total bigint;
begin
  insert into llm_usage_daily (day, spend_micros, calls, input_tokens, output_tokens)
  values (p_day, p_spend_micros, 1, p_input_tokens, p_output_tokens)
  on conflict (day) do update set
    spend_micros = llm_usage_daily.spend_micros + excluded.spend_micros,
    calls = llm_usage_daily.calls + 1,
    input_tokens = llm_usage_daily.input_tokens + excluded.input_tokens,
    output_tokens = llm_usage_daily.output_tokens + excluded.output_tokens
  returning spend_micros into v_total;
  return v_total;
end;
$$;

revoke execute on function rate_limit_hit(text, integer) from public, anon, authenticated;
revoke execute on function add_llm_usage(date, bigint, bigint, bigint) from public, anon, authenticated;
