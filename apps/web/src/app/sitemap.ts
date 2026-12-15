import type { MetadataRoute } from "next";

const base = "https://kestrel.markets";
const pages = [
  "",
  "assets",
  "account-types",
  "deposits",
  "education",
  "tournaments",
  "affiliate",
  "help",
  "about",
  "contact",
  "terms",
  "privacy",
  "risk",
  "aml",
  "login",
  "signup",
  "forgot-password",
  "reset-password",
  "verify-email",
  "account",
  "account/settings",
  "account/security",
  "account/sessions",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];
  for (const lng of ["en", "ar"]) {
    for (const page of pages) {
      entries.push({
        url: `${base}/${lng}/${page}`,
        lastModified: new Date(),
        changeFrequency: page === "" ? "weekly" : "monthly",
        priority: page === "" ? 1 : 0.6,
      });
    }
  }
  return entries;
}