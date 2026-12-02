"""Measure the real Quad RPC and RLS writes on a disposable PostgreSQL cluster."""
import json
import math
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
CASES = [
    ("for-you", 40, "select public.quad_timeline('recommended','',0);"),
    ("following", 30, "select public.quad_timeline('following','',0);"),
    ("profile", 10, "select public.quad_timeline('profile',:actor::text,0);"),
    ("post", 10, "insert into public.quad_posts(body,circle) values('Benchmark post','Study Hall');"),
    ("chat", 10, "insert into public.quad_messages(recipient,body) values(1+(:actor%500),'Benchmark message');"),
]


def percentile(samples, fraction):
    if samples:
        return round(sorted(samples)[math.ceil(len(samples) * fraction) - 1], 1)
    return None


def benchmark(work):
    env = dict(os.environ, PGHOST=str(work), PGUSER="postgres", PGDATABASE="postgres", PGPORT="5432")

    def run(*args):
        result = subprocess.run(args, env=env, capture_output=True, text=True)
        if result.returncode:
            raise RuntimeError(result.stderr or result.stdout)
        return result.stdout

    def sql(query):
        return run("psql", "-XAtq", "-v", "ON_ERROR_STOP=1", "-c", query).strip()

    run("initdb", "-D", work / "db", "-U", "postgres", "-A", "trust", "--no-locale", "-E", "UTF8")
    run("pg_ctl", "-D", work / "db", "-l", work / "server.log", "-o",
        f"-k {work} -c listen_addresses='' -c max_connections=90", "start")
    try:
        run("createdb", "quad_seed")
        env["PGDATABASE"] = "quad_seed"
        for script in [ROOT / "tests/supabase-stubs.sql", *sorted((ROOT / "supabase/migrations").glob("*.sql")),
                       Path(__file__).with_name("seed.sql")]:
            run("psql", "-Xq", "-v", "ON_ERROR_STOP=1", "-f", script)
        for name, _, statement in CASES:
            (work / f"{name}.sql").write_text(
                "\\set actor 1 + :client_id\nbegin;\nset local role authenticated;\n"
                "select set_config('request.jwt.claim.sub',md5('quad-fixture-'||:actor::text)::uuid::text,true);\n"
                + statement + "\ncommit;\n")

        for clients in [1, 8, 32, 64]:
            database = f"quad_{clients}"
            run("createdb", "-T", "quad_seed", database)
            env["PGDATABASE"] = database
            warmup = sql("begin; set local role authenticated; select set_config('request.jwt.claim.sub',"
                         "md5('quad-fixture-1')::uuid::text,true); with q as materialized "
                         "(select quad_timeline('recommended','',0) j) select j->>'me', "
                         "jsonb_array_length(j->'posts'),octet_length(j::text) from q; commit;")
            actor, post_count, size = warmup.splitlines()[-1].split("|")
            assert actor == "1" and post_count == "50"
            args = ["pgbench", "-n", "-c", str(clients), "-j", str(min(4, clients)), "-T", "15",
                    "--random-seed=651", "-l", "--log-prefix=" + str(work / f"sample{clients}")]
            for name, weight, _ in CASES:
                args.extend(["-f", f"{work}/{name}.sql@{weight}"])
            summary = run(*args)
            samples = [[] for _ in CASES]
            for log in work.glob(f"sample{clients}.*"):
                for line in log.read_text().splitlines():
                    _, _, latency_us, case, *_ = line.split()
                    samples[int(case)].append(float(latency_us) / 1000)
            operations = [latency for case in samples for latency in case]
            assert f"number of transactions actually processed: {len(operations)}" in summary
            assert "number of failed transactions: 0" in summary
            counts = sql("select (select count(*) from quad_posts where body='Benchmark post'),"
                         "(select count(*) from quad_messages where body='Benchmark message')")
            assert counts == f"{len(samples[3])}|{len(samples[4])}"
            print(json.dumps(dict(clients=clients, operations=len(operations), failures=0, payload_bytes=int(size),
                                  tps=round(float(next(s.split()[2] for s in summary.splitlines() if s.startswith("tps ="))), 1),
                                  p50_ms=percentile(operations, .5), p95_ms=percentile(operations, .95),
                                  p99_ms=percentile(operations, .99),
                                  p95_by_action={case[0]: percentile(times, .95) for case, times in zip(CASES, samples)})),
                  flush=True)
    finally:
        run("pg_ctl", "-D", work / "db", "-m", "fast", "stop")


if __name__ == "__main__":
    # Use a short path for PostgreSQL's Unix socket on macOS.
    with tempfile.TemporaryDirectory(prefix="quad-load-", dir="/tmp") as directory:
        benchmark(Path(directory))
