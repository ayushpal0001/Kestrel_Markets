import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/account/", "/en/account/", "/ar/account/"],
      },
    ],
    sitemap: "https://kestrel.markets/sitemap.xml",
  };
}