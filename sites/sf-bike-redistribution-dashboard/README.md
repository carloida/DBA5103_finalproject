# SF Bike Share Redistribution Dashboard

Minimalist React dashboard for the DBA5103 San Francisco bike-share redistribution study.

## Run locally

```powershell
npm.cmd install
npm.cmd run dev
```

Build the static production site with `npm.cmd run build`.

## Data contract

The dashboard reads frozen CSV copies from `public/data/`. Their canonical sources are the verified files under the main project's `output/sf_bikeshare/` directory. Historical demand is the default base case; hybrid demand is a sensitivity case; observed trips are a lower-demand comparison.

The complete research paper is presented through `public/report/` as a toolbar-minimized PDF reading view so that equations, tables, figures and page layout remain faithful to the submitted Word report. The interface provides no download action. As with any document delivered to a web browser, this is a presentation control rather than a guarantee that a technically capable visitor cannot save the underlying response.

The UI intentionally uses the terms **modeled contribution**, **estimated demand**, and **conditional route feasibility**. It must not be presented as a live optimizer, operational dispatch system, or verified cash-profit calculator.
