const $ = (s) => document.querySelector(s);
let caseId = location.hash.slice(1),
  polling = false;
const status = (text) => ($("#status").textContent = text);
async function api(suffix = "", body) {
  const response = await fetch(`/api/cases/${caseId}${suffix}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${$("#token").value}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Request failed");
  return result;
}
function render(state) {
  $("#case-id").textContent =
    `Case ${caseId} · expires ${new Date(state.expiresAt).toLocaleString()}`;
  $("#findings").replaceChildren(
    ...state.findings.map((f) => {
      const el = document.createElement("article");
      el.className = `finding ${f.status === "unknown" ? "unknown" : ""}`;
      const title = document.createElement("strong");
      title.textContent = `${f.deployment} · ${f.status}`;
      const p = document.createElement("p");
      p.textContent = f.reason;
      const ref = document.createElement("p");
      ref.textContent = `Artifact: ${f.artifact} | Source: ${f.source}`;
      el.append(title, p, ref);
      return el;
    }),
  );
  $("#thread").replaceChildren(
    ...state.jobs.map((j) => {
      const el = document.createElement("article");
      el.className = "message";
      const label = document.createElement("small");
      label.textContent = `${j.status.toUpperCase()} · attempt ${j.attempts}`;
      const question = document.createElement("p");
      question.textContent = j.question;
      el.append(label, question);
      if (j.draft) {
        const p = document.createElement("p");
        p.textContent = j.draft.summary;
        el.append(p);
        for (const c of j.draft.citations) {
          const quote = document.createElement("blockquote");
          quote.textContent = `[${c.source}] ${c.quote}`;
          el.append(quote);
        }
      } else if (j.error) {
        const p = document.createElement("p");
        p.textContent = j.error;
        el.append(p);
      }
      return el;
    }),
  );
  $("#audit").replaceChildren(
    ...state.audit.map((a) => {
      const li = document.createElement("li");
      li.textContent = `${a.at} · ${a.event}`;
      return li;
    }),
  );
  const busy = state.jobs.some(
    (j) => j.status === "pending" || j.status === "running",
  );
  $("#send").disabled = busy || state.jobs.length >= 10;
  status(
    busy
      ? "Draft queued or running. Evidence persists if you close this page."
      : "Evidence loaded. AI drafts require human verification.",
  );
  return busy;
}
async function refresh() {
  if (!caseId) return;
  try {
    const state = await api();
    const busy = render(state);
    if (busy && !polling) {
      polling = true;
      setTimeout(async () => {
        polling = false;
        await refresh();
      }, 2000);
    }
  } catch (e) {
    status(e.message);
    $("#send").disabled = true;
  }
}
$("#sample").onclick = () => {
  const now = new Date().toISOString();
  $("#advisory").value =
    "SYNTHETIC ADVISORY ED-001: example-parser version 1.0.0 requires an upgrade review. This is test data, not a real vulnerability report. Exploitability is not established.";
  $("#package").value = "pkg:npm/example-parser";
  $("#versions").value = "1.0.0";
  $("#inventory").value = JSON.stringify(
    [
      {
        purl: "pkg:npm/example-parser",
        version: "1.0.0",
        artifact: "build-staging-001",
        deployment: "staging-parser",
        observedAt: now,
      },
      {
        purl: "pkg:npm/example-parser",
        version: "1.1.0",
        artifact: "build-staging-002",
        deployment: "staging-api",
        observedAt: now,
      },
    ],
    null,
    2,
  );
};
$("#intake").onsubmit = async (e) => {
  e.preventDefault();
  const button = e.submitter;
  button.disabled = true;
  try {
    const evidence = {
      advisory: $("#advisory").value,
      package: $("#package").value,
      affectedVersions: $("#versions")
        .value.split(",")
        .map((v) => v.trim()),
      inventory: JSON.parse($("#inventory").value),
    };
    caseId = crypto.randomUUID();
    await api("/evidence", evidence);
    location.hash = caseId;
    await refresh();
  } catch (error) {
    status(error.message);
  } finally {
    button.disabled = false;
  }
};
$("#chat").onsubmit = async (e) => {
  e.preventDefault();
  if (!$("#consent").checked) return;
  $("#send").disabled = true;
  try {
    await api("/chat", {
      key: crypto.randomUUID(),
      question: $("#question").value,
    });
    $("#question").value = "";
    await refresh();
  } catch (error) {
    status(error.message);
    $("#send").disabled = false;
  }
};
$("#token").onchange = refresh;
$("#new-case").onclick = () => {
  caseId = "";
  location.hash = "";
  $("#case-id").textContent = "No case loaded";
  $("#findings").replaceChildren();
  $("#thread").replaceChildren();
  $("#audit").replaceChildren();
  $("#send").disabled = true;
  status("Enter evidence to start a new case.");
};
if (caseId) status("Enter your workspace token to reopen this case.");
