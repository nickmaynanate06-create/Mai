const $ = (id) => document.getElementById(id);

const KEYS = {
  reports: "mai.reports.v2",
  memory: "mai.memory.v2",
  api: "mai.api.v1",
};

let paused = false;
let busy = false;

const load = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};

const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

let reports = load(KEYS.reports, []);
let memories = load(KEYS.memory, []);

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c])
  );
}

/** Prefer stored API origin; otherwise same-origin (empty → relative /research). */
function endpoint() {
  const stored = (localStorage.getItem(KEYS.api) || "").trim().replace(/\/$/, "");
  if (stored) return stored;
  return ""; // same-origin
}

function setApiBase(url) {
  const clean = String(url || "").trim().replace(/\/$/, "");
  if (clean) localStorage.setItem(KEYS.api, clean);
  else localStorage.removeItem(KEYS.api);
}

function setState(s, active = false) {
  const state = $("state");
  const dot = $("dot");
  if (state) state.textContent = s;
  if (dot) dot.classList.toggle("active", active);
}

function renderVault() {
  const count = $("memoryCount");
  const vault = $("vault");
  const memEl = $("memories");
  if (count) count.textContent = reports.length + " saved reports";

  if (vault) {
    vault.innerHTML = reports.length
      ? reports
          .map(
            (r, i) =>
              `<article class="vaultitem">
                <button class="openreport" data-open="\( {i}"> \){esc(r.goal)}</button>
                <small>${esc(r.savedAt || "Saved on this device")}</small>
              </article>`
          )
          .join("")
      : '<p class="muted">Your saved research reports will appear here.</p>';
  }

  if (memEl) {
    memEl.innerHTML = memories.length
      ? memories
          .map(
            (m, i) =>
              `<div class="memoryitem">
                <span>${esc(m)}</span>
                <button class="x" data-memory="${i}" type="button">×</button>
              </div>`
          )
          .join("")
      : '<p class="muted">No personal notes saved.</p>';
  }
}

function renderReport(r) {
  const report = $("report");
  const body = $("reportBody");
  if (!report || !body) return;

  report.classList.remove("hidden");

  const queriesHtml = (r.queries || [])
    .map(
      (q) =>
        `<div>✓ \( {esc(q.query)} <small> \){esc(String(q.results ?? 0))} results</small></div>`
    )
    .join("");

  const findingsHtml =
    (r.findings || [])
      .map((x) => `<p class="finding">${esc(x)}</p>`)
      .join("") || '<p class="muted">No findings returned.</p>';

  const sourcesHtml =
    (r.sources || [])
      .map(
        (x) =>
          `<article class="source">
            <a href="\( {esc(x.url)}" target="_blank" rel="noopener"> \){esc(x.title)}</a>
            <p>${esc(x.snippet)}</p>
            <small>${esc(x.source)}</small>
          </article>`
      )
      .join("") || '<p class="muted">No sources available.</p>';

  const limitationsHtml = (r.limitations || [])
    .map((x) => `<li>${esc(x)}</li>`)
    .join("");

  body.innerHTML = `
    <h2>${esc(r.goal)}</h2>
    <p>${esc(r.summary || "Research finished.")}</p>
    <div class="querylist">
      <b>Searches performed</b>
      ${queriesHtml}
    </div>
    <h3>Findings to investigate</h3>
    ${findingsHtml}
    <h3>Sources</h3>
    ${sourcesHtml}
    <h3>Limitations</h3>
    <ul>${limitationsHtml}</ul>
    <button id="saveReport" type="button">Save report to this device</button>
  `;

  const saveBtn = $("saveReport");
  if (saveBtn) {
    saveBtn.onclick = () => {
      reports.unshift({ ...r, savedAt: new Date().toLocaleString() });
      reports = reports.slice(0, 30);
      save(KEYS.reports, reports);
      renderVault();
      setState("Report saved locally");
    };
  }
}

async function run() {
  if (busy || paused) return;

  const goalEl = $("goal");
  const researchBtn = $("research");
  if (!goalEl) return;

  const goal = goalEl.value.trim();
  if (goal.length < 5) {
    goalEl.focus();
    return;
  }

  busy = true;
  if (researchBtn) researchBtn.disabled = true;
  setState("Researching public sources…", true);

  const report = $("report");
  const body = $("reportBody");
  if (report) report.classList.remove("hidden");
  if (body) {
    body.innerHTML =
      '<p class="muted">MAI is running up to three searches and collecting source leads. Keep this page open.</p>';
  }

  try {
    const base = endpoint();
    const url = (base || "") + "/research";

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goal }),
    });

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const errBody = await res.json();
        if (errBody && (errBody.detail || errBody.message)) {
          detail = errBody.detail || errBody.message;
        }
      } catch {
        /* non-JSON error page */
      }
      throw new Error(detail);
    }

    const data = await res.json();
    renderReport(data);
    setState(
      data.status === "completed"
        ? "Research mission completed"
        : "Research partially completed"
    );
  } catch (e) {
    if (body) {
      body.innerHTML = `
        <p class="error">${esc(e.message || "Unknown error")}</p>
        <p class="muted">
          Check that the MAI API is deployed and reachable.
          If the API is on a different host, set its HTTPS origin in localStorage under
          <code>mai.api.v1</code> (or clear it to use same-origin).
        </p>
      `;
    }
    setState("Research service unavailable");
  } finally {
    busy = false;
    if (researchBtn) researchBtn.disabled = false;
  }
}

function wireEvents() {
  const research = $("research");
  const pause = $("pause");
  const saveGoal = $("saveGoal");
  const addMemory = $("addMemory");
  const clear = $("clear");
  const vault = $("vault");
  const memories = $("memories");

  if (research) research.onclick = run;

  if (pause) {
    pause.onclick = () => {
      paused = !paused;
      pause.textContent = paused ? "Resume" : "Pause";
      setState(
        paused ? "Paused — new missions blocked" : "Ready for a mission"
      );
    };
  }

  if (saveGoal) {
    saveGoal.onclick = () => {
      const v = ($("goal")?.value || "").trim();
      if (!v) return;
      memories.unshift("Mission: " + v);
      save(KEYS.memory, memories);
      renderVault();
      setState("Mission saved to local memory");
    };
  }

  if (addMemory) {
    addMemory.onclick = () => {
      const input = $("memoryInput");
      const v = (input?.value || "").trim();
      if (!v) return;
      memories.unshift(v);
      memories = memories.slice(0, 100);
      save(KEYS.memory, memories);
      if (input) input.value = "";
      renderVault();
    };
  }

  if (clear) {
    clear.onclick = () => {
      if (confirm("Delete all saved reports from this device?")) {
        reports = [];
        save(KEYS.reports, reports);
        renderVault();
      }
    };
  }

  if (vault) {
    vault.addEventListener("click", (e) => {
      const b = e.target.closest("[data-open]");
      if (!b) return;
      const idx = Number(b.dataset.open);
      if (Number.isFinite(idx) && reports[idx]) renderReport(reports[idx]);
    });
  }

  if (memories) {
    memories.addEventListener("click", (e) => {
      const b = e.target.closest("[data-memory]");
      if (!b) return;
      const idx = Number(b.dataset.memory);
      if (!Number.isFinite(idx)) return;
      memories.splice(idx, 1);
      save(KEYS.memory, memories);
      renderVault();
    });
  }
}

// Boot
wireEvents();
renderVault();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

// Optional: expose for console / future UI
window.MAI = { endpoint, setApiBase, KEYS };