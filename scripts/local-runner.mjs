import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const mode = process.argv[2] === "start" ? "start" : "dev";
const HTTP_PORT = Number(process.env.PORT || 3000);
const HTTPS_PORT = Number(process.env.LOCAL_HTTPS_PORT || 3443);
const CERT_DIR = path.join(process.cwd(), ".certs");
const KEY_PATH = path.join(CERT_DIR, "local.key");
const CERT_PATH = path.join(CERT_DIR, "local.crt");
const IPS_PATH = path.join(CERT_DIR, "ips.txt");
const OPENSSL_CNF_PATH = path.join(CERT_DIR, "openssl.cnf");

function getLanIpv4Addresses() {
  const interfaces = os.networkInterfaces();
  const seen = new Set();
  const ips = [];

  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family !== "IPv4" || info.internal) continue;
      if (seen.has(info.address)) continue;
      seen.add(info.address);
      ips.push(info.address);
    }
  }

  ips.sort((a, b) => {
    const prio = (ip) => {
      if (ip.startsWith("192.168.")) return 0;
      if (ip.startsWith("10.")) return 1;
      if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return 2;
      return 3;
    };
    return prio(a) - prio(b);
  });

  return ips;
}

function ensureLocalCertificate(lanIps) {
  fs.mkdirSync(CERT_DIR, { recursive: true });
  const ipFingerprint = [...lanIps].sort().join(",");
  const existingFingerprint = fs.existsSync(IPS_PATH)
    ? fs.readFileSync(IPS_PATH, "utf8").trim()
    : "";

  if (
    fs.existsSync(KEY_PATH) &&
    fs.existsSync(CERT_PATH) &&
    existingFingerprint === ipFingerprint
  ) {
    return {
      key: fs.readFileSync(KEY_PATH),
      cert: fs.readFileSync(CERT_PATH),
    };
  }

  const sanEntries = ["DNS:localhost", "IP:127.0.0.1"];
  for (const ip of lanIps) {
    sanEntries.push(`IP:${ip}`);
  }

  const opensslConfig = `[req]
distinguished_name = req_distinguished_name
x509_extensions = v3_req
prompt = no

[req_distinguished_name]
CN = KasirQu Local POS

[v3_req]
subjectAltName = ${sanEntries.join(", ")}
basicConstraints = CA:FALSE
keyUsage = digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
`;

  fs.writeFileSync(OPENSSL_CNF_PATH, opensslConfig, "utf8");

  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      KEY_PATH,
      "-out",
      CERT_PATH,
      "-days",
      "365",
      "-extensions",
      "v3_req",
      "-config",
      OPENSSL_CNF_PATH,
    ],
    { stdio: "pipe" }
  );

  fs.writeFileSync(IPS_PATH, ipFingerprint, "utf8");

  return {
    key: fs.readFileSync(KEY_PATH),
    cert: fs.readFileSync(CERT_PATH),
  };
}

function startHttpsProxy(tlsOptions) {
  const server = https.createServer(tlsOptions, (req, res) => {
    const headers = { ...req.headers };
    headers["x-forwarded-proto"] = "https";
    headers["x-forwarded-host"] = req.headers.host || "";
    headers["x-forwarded-for"] = req.socket.remoteAddress || "";

    const proxyReq = http.request(
      {
        hostname: "127.0.0.1",
        port: HTTP_PORT,
        path: req.url || "/",
        method: req.method || "GET",
        headers,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
        proxyRes.pipe(res, { end: true });
      }
    );

    proxyReq.on("error", (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
      }
      res.end(`Server lokal belum siap: ${err.message}`);
    });

    req.on("aborted", () => {
      proxyReq.destroy();
    });

    req.pipe(proxyReq, { end: true });
  });

  server.on("upgrade", (req, clientSocket, head) => {
    const upstreamSocket = net.connect(HTTP_PORT, "127.0.0.1", () => {
      const headerLines = [`${req.method || "GET"} ${req.url || "/"} HTTP/${req.httpVersion || "1.1"}`];
      const rawHeaders = req.rawHeaders || [];
      let hasXfp = false;
      let hasXfh = false;

      for (let i = 0; i < rawHeaders.length; i += 2) {
        const key = rawHeaders[i];
        const value = rawHeaders[i + 1];
        const lower = key.toLowerCase();
        if (lower === "x-forwarded-proto") hasXfp = true;
        if (lower === "x-forwarded-host") hasXfh = true;
        headerLines.push(`${key}: ${value}`);
      }

      if (!hasXfp) headerLines.push("X-Forwarded-Proto: https");
      if (!hasXfh && req.headers.host) {
        headerLines.push(`X-Forwarded-Host: ${req.headers.host}`);
      }

      upstreamSocket.write(`${headerLines.join("\r\n")}\r\n\r\n`);
      if (head && head.length > 0) {
        upstreamSocket.write(head);
      }
      upstreamSocket.pipe(clientSocket);
      clientSocket.pipe(upstreamSocket);
    });

    upstreamSocket.on("error", () => {
      clientSocket.destroy();
    });
    clientSocket.on("error", () => {
      upstreamSocket.destroy();
    });
  });

  server.listen(HTTPS_PORT, "0.0.0.0");
  return server;
}

const lanIps = getLanIpv4Addresses();
const primaryLanIp = lanIps[0] || "localhost";

const nextBin = path.join(
  process.cwd(),
  "node_modules",
  ".bin",
  process.platform === "win32" ? "next.cmd" : "next"
);

const nextChild = spawn(
  nextBin,
  [mode, "-H", "0.0.0.0", "-p", String(HTTP_PORT)],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: String(HTTP_PORT),
      LOCAL_HTTPS_PORT: String(HTTPS_PORT),
    },
    shell: process.platform === "win32",
  }
);

let httpsServer = null;
try {
  const tlsOptions = ensureLocalCertificate(lanIps);
  httpsServer = startHttpsProxy(tlsOptions);
  httpsServer.on("listening", () => {
    console.log("");
    console.log("  KasirQu Local POS Proxy aktif:");
    console.log(`  - HTTP  Local:  http://localhost:${HTTP_PORT}`);
    console.log(
      `  - HTTPS HP:     https://${primaryLanIp}:${HTTPS_PORT}  (untuk iPhone & Samsung Scanner)`
    );
    console.log("");
  });
  httpsServer.on("error", (err) => {
    console.warn(`  [local-runner] Gagal memulai HTTPS proxy di port ${HTTPS_PORT}: ${err.message}`);
  });
} catch (err) {
  console.warn(
    `  [local-runner] Gagal membuat sertifikat TLS lokal (${err instanceof Error ? err.message : String(err)}). Server HTTP tetap berjalan.`
  );
}

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  if (httpsServer) {
    httpsServer.close();
  }
  if (!nextChild.killed) {
    nextChild.kill(signal);
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

nextChild.on("exit", (code) => {
  if (httpsServer) {
    httpsServer.close();
  }
  process.exit(code ?? 0);
});
