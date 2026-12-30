import { Poller } from "./polling.js";
const $ = (s) => document.querySelector(s);
let caseId = location.hash.slice(1);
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
  let result;
  try {
    result = await response.json();
  } catch {
    throw Object.assign(Error("Invalid server response"), {
      status: response.status >= 500 ? response.status : 503,
    });
  }
  if (!response.ok)
    throw Object.assign(Error(result.error || "Request failed"), {
      status: response.status,
      retryAfter: Number(response.headers.get("Retry-After") || 0) * 1000,
    });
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
      if (j.draftStale || j.legacyDraft) {
        const warning = document.createElement("strong");
        warning.textContent =
          "STALE DRAFT — findings changed or old schema. Request a new handoff before using this.";
        el.append(warning);
      }
      if (j.draft) {
        const at = document.createElement("small");
        at.textContent = `Findings snapshot: ${j.draftedAt || "unknown"}`;
        el.append(at);
        for (const claim of j.draft.claims || []) {
          const p = document.createElement("p");
          p.textContent = claim.text;
          el.append(p);
          for (const citation of claim.citations) {
            const quote = document.createElement("blockquote");
            quote.textContent = `[${citation.source}] ${citation.quote}`;
            el.append(quote);
          }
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
      li.textContent = `${a.at} · ${a.event}${a.code ? " (" + a.code + ")" : ""}`;
      return li;
    }),
  );
  const busy = state.jobs.some(
    (j) => j.status === "pending" || j.status === "running",
  );
  $("#send").disabled = busy || state.jobs.length >= 10;
  status(
    busy
      ? "Draft queued or running. Polling will recover from temporary failures."
      : "Evidence loaded. Each claim needs human verification.",
  );
  return busy;
}
const poller = new Poller(
  () => api(),
  render,
  (error, retry, delay) => {
    status(
      `${error.message}${retry ? " — retrying in " + Math.ceil(delay / 1000) + "s" : ""}`,
    );
    $("#send").disabled = true;
  },
);
function setInventory(value) {
  if (!Array.isArray(value))
    throw Error("inventory: upload a JSON array or complete evidence object");
  $("#inventory").value = JSON.stringify(value, null, 2);
}
$("#inventory-file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 48000) throw Error("inventory file: maximum size is 48 KB");
    let value;
    try {
      value = JSON.parse(await file.text());
    } catch {
      throw Error("inventory file: malformed JSON");
    }
    if (Array.isArray(value)) setInventory(value);
    else {
      setInventory(value.inventory);
      if (typeof value.advisory === "string")
        $("#advisory").value = value.advisory;
      if (typeof value.package === "string")
        $("#package").value = value.package;
      if (Array.isArray(value.affectedVersions))
        $("#versions").value = value.affectedVersions.join(", ");
    }
    status("File loaded locally. Review it before creating a case.");
  } catch (error) {
    $("#inventory").value = "";
    status(error.message);
  }
};
$("#sample").onclick = () => {
  const now = new Date().toISOString();
  $("#advisory").value =
    "SYNTHETIC ADVISORY ED-001: example-parser version 1.0.0 requires an upgrade review. This is test data, not a real vulnerability report. Exploitability is not established.";
  $("#package").value = "pkg:npm/example-parser";
  $("#versions").value = "1.0.0";
  setInventory([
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
  ]);
};
$("#intake").onsubmit = async (e) => {
  e.preventDefault();
  const button = e.submitter;
  button.disabled = true;
  poller.stop();
  const previous = caseId;
  try {
    if (!$("#inventory").value)
      throw Error("inventory: upload a JSON file or load the example");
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
    poller.start();
  } catch (error) {
    caseId = previous;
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
    poller.start();
  } catch (error) {
    status(error.message);
    $("#send").disabled = false;
  }
};
$("#token").onchange = () => {
  if (caseId) poller.start();
};
$("#new-case").onclick = () => {
  poller.stop();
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
