import os from "node:os";
import type { NextConfig } from "next";

function getLanIpv4Addresses(): string[] {
  const interfaces = os.networkInterfaces();
  const ips = new Set<string>();

  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === "IPv4" && !info.internal) {
        ips.add(info.address);
      }
    }
  }

  return Array.from(ips);
}

const lanIps = getLanIpv4Addresses();

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: [
    "localhost",
    "127.0.0.1",
    "*.local",
    "192.168.*.*",
    "10.*.*.*",
    "172.16.*.*",
    ...lanIps,
  ],
};

export default nextConfig;
