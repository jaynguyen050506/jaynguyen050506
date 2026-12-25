import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const PORT = Number(process.env.PORT || 4321);

function buildReadmeHtml(config, mode) {
  const s = (name) => `/profile/cards/${name}-${mode}.svg`;
  const projects = config.projects;
  const links = config.links;

  return `
    <div class="gh-readme gh-${mode}">
      <div class="gh-bar">
        <span class="gh-file">${config.username} / README.md</span>
        <span class="gh-pill">${mode === "dark" ? "GitHub Dark" : "GitHub Light"}</span>
      </div>
      <div class="gh-body">
        <div class="row full">
          <img src="${s("header")}" alt="${config.headerName} — ${config.role}" />
        </div>
        <div class="row full">
          <img src="${s("about")}" alt="About ${config.headerName} as git log" />
        </div>
        <div class="row full">
          <img src="${s("stack")}" alt="Tech stack" />
        </div>
        <div class="row pair">
          <img src="${s("stats")}" alt="GitHub statistics" />
          <img src="${s("languages")}" alt="Top languages" />
        </div>
        <div class="row full">
          <img src="${s("streak")}" alt="Contribution graph and streak" />
        </div>
        <div class="row full">
          <img src="${s("projects-heading")}" alt="Featured projects" />
        </div>
        <div class="row pair">
          <a href="${projects[0].url}" target="_blank" rel="noreferrer"><img src="${s("project-1")}" alt="${projects[0].name}" /></a>
          <a href="${projects[1].url}" target="_blank" rel="noreferrer"><img src="${s("project-2")}" alt="${projects[1].name}" /></a>
        </div>
        <div class="row pair">
          <a href="${projects[2].url}" target="_blank" rel="noreferrer"><img src="${s("project-3")}" alt="${projects[2].name}" /></a>
          <a href="${projects[3].url}" target="_blank" rel="noreferrer"><img src="${s("project-4")}" alt="${projects[3].name}" /></a>
        </div>
        <div class="row quad">
          ${links
            .map(
              (link) =>
                `<a href="${link.url}" target="_blank" rel="noreferrer"><img src="${s(`link-${link.id}`)}" alt="${link.label}" /></a>`
            )
            .join("")}
        </div>
        <div class="row full">
          <img src="${s("footer")}" alt="git push origin main — Everything up-to-date" />
        </div>
      </div>
    </div>
  `;
}

function buildHtml(config) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>@${config.username} — GitHub Profile README Preview</title>
  <style>
    :root {
      color-scheme: dark;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: #090b0f;
      color: #e6edf3;
      min-height: 100vh;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 12px 24px;
      background: rgba(13, 17, 23, 0.92);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid #30363d;
    }
    .toolbar h1 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.02em;
    }
    .controls {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    button {
      appearance: none;
      border: 1px solid #30363d;
      background: #161b22;
      color: #c9d1d9;
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    button.active {
      background: #e1141a;
      border-color: #ff5a5e;
      color: #ffffff;
    }
    .stage {
      display: flex;
      justify-content: center;
      gap: 28px;
      padding: 28px 20px 64px;
      flex-wrap: wrap;
      align-items: flex-start;
    }
    .gh-readme {
      width: 100%;
      max-width: 896px;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid #30363d;
    }
    .stage.both .gh-readme {
      max-width: 720px;
    }
    .gh-dark {
      background: #0d1117;
      border-color: #30363d;
      color: #e6edf3;
    }
    .gh-light {
      background: #ffffff;
      border-color: #d0d7de;
      color: #1f2328;
    }
    .gh-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 16px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      border-bottom: 1px solid inherit;
    }
    .gh-dark .gh-bar {
      background: #161b22;
      border-bottom: 1px solid #30363d;
    }
    .gh-light .gh-bar {
      background: #f6f8fa;
      border-bottom: 1px solid #d0d7de;
    }
    .gh-pill {
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      opacity: 0.85;
    }
    .gh-dark .gh-pill { background: #21262d; }
    .gh-light .gh-pill { background: #eaeef2; }
    .gh-body {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 2%;
    }
    .row.full img {
      width: 100%;
      display: block;
    }
    .row.pair > img,
    .row.pair > a {
      width: 49%;
      display: block;
    }
    .row.pair > a img {
      width: 100%;
      display: block;
    }
    .row.quad {
      gap: 2.66%;
    }
    .row.quad > a {
      width: 23%;
      display: block;
    }
    .row.quad > a img {
      width: 100%;
      display: block;
    }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="toolbar">
    <h1>@${config.username} — GitHub README Preview (896px GitHub width)</h1>
    <div class="controls">
      <button id="btn-both" class="active">Side by side</button>
      <button id="btn-dark">Dark only</button>
      <button id="btn-light">Light only</button>
      <button id="btn-reload">Replay animations</button>
    </div>
  </div>
  <main id="stage" class="stage both">
    <div id="panel-dark">${buildReadmeHtml(config, "dark")}</div>
    <div id="panel-light">${buildReadmeHtml(config, "light")}</div>
  </main>
  <script>
    const stage = document.getElementById("stage");
    const dark = document.getElementById("panel-dark");
    const light = document.getElementById("panel-light");
    const btns = {
      both: document.getElementById("btn-both"),
      dark: document.getElementById("btn-dark"),
      light: document.getElementById("btn-light"),
    };
    function setMode(m) {
      Object.entries(btns).forEach(([k, el]) => el.classList.toggle("active", k === m));
      stage.classList.toggle("both", m === "both");
      dark.classList.toggle("hidden", m === "light");
      light.classList.toggle("hidden", m === "dark");
    }
    btns.both.onclick = () => setMode("both");
    btns.dark.onclick = () => setMode("dark");
    btns.light.onclick = () => setMode("light");
    document.getElementById("btn-reload").onclick = () => {
      const ts = Date.now();
      document.querySelectorAll("img").forEach((img) => {
        const base = img.src.split("?")[0];
        img.src = base + "?t=" + ts;
      });
    };
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
    if (urlPath === "/" || urlPath === "/index.html") {
      const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(buildHtml(config));
      return;
    }

    if (urlPath.startsWith("/profile/cards/") && urlPath.endsWith(".svg")) {
      const safeName = path.basename(urlPath);
      const filePath = path.join(ROOT, "profile", "cards", safeName);
      const content = await fs.readFile(filePath, "utf8");
      res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "no-store" });
      res.end(content);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(String(err));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Profile preview running at http://127.0.0.1:${PORT}`);
});
