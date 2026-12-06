import { useEffect, useMemo, useRef, useState } from "react";

const SCENARIOS = {
  historical: {
    label: "Historical estimate",
    short: "Base case",
    file: "historical_daily_policy_comparison.csv",
    description: "Comparable station, hour, day-type and rider observations supply missed-demand rates.",
  },
  hybrid: {
    label: "Hybrid estimate",
    short: "Sensitivity",
    file: "hybrid_daily_policy_comparison.csv",
    description: "Recent 30-minute activity is used when supported, then the historical rate takes over.",
  },
  observed: {
    label: "Observed trips only",
    short: "Lower-demand view",
    file: "observed_daily_policy_comparison.csv",
    description: "Only completed trips are counted; no correction is added for requests lost during outages.",
  },
};

const NUMBER_FIELDS = [
  "demand_pickups",
  "served_pickups",
  "unmet_pickups",
  "attempted_returns",
  "failed_returns",
  "bikes_moved",
  "transfer_instructions",
  "trucks_charged",
  "trip_value_usd",
  "movement_cost_usd",
  "fixed_cost_usd",
  "return_failure_penalty_usd",
  "model_contribution_usd",
  "increment_vs_baseline_usd",
];

const METRIC_SETS = {
  service: [
    ["Unmet pickups", "unmet_pickups", "requests"],
    ["Failed returns", "failed_returns", "returns"],
    ["Trips served", "served_pickups", "trips"],
  ],
  operations: [
    ["Bikes moved", "bikes_moved", "bikes"],
    ["Transfer instructions", "transfer_instructions", "moves"],
    ["Truck-days charged", "trucks_charged", "days"],
  ],
  value: [
    ["Modeled contribution", "model_contribution_usd", "USD"],
    ["Trip value served", "trip_value_usd", "USD"],
    ["Movement cost", "movement_cost_usd", "USD"],
  ],
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell);
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }

  const [headers, ...body] = rows;
  return body.map((values) =>
    Object.fromEntries(headers.map((header, index) => [header.trim(), values[index]?.trim() ?? ""])),
  );
}

function normalizeRows(rows) {
  return rows.map((row) => {
    const normalized = { ...row };
    NUMBER_FIELDS.forEach((field) => {
      normalized[field] = Number(row[field] || 0);
    });
    return normalized;
  });
}

function aggregate(rows) {
  const total = {};
  NUMBER_FIELDS.forEach((field) => {
    total[field] = rows.reduce((sum, row) => sum + Number(row[field] || 0), 0);
  });
  return total;
}

function formatNumber(value, digits = 0) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value || 0);
}

function formatMoney(value) {
  const rounded = Math.round(value || 0);
  return `${rounded < 0 ? "−" : ""}$${formatNumber(Math.abs(rounded))}`;
}

function formatDate(date) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(
    new Date(`${date}T00:00:00`),
  );
}

function percentChange(before, after, lowerIsBetter = true) {
  if (!before) return 0;
  return ((lowerIsBetter ? before - after : after - before) / before) * 100;
}

function ArrowMark() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className="arrow-mark">
      <path d="M8 20h21M23 12l8 8-8 8" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function NarrativeCard({ eyebrow, title, children, stat }) {
  return (
    <article className="narrative-card">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h3>{title}</h3>
        <p>{children}</p>
      </div>
      <p className="card-stat">{stat}</p>
    </article>
  );
}

function MetricRow({ label, value, unit, dark = false }) {
  const display = unit === "USD" ? formatMoney(value) : formatNumber(value);
  return (
    <div className={`metric-row ${dark ? "metric-row-dark" : ""}`}>
      <span>{label}</span>
      <strong>{display}</strong>
      <small>{unit}</small>
    </div>
  );
}

function ComparisonPanel({ kind, title, subtitle, data, metrics }) {
  const optimized = kind === "optimized";
  return (
    <article className={`comparison-panel ${optimized ? "optimized" : "baseline"}`}>
      <div className="panel-head">
        <div>
          <p className="eyebrow">{optimized ? "Model applied" : "Starting point"}</p>
          <h3>{title}</h3>
        </div>
        <span className="panel-badge">{optimized ? "Optimized" : "No rebalancing"}</span>
      </div>
      <p className="panel-subtitle">{subtitle}</p>
      <div className="metric-list">
        {metrics.map(([label, key, unit]) => (
          <MetricRow key={key} label={label} value={data[key]} unit={unit} dark={optimized} />
        ))}
      </div>
    </article>
  );
}

function TrendChart({ rows, metric, selectedDate, onSelectDate }) {
  const dates = [...new Set(rows.map((row) => row.date))].sort();
  const baseline = dates.map((date) => rows.find((row) => row.date === date && row.policy === "no_rebalancing")?.[metric] || 0);
  const optimized = dates.map((date) => rows.find((row) => row.date === date && row.policy === "optimized")?.[metric] || 0);
  const values = [...baseline, ...optimized];
  const max = Math.max(...values, 1);
  const width = 760;
  const height = 250;
  const pad = { top: 18, right: 20, bottom: 38, left: 48 };
  const x = (index) => pad.left + (index / Math.max(dates.length - 1, 1)) * (width - pad.left - pad.right);
  const y = (value) => pad.top + (1 - value / max) * (height - pad.top - pad.bottom);
  const path = (series) => series.map((value, index) => `${index ? "L" : "M"}${x(index)},${y(value)}`).join(" ");
  const selectedIndex = dates.indexOf(selectedDate);

  return (
    <div className="trend-wrap">
      <div className="chart-legend" aria-hidden="true">
        <span><i className="legend-line baseline-line" />No rebalancing</span>
        <span><i className="legend-line optimized-line" />Optimized</span>
      </div>
      <svg className="trend-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily comparison chart">
        {[0, 0.5, 1].map((fraction) => (
          <g key={fraction}>
            <line x1={pad.left} x2={width - pad.right} y1={y(max * fraction)} y2={y(max * fraction)} className="grid-line" />
            <text x={pad.left - 10} y={y(max * fraction) + 4} textAnchor="end" className="axis-label">
              {formatNumber(max * fraction)}
            </text>
          </g>
        ))}
        {selectedIndex >= 0 && (
          <rect x={x(selectedIndex) - 13} y={pad.top} width="26" height={height - pad.top - pad.bottom} rx="8" className="selection-band" />
        )}
        <path d={path(baseline)} className="chart-path baseline-path" />
        <path d={path(optimized)} className="chart-path optimized-path" />
        {dates.map((date, index) => (
          <g key={date} className="chart-hit" onClick={() => onSelectDate(date)} role="button" tabIndex="0" aria-label={`Show ${formatDate(date)}`} onKeyDown={(event) => event.key === "Enter" && onSelectDate(date)}>
            <circle cx={x(index)} cy={y(baseline[index])} r="4" className="baseline-dot" />
            <circle cx={x(index)} cy={y(optimized[index])} r="4" className="optimized-dot" />
            <rect x={x(index) - 15} y={pad.top} width="30" height={height - pad.top - pad.bottom} fill="transparent" />
            {(index === 0 || index === dates.length - 1 || index === Math.floor(dates.length / 2)) && (
              <text x={x(index)} y={height - 12} textAnchor="middle" className="axis-label">{formatDate(date)}</text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

function App() {
  const [datasets, setDatasets] = useState({});
  const [scenario, setScenario] = useState("historical");
  const [period, setPeriod] = useState("total");
  const [selectedDate, setSelectedDate] = useState("2015-04-06");
  const [metricGroup, setMetricGroup] = useState("service");
  const [trendMetric, setTrendMetric] = useState("unmet_pickups");
  const [error, setError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const reportCloseButton = useRef(null);

  useEffect(() => {
    Promise.all(
      Object.entries(SCENARIOS).map(async ([key, config]) => {
        const response = await fetch(`./data/${config.file}`);
        if (!response.ok) throw new Error(`Unable to load ${config.file}`);
        return [key, normalizeRows(parseCsv(await response.text()))];
      }),
    )
      .then((entries) => setDatasets(Object.fromEntries(entries)))
      .catch((loadError) => setError(loadError.message));
  }, []);

  useEffect(() => {
    if (!reportOpen) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    reportCloseButton.current?.focus();

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setReportOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
      previousFocus?.focus?.();
    };
  }, [reportOpen]);

  const rows = datasets[scenario] || [];
  const dates = useMemo(() => [...new Set(rows.map((row) => row.date))].sort(), [rows]);
  const dataFor = (policy) => {
    const policyRows = rows.filter((row) => row.policy === policy && (period === "total" || row.date === selectedDate));
    return aggregate(policyRows);
  };
  const baseline = dataFor("no_rebalancing");
  const optimized = dataFor("optimized");
  const avoidedPickups = baseline.unmet_pickups - optimized.unmet_pickups;
  const avoidedReturns = baseline.failed_returns - optimized.failed_returns;
  const contributionDelta = optimized.model_contribution_usd - baseline.model_contribution_usd;
  const currentPeriod = period === "total" ? "6–19 April 2015" : formatDate(selectedDate);

  const selectDate = (date) => {
    setSelectedDate(date);
    setPeriod("day");
  };

  return (
    <div className="app-shell">
      <div className="report-callout">
        <div className="report-callout-inner">
          <p><strong>Looking for the complete analysis?</strong> Read the detailed report for the full method, assumptions, results and limitations.</p>
          <button type="button" onClick={() => setReportOpen(true)}>Read the detailed report</button>
        </div>
      </div>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="SF Bike Share study home">
          <span className="brand-mark">SF</span>
          <span>Bike redistribution study</span>
        </a>
        <nav aria-label="Primary navigation">
          <a href="#approach">Approach</a>
          <a href="#dashboard">Comparison</a>
          <a href="#impact">Value</a>
        </nav>
      </header>

      <main id="top">
        <section className="hero section-shell">
          <div className="hero-copy">
            <p className="eyebrow hero-eyebrow"><span />DBA5103 · Operations Research</p>
            <h1>Evaluating bike redistribution in San Francisco</h1>
            <p className="hero-lead">
              This project compares no rebalancing with an optimized redistribution policy across 34 San Francisco stations. It estimates where and when bikes should be moved to reduce unmet pickups and failed returns, subject to station, truck and cost assumptions.
            </p>
            <div className="hero-actions">
              <a className="primary-button" href="#dashboard">Review the policy comparison</a>
              <a className="text-link" href="#approach">Read the method</a>
            </div>
          </div>
          <aside className="hero-note" aria-label="Study scope">
            <div className="scope-heading">
              <p className="eyebrow">Study scope</p>
              <h2>Retrospective policy evaluation</h2>
            </div>
            <div className="scope-metrics">
              <div><strong>34</strong><span>stations</span></div>
              <div><strong>14</strong><span>evaluation days</span></div>
              <div><strong>3</strong><span>policies compared</span></div>
            </div>
            <p className="scope-note">Historical demand is the base case. Results are modeled outcomes for 6–19 April 2015, not live dispatch forecasts.</p>
          </aside>
        </section>

        <section id="approach" className="section-shell approach-section">
          <div className="section-heading">
            <p className="eyebrow">Analytical approach</p>
            <h2>How the analysis was developed.</h2>
            <p>The project follows a documented sequence from station-hour data preparation to demand estimation, optimization and policy comparison.</p>
          </div>
          <div className="narrative-grid">
            <NarrativeCard eyebrow="The data" title="Prepare the station-hour data" stat="57,120 station-hours">
              Trips, station status and weather were aligned by station and hour. Empty and full exposure indicates where completed trips may understate attempted demand.
            </NarrativeCard>
            <NarrativeCard eyebrow="The model" title="Formulate the redistribution problem" stat="Daily mixed-integer model">
              The model chooses transfers before each hour's trips, balancing service value, station capacity, truck throughput and redistribution cost.
            </NarrativeCard>
            <NarrativeCard eyebrow="The evaluation" title="Compare the policy outcomes" stat="766 bikes moved">
              No rebalancing, an occupancy rule and the optimized policy are evaluated using the same demand, opening inventory, capacities and cost assumptions.
            </NarrativeCard>
          </div>
        </section>

        <section id="dashboard" className="dashboard-section">
          <div className="section-shell">
            <div className="dashboard-title-row">
              <div>
                <p className="eyebrow">Interactive policy comparison</p>
                <h2>Policy results under common assumptions.</h2>
              </div>
              <p>Same demand, starting inventory, station capacities and economic assumptions.</p>
            </div>

            <div className="control-bar" aria-label="Dashboard controls">
              <label>
                <span>Demand view</span>
                <select value={scenario} onChange={(event) => setScenario(event.target.value)}>
                  {Object.entries(SCENARIOS).map(([key, config]) => <option value={key} key={key}>{config.label}</option>)}
                </select>
              </label>
              <div className="control-divider" />
              <div className="period-control">
                <span>Period</span>
                <div className="segmented">
                  <button className={period === "total" ? "active" : ""} onClick={() => setPeriod("total")}>14-day total</button>
                  <button className={period === "day" ? "active" : ""} onClick={() => setPeriod("day")}>Single day</button>
                </div>
              </div>
              {period === "day" && (
                <label>
                  <span>Date</span>
                  <select value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)}>
                    {dates.map((date) => <option value={date} key={date}>{formatDate(date)}</option>)}
                  </select>
                </label>
              )}
              <div className="control-context">
                <strong>{SCENARIOS[scenario].short}</strong>
                <span>{currentPeriod}</span>
              </div>
            </div>

            <p className="scenario-description">{SCENARIOS[scenario].description}</p>
            {error ? <p className="error-message">{error}</p> : null}

            <div className="metric-tabs" role="tablist" aria-label="Metric group">
              {Object.keys(METRIC_SETS).map((key) => (
                <button key={key} className={metricGroup === key ? "active" : ""} onClick={() => setMetricGroup(key)}>
                  {key === "value" ? "Modeled value" : key[0].toUpperCase() + key.slice(1)}
                </button>
              ))}
            </div>

            <div className="comparison-grid">
              <ComparisonPanel
                kind="baseline"
                title="Pre-optimized system"
                subtitle="Customer trips continue with no staff redistribution between stations."
                data={baseline}
                metrics={METRIC_SETS[metricGroup]}
              />
              <div className="change-bridge" aria-label="Change after optimization">
                <ArrowMark />
                <div>
                  <strong>{formatNumber(percentChange(baseline.unmet_pickups, optimized.unmet_pickups), 0)}%</strong>
                  <span>fewer unmet pickups</span>
                </div>
                <div>
                  <strong>{formatNumber(percentChange(baseline.failed_returns, optimized.failed_returns), 0)}%</strong>
                  <span>fewer failed returns</span>
                </div>
              </div>
              <ComparisonPanel
                kind="optimized"
                title="Value-directed system"
                subtitle="Transfers are chosen with full-day estimated demand and modeled service value."
                data={optimized}
                metrics={METRIC_SETS[metricGroup]}
              />
            </div>

            <div className="trend-card">
              <div className="trend-head">
                <div>
                  <p className="eyebrow">Daily pattern</p>
                  <h3>Daily results for the selected metric.</h3>
                </div>
                <label>
                  <span>Chart metric</span>
                  <select value={trendMetric} onChange={(event) => setTrendMetric(event.target.value)}>
                    <option value="unmet_pickups">Unmet pickups</option>
                    <option value="failed_returns">Failed returns</option>
                    <option value="served_pickups">Trips served</option>
                    <option value="model_contribution_usd">Modeled contribution</option>
                  </select>
                </label>
              </div>
              <TrendChart rows={rows} metric={trendMetric} selectedDate={period === "day" ? selectedDate : ""} onSelectDate={selectDate} />
              <p className="chart-help">Select any point to inspect that day in the comparison above.</p>
            </div>
          </div>
        </section>

        <section id="impact" className="section-shell impact-section">
          <div className="impact-card">
            <div className="impact-copy">
              <p className="eyebrow">Project contribution</p>
              <h2>A structured basis for deciding when redistribution is worthwhile.</h2>
              <p>
                The model identifies when and where a limited redistribution resource produces the greatest modeled service value. It also provides a consistent basis for comparing no rebalancing, a simple occupancy rule and optimized allocation under the same operating assumptions.
              </p>
              <div className="disclosure">
                <strong>Important interpretation</strong>
                <span>“Contribution” allocates pass revenue and proxy costs. It is not verified cash profit, and route feasibility remains conditional.</span>
              </div>
            </div>
            <div className="impact-stats">
              <div>
                <span>Additional pickups served</span>
                <strong>+{formatNumber(avoidedPickups)}</strong>
              </div>
              <div>
                <span>Failed returns avoided</span>
                <strong>−{formatNumber(avoidedReturns)}</strong>
              </div>
              <div>
                <span>Stage 1 contribution change</span>
                <strong>{formatMoney(contributionDelta)}</strong>
              </div>
              <small>Current dashboard selection · {SCENARIOS[scenario].short} · {currentPeriod}</small>
            </div>
          </div>
        </section>

        <section className="section-shell method-note">
          <div>
            <p className="eyebrow">Method at a glance</p>
            <h2>Main assumptions and limitations.</h2>
          </div>
          <div className="method-list">
            <details>
              <summary>What does the optimized policy know?</summary>
              <p>It uses the full day's estimated demand. This makes it a retrospective perfect-information benchmark, not a live forecast.</p>
            </details>
            <details>
              <summary>What constraints are represented?</summary>
              <p>Station inventory and capacity, a 15-bike hourly truck throughput, fixed returns, limited transfer arcs and modeled redistribution costs.</p>
            </details>
            <details>
              <summary>What remains outside the model?</summary>
              <p>Depot legs, full worker shifts, parking delay, minute-level customer competition, live inventory and observed operator costs.</p>
            </details>
          </div>
        </section>

        <section className="contributors-section" aria-labelledby="contributors-title">
          <div className="section-shell contributors-inner">
            <div className="contributors-heading">
              <p className="eyebrow">Contributors</p>
              <h2 id="contributors-title">Project team</h2>
              <p>The analysis, model and final report were developed collaboratively by DBA5103 Group 7.</p>
            </div>
            <div className="contributors-grid">
              <article><span>CH</span><div><h3>Chew Hong Jin</h3><p>Optimization, policy comparisons and experiments</p></div></article>
              <article><span>KJ</span><div><h3>Kim Joohee</h3><p>Mathematical formulation and model requirements</p></div></article>
              <article><span>JT</span><div><h3>Jason Tan Jia Jun</h3><p>Literature review and economic inputs</p></div></article>
              <article><span>CI</span><div><h3>Carlo Emilio Macatugob Ida</h3><p>Data preparation and consistency review</p></div></article>
              <article><span>FY</span><div><h3>Fu Yan</h3><p>Demand estimation and assumptions</p></div></article>
            </div>
          </div>
        </section>
      </main>

      {reportOpen && (
        <div className="report-modal" role="dialog" aria-modal="true" aria-labelledby="report-dialog-title">
          <div className="report-modal-panel">
            <div className="report-modal-header">
              <div>
                <p className="eyebrow">Research paper</p>
                <h2 id="report-dialog-title">Detailed project report</h2>
              </div>
              <div className="report-modal-actions">
                <a href="./report/research-paper.pdf#toolbar=0&navpanes=0&scrollbar=1&view=FitH" target="_blank" rel="noreferrer">Open in full page</a>
                <button ref={reportCloseButton} type="button" onClick={() => setReportOpen(false)} aria-label="Close report reader">Close</button>
              </div>
            </div>
            <iframe
              className="report-frame"
              src="./report/research-paper.pdf#toolbar=0&navpanes=0&scrollbar=1&view=FitH"
              title="Detailed SF Bike Share redistribution report"
              loading="eager"
            />
          </div>
          <button className="report-backdrop" type="button" onClick={() => setReportOpen(false)} aria-label="Close report reader" />
        </div>
      )}

      <footer>
        <div className="section-shell footer-inner">
          <div><strong>SF Bike Share Redistribution</strong><span>DBA5103 · Group 7</span></div>
          <p>Frozen retrospective study · 6–19 April 2015 · Historical demand shown by default</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
