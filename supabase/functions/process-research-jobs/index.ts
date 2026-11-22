import { adminClient, corsHeaders, jsonResponse } from "../_shared/http.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Use POST." }, 405);

  const expected = Deno.env.get("RESEARCH_WORKER_SECRET") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (expected.length < 32 || req.headers.get("x-research-worker-secret") !== expected) {
    return jsonResponse({ error: "Unauthorized worker request." }, 401);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceJwt = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceJwt) return jsonResponse({ error: "Research worker invocation is not configured." }, 500);

  try {
    const admin = adminClient();
    const { data: jobs, error } = await admin.rpc("claim_research_jobs", { p_limit: 1 });
    if (error) throw error;
    if (!jobs?.length) return jsonResponse({ claimed: 0 });

    const outcomes = [];
    for (const job of jobs) {
      const response = await fetch(`${url}/functions/v1/research-inventory-item`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceJwt}`,
          "x-research-worker-secret": expected,
        },
        body: JSON.stringify({ job_id: job.id }),
      });
      const result = await response.json().catch(() => ({}));
      outcomes.push({ job_id: job.id, ok: response.ok, status: response.status });
      if (!response.ok) console.error("Research worker job failed", job.id, result);
    }
    return jsonResponse({ claimed: jobs.length, outcomes });
  } catch (error) {
    console.error("Research job worker failed", error);
    return jsonResponse({ error: "Could not process research jobs." }, 500);
  }
});

