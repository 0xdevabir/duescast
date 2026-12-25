import type { MetadataRoute } from "next";

/** Owner pages and accounts are private. The links themselves cannot be guessed. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/app", "/p/", "/login", "/signup"] } };
}
