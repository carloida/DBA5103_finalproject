# SF Bike Share Redistribution: Project Reference

**Repository:** `carloida/DBA5103_finalproject`

**Reference date:** 6 December 2026

**Course:** DBA5103 Operations Research and Analytics
**Final report:** [DBA5103_Final_Report_FINAL.docx](DBA5103_Final_Report_FINAL.docx)

## Current decision

The research pipeline is a frozen, internally consistent release for the submitted 14-day retrospective study. Its saved inputs, result tables, exact transfer plans, route checks and manifests reconcile with the report's headline numbers.

It is **not yet a production pipeline or a live dispatch application**. Before building a front end, treat the first version as a read-only results explorer over the published artifacts. Do not present the model as a live optimizer, verified cash-profit calculator or operational truck-routing system.

The local Git branch was synchronized with GitHub on 6 December 2026. `main` and `origin/main` both pointed to commit `e241a02d3ccb04e34b51789d08ce1dfdbe176a18` before this reference and the final report were added.

## Project question

The project asks:

> Given estimated station-level demand over time, how many bikes should be moved, between which stations and in which hours to improve service and modeled operating contribution, subject to station and truck limits?

The work compares three policies under the same demand, starting inventory, station capacities and cost assumptions:

1. **No rebalancing:** no staff moves are allowed.
2. **Occupancy rule:** bikes move from relatively full stations to relatively empty nearby stations without looking ahead.
3. **Optimized:** a daily mixed-integer program uses the full day's estimated demand and chooses value-directed transfers.

The optimized policy is a retrospective perfect-information benchmark. Its advantage over the occupancy rule includes better information and planning, not only a better objective.

## Study scope and data

The source is Ben Hamner's public SF Bay Area Bike Share dataset: 669,959 trips, 70 stations and approximately 72 million station-status snapshots from August 2013 to August 2015.

The fixed pilot uses:

- 34 San Francisco stations open by 29 August 2013;
- 9 February to 19 April 2015, or 70 days;
- 57,120 station-hour rows;
- 9 February to 5 April for demand-rate training;
- 6 to 19 April for retrospective validation and policy evaluation;
- 55,179 member and 7,064 casual pickups in the selected station-hours.

The raw source CSVs and local DuckDB database are intentionally excluded from GitHub. Published inputs contain the scoped observations, demand estimates, station data, distances, parameters and saved result tables needed to inspect the study.

## End-to-end pipeline

```text
Raw trips, status, stations and weather
        |
        v
Audited 34-station, 70-day observed inputs
        |
        +--> Historical-rate demand estimate (base)
        +--> Hybrid demand estimate (sensitivity)
        +--> Observed trips only (lower-demand comparison)
        |
        v
Daily Stage 1 policy evaluation and allocation MILP
        |
        +--> No rebalancing
        +--> Occupancy rule
        +--> Optimized transfers
        |
        v
Independent replay, sensitivity experiments and conditional Stage 2 route checks
        |
        v
Report tables, figures, exact plans and audit manifests
```

### Observed-data preparation

- Pickups use trip start times; returns use trip end times.
- A station-status state is carried only to the next snapshot when the gap is positive and no more than 90 seconds.
- Longer gaps are unknown, not empty or full.
- Snapshots with both zero bikes and zero free docks are treated as ambiguous.
- Intervals are split at hour boundaries to calculate valid, empty and full exposure.
- Weather is joined by city-level location and date.
- Opening inventory uses the **latest preceding snapshot first**, then accepts it only if its state is valid and no more than 90 seconds old. There is no fallback to an older valid snapshot.

### Demand estimation

Completed trips are served requests, not total attempted demand. Missed demand is estimated only during no-bike or no-dock episodes.

- **Historical base:** training-period rates by station, clock hour, weekday/weekend and rider type, with documented pooling when support is limited.
- **Hybrid sensitivity:** the preceding 30-minute rate for the first hour of an episode when there is enough support, then the historical rate.
- **Observed comparison:** no missed-demand correction; this is a lower-demand comparison, not a third estimator.
- Trips served during an outage are subtracted once before the remaining missed demand is allocated across affected hours.
- Validation hides fully observed windows. It tests reconstruction of observable trips, not actual unserved-demand ground truth.

Across all 70 days, the historical case adds 2,330.775 pickups and 688.136 returns; the hybrid adds 4,346.924 pickups and 1,326.521 returns.

### Optimization model

The Stage 1 model is a daily time-expanded mixed-integer linear program solved with SciPy/HiGHS.

- Transfers and truck activation are integer decisions.
- Expected inventory and served demand can be fractional because estimated demand is fractional.
- The transfer graph uses the five nearest directed destinations per station, or 170 arcs.
- Transfers occur before pickups; fixed returns occur after pickups in each hour.
- One truck is available with a 15-bike hourly throughput assumption.
- Stage 1 uses a USD60 truck-day charge, USD1 per moved bike and USD0.30/km divided by an assumed 15-bike average load.
- Member and casual trip values are USD0.88 and USD4.50 allocations of pass revenue, not marginal cash receipts.
- The base failed-return penalty is USD0.88.
- Each date is an independent scenario that restarts from observed midnight stock.
- There is no required end-of-day stock target in the base case.
- Attempted returns are not linked to accepted pickups, and a failed return leaves the modeled network.

### Route checks

Stage 2 checks the fixed transfers as pickup-and-delivery jobs. It tests precedence, truck capacity, estimated travel, handling and setup time. It is conditional evidence, not a complete operational certificate.

The exact optimized plans contain 766 moved bikes in 288 transfer instructions. All 133 active hours on nine active days pass the one-minute-setup check. With two minutes of setup, 29 hours on three days are uncertified. The checks omit depot legs, worker shifts, parking delays and minute-by-minute customer competition for inventory.

## Verified base results

The following totals were recomputed from the published CSVs during the 6 December review.

| Measure, 6-19 April 2015 | No rebalancing | Occupancy rule | Optimized |
| --- | ---: | ---: | ---: |
| Unmet pickups | 1,647 | 1,187 | 899 |
| Failed returns | 1,336 | 1,050 | 668 |
| Bikes moved | 0 | 1,736 | 766 |
| Truck-days charged | 0 | 14 | 9 |
| Modeled contribution, USD | 14,034 | 12,287 | 14,236 |
| Change from no rebalancing, USD | - | -1,747 | +202 |

The optimized plan serves about 749 additional pickups and avoids about 668 failed returns relative to no rebalancing. It reduces unmet pickups by about 45% and failed returns by about 50%.

These are Stage 1 modeled results. Repricing the exact optimized routes with detailed proxy vehicle and labour inputs produces a USD2,400 productive-activity route cost and changes the incremental result to approximately **-USD879**. Paid-span costing changes it to approximately **-USD4,192**. The study therefore supports a service-allocation result, not a claim of verified cash profit.

## Final-report consistency review

The final Word report is cohesive and its main tables, figures and headline numbers agree with the saved result files. Microsoft Word reports 35 pages and 9,101 words. Its three embedded figures are legible and agree with the corresponding data. Artifact-integrity checks found no hash mismatches across the 13-file handoff, 187 exact-plan source files, two derived audit files and six exact-plan inputs.

Five small wording corrections remain advisable before treating the report text as fully signed off:

1. **Section 3.1:** replace "last valid snapshot before midnight" with "latest preceding snapshot, accepted only if valid and no more than 90 seconds old." The code does not search farther back for an older valid snapshot.
2. **Sections 4.7 and 7.3:** replace the statement that "most" failed-return riders dock nearby with wording that the neighbour-return excess is consistent with possible diversion. The 86% figure is an aggregate descriptive ratio, not identified rider behavior.
3. **Section 6.4:** avoid saying the break-even penalty *lies* between USD0.50 and USD0.65. The saved finite-gap incumbents change sign between those tested values, but USD0.50 is worse than the feasible no-rebalancing solution, so an exact threshold is not established.
4. **Section 4.6:** describe the `0.001 x redistribution cost` term as a small weighted cost preference, not a strict tie-breaker.
5. **Section 7.2:** use "detailed proxy route costs" rather than "realistic route costs." The costs are sourced benchmarks and assumptions, not observed operator expenses.

These are interpretation edits. They do not require new data, a model re-run or changes to the published numerical results.

## Is the pipeline final?

| Intended use | Status | Meaning |
| --- | --- | --- |
| Reproduce and audit the submitted research results | Final/frozen | Published inputs, outputs, exact plans and hashes are internally consistent. |
| Rebuild the saved demand and model results | Code complete, environment repair needed | The entry point exists, but the current local `.venv` points to a removed Python 3.12 installation. |
| Read-only interactive results dashboard | Ready to begin | Use the frozen CSV/GZIP/JSON artifacts; do not rerun optimization in the browser. |
| User-adjustable scenario optimizer | Not final | Needs a stable API, validated parameter ranges, job handling and clear separation of Stage 1 and route costs. |
| Live operational dispatch | Not ready | Requires forecasts, rolling inventory, linked trips/returns, depot and shift constraints, actual costs and field validation. |

## Recommended first front end

Build a read-only dashboard first. This preserves the frozen research release and gives the team a usable demonstration without implying live-operational capability.

Suggested pages:

1. **Overview:** scope, policy definitions and base KPI cards.
2. **Daily comparison:** unmet pickups, failed returns, bikes moved and contribution by date and policy.
3. **Demand scenarios:** historical, hybrid and observed-only comparisons.
4. **Sensitivity:** failed-return penalty, redistribution budget, Stage 1 cost and route-cost scenarios.
5. **Stations and hours:** station map and station-hour demand/availability filters.
6. **Methods and limitations:** assumptions, model flow, audit status and what the results do not prove.

Start with one of these approaches:

- **Streamlit:** fastest course-project dashboard; Python-only and easy to point at the saved artifacts.
- **React/Next.js plus FastAPI:** better for a polished product-style interface, but requires an API contract and more deployment work.

For either approach, keep the UI's default language precise:

- say "modeled contribution," not "profit";
- say "estimated demand," not "actual demand";
- label historical as the base, hybrid as sensitivity and observed trips as the lower-demand comparison;
- keep Stage 1 cost results separate from detailed route-cost repricing;
- call route feasibility conditional;
- disclose that the optimized policy has perfect information.

### Front-end source files

Use these small, stable tables for the initial dashboard:

- `output/sf_bikeshare/optimization_14days_2026-11-22/historical_daily_policy_comparison.csv`
- `output/sf_bikeshare/optimization_14days_2026-11-22/hybrid_daily_policy_comparison.csv`
- `output/sf_bikeshare/optimization_14days_2026-11-22/observed_daily_policy_comparison.csv`
- `output/sf_bikeshare/extra_experiments_2026-11-22/penalty_sensitivity.csv`
- `output/sf_bikeshare/extra_experiments_2026-11-22/lost_trip_budget.csv`
- `output/sf_bikeshare/optimization_14days_2026-11-22/exact_plan_route_costs.csv`
- `output/sf_bikeshare/model_inputs_v3/station.csv`
- `output/sf_bikeshare/model_inputs_v3/station_hour_observed.csv.gz`
- `output/sf_bikeshare/demand_estimation_cases_2026-11-22/historical_demand_station_hour.csv.gz`
- `output/sf_bikeshare/demand_estimation_cases_2026-11-22/estimated_demand_station_hour_hybrid.csv.gz`

Do not make the browser depend on the raw 2 GB source files or the local DuckDB database.

## Repository map

| Path | Purpose |
| --- | --- |
| `README.md` | Repository overview and public entry point |
| `PROJECT_REFERENCE.md` | This consolidated handoff for people and coding assistants |
| `DBA5103_Final_Report_FINAL.docx` | Final team report |
| `sites/sf-bike-redistribution-dashboard/` | React results dashboard and embedded research-paper reader |
| `docs/SF_Bikeshare_Project_Pipeline_Report.md` | Canonical detailed pipeline and assumptions |
| `docs/FINAL_REPORT_V2_REVIEW_2026-11-22.md` | Earlier report audit and correction history |
| `docs/PIPELINE_END_TO_END_REVIEW_2026-11-22.md` | End-to-end method review |
| `sf_bikeshare/run_project_pipeline.py` | Safe verification/rebuild entry point |
| `sf_bikeshare/build_demand_minute.py` | Historical and hybrid demand producer |
| `sf_bikeshare/hj_optimization_model.py` | Main allocation model |
| `sf_bikeshare/hj_policy_routing.py` | Policy replay and conditional route checks |
| `sf_bikeshare/check_exact_report_routing.py` | Exact-plan replay and certificate validation |
| `output/sf_bikeshare/model_inputs_v3/` | Frozen observed model inputs |
| `output/sf_bikeshare/demand_estimation_cases_2026-11-22/` | Published demand cases |
| `output/sf_bikeshare/optimization_14days_2026-11-22/` | Published policy and exact-route results |
| `output/sf_bikeshare/extra_experiments_2026-11-22/` | Penalty, budget and diversion experiments |

## Environment and verification

The intended verification command is:

```powershell
python -m pip install -r requirements-integration.txt
python sf_bikeshare/run_project_pipeline.py
```

The default command verifies supplied files and results. It does not rerun experiments or overwrite the published output folders.

The current `.venv` is not usable because its launcher references a Python 3.12 installation that is no longer present. Install Python 3.12 and create a new environment, preferably without deleting the old one until the new environment passes verification:

```powershell
py -3.12 -m venv .venv312
& ./.venv312/Scripts/python.exe -m pip install -r requirements-integration.txt
& ./.venv312/Scripts/python.exe sf_bikeshare/run_project_pipeline.py
& ./.venv312/Scripts/python.exe sf_bikeshare/check_exact_report_routing.py
```

Only use rebuild flags with a new or empty destination under `tmp/`. Never point a rebuild at the published output tree.

## Handoff to Codex, Gemini or Antigravity

Give a coding assistant this instruction before asking it to change the project:

> Read `PROJECT_REFERENCE.md`, `README.md` and `docs/SF_Bikeshare_Project_Pipeline_Report.md` before editing. Treat historical demand as the base, hybrid as sensitivity and observed trips as a lower-demand comparison. Preserve the published output tree and exact-plan hashes. Use a new `tmp/` destination for experiments. Do not call modeled contribution cash profit or describe the route checks as full operational feasibility. Run the default pipeline verification after code changes when Python is available.

When implementing the front end, also require the assistant to document every chart's source file, filters, aggregation and unit. This prevents the UI from silently mixing Stage 1 and route-cost results or historical and hybrid demand cases.

## Change-control checklist

Before merging a future change:

- confirm the branch is current with `origin/main`;
- preserve raw-data exclusions in `.gitignore`;
- do not overwrite frozen result artifacts during exploratory runs;
- run the default pipeline verification and exact-route check;
- reconcile any new UI KPI against the source CSV;
- label scenario, demand case, units and evaluation dates;
- update this reference when assumptions, canonical paths or headline results change;
- keep the final report and repository README consistent with the same claims.
