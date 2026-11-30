/**
 * BreadcrumbList JSON-LD built from the same array the page renders as its
 * visible breadcrumb trail, so the structured data cannot drift from the UI.
 * Hrefs must be site-relative paths starting with "/".
 */
export function buildBreadcrumbSchema(breadcrumbs, siteUrl = "https://laravelcompany.com") {
  if (!Array.isArray(breadcrumbs) || breadcrumbs.length === 0) return null;
  const base = siteUrl.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbs.map((crumb, index) => {
      if (!crumb || !crumb.label || typeof crumb.href !== "string" || !crumb.href.startsWith("/")) {
        throw new Error(`Invalid breadcrumb at position ${index + 1}`);
      }
      return {
        "@type": "ListItem",
        position: index + 1,
        name: crumb.label,
        item: `${base}${crumb.href}`,
      };
    }),
  };
}
