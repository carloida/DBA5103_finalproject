import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const siteDirectory = path.resolve(scriptDirectory, "..");
const reportDirectory = path.join(siteDirectory, "public", "report");
const reportPdf = path.join(reportDirectory, "research-paper.pdf");

await fs.access(reportPdf);

const reportHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, noarchive" />
    <meta name="theme-color" content="#081d33" />
    <title>Detailed Report | SF Bike Share Redistribution</title>
    <link rel="stylesheet" href="./report.css" />
  </head>
  <body>
    <header class="reader-bar">
      <div class="reader-bar-inner">
        <a href="../" aria-label="Return to the dashboard">SF Bike Share dashboard</a>
        <span>Detailed research report</span>
      </div>
    </header>
    <main class="report-shell">
      <div class="reader-context">
        <strong>Submitted research paper</strong>
        <span>35 pages · DBA5103 Operations Research and Analytics · Group 7</span>
      </div>
      <object
        class="pdf-reader"
        data="./research-paper.pdf#toolbar=0&navpanes=0&scrollbar=1&view=FitH"
        type="application/pdf"
        aria-label="Detailed SF Bike Share redistribution research paper"
      >
        <div class="reader-fallback">
          <h1>Report preview unavailable</h1>
          <p>This browser cannot display the embedded research paper. Open this page in a current version of Chrome, Edge, Firefox or Safari.</p>
        </div>
      </object>
    </main>
  </body>
</html>`;

await fs.writeFile(path.join(reportDirectory, "index.html"), reportHtml, "utf8");
console.log("Prepared the PDF report reader.");
