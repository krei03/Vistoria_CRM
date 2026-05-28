const fs = require("fs");
const path = require("path");

const DEFAULT_API_URL = "https://delightful-reflection-production-8ebf.up.railway.app";
const projectRoot = path.join(__dirname, "..");
const publicDir = path.join(projectRoot, "public");

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function removeDirIfExists(dirPath) {
  if (fs.existsSync(dirPath)) {
    fs.rmSync(dirPath, { recursive: true, force: true });
  }
}

function copyRecursive(sourcePath, destinationPath) {
  const stats = fs.statSync(sourcePath);

  if (stats.isDirectory()) {
    ensureDir(destinationPath);

    fs.readdirSync(sourcePath).forEach((entry) => {
      copyRecursive(path.join(sourcePath, entry), path.join(destinationPath, entry));
    });
    return;
  }

  ensureDir(path.dirname(destinationPath));
  fs.copyFileSync(sourcePath, destinationPath);
}

function createRuntimeEnvContent(apiUrl) {
  return `window.__APP_CONFIG__ = window.__APP_CONFIG__ || {
  API_BASE_URL: "${String(apiUrl).trim().replace(/\\/g, "\\\\").replace(/"/g, '\\"')}",
};
`;
}

const runtimeApiUrl =
  process.env.FRONTEND_API_URL ||
  process.env.VITE_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  DEFAULT_API_URL;

const normalizedApiUrl = String(runtimeApiUrl).trim() || DEFAULT_API_URL;
const envContent = createRuntimeEnvContent(normalizedApiUrl);
const rootEnvPath = path.join(projectRoot, "env.js");
const publicEnvPath = path.join(publicDir, "env.js");

removeDirIfExists(publicDir);
ensureDir(publicDir);

fs.writeFileSync(rootEnvPath, envContent, "utf8");
fs.writeFileSync(publicEnvPath, envContent, "utf8");

copyRecursive(path.join(projectRoot, "index.html"), path.join(publicDir, "index.html"));
copyRecursive(path.join(projectRoot, "main.js"), path.join(publicDir, "main.js"));
copyRecursive(path.join(projectRoot, "src"), path.join(publicDir, "src"));

console.log(`Arquivo env.js atualizado para deploy. API_BASE_URL=${normalizedApiUrl}`);
console.log(`Build estatico gerado em: ${publicDir}`);
