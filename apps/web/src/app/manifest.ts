import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kestrel Markets",
    short_name: "Kestrel",
    description:
      "Simulation-first markets, sportsbook and casino platform with a unified wallet, double-entry ledger and provably-fair games. No real money.",
    start_url: "/en/",
    scope: "/",
    display: "standalone",
    background_color: "#0A0E17",
    theme_color: "#0A0E17",
    orientation: "portrait-primary",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Markets", url: "/en/assets" },
      { name: "Wallet", url: "/en/account/wallet" },
    ],
  };
}