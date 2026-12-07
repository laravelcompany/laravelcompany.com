/**
 * Site-wide Pages middleware.
 *
 * 1. Legacy /docs/{{version}}/<slug> URLs: the imported Laravel docs used an
 *    upstream version placeholder, and those literal URLs still get crawled
 *    (GA4/GSC 404 reports). 301 to the unversioned page; the markdown-side
 *    rewrite lives in src/utils/remarkDocLinks.mjs.
 * 2. Trailing-slash canonicalization: Cloudflare Pages serves /x and /x/ as
 *    the same asset without redirecting, which splits analytics and link
 *    equity. 301 extension-less GET/HEAD URLs to the trailing-slash form.
 *    Skipped for /api/ (function routes) and /books/ (dynamic function
 *    parses the exact pathname).
 * 3. Section fallbacks: expired jobs, removed prompts files and dropped blog
 *    slugs 301 to the section listing. This cannot be a _redirects splat:
 *    Pages splats take precedence over static assets and /x/* matches /x/
 *    itself, so a splat loops on its own section index. Redirect only after
 *    the origin answered 404, so live pages are never touched.
 * 4. Legacy-site fallbacks (GSC 2026-11-26, ~3k URLs from the pre-rebuild
 *    VoIP/Android/tutorials site still crawled from old links): whole dead
 *    sections 301 to the closest live section after the origin answers 404.
 *    Root-level legacy slugs cannot be pattern-matched here, so those live
 *    as explicit rules in public/_redirects.
 * 5. Legacy sections removed in the rebuild (GSC 2026-12-07 export, validation
 *    failed again 2026-12-01): more dead namespaces 301 to the closest live
 *    section after the origin answers 404 (FALLBACK_MAP entries).
 * 6. Legacy root-level slugs (LEGACY_ROOT_EXACT / LEGACY_ROOT_PREFIXES):
 *    single-segment paths only, matched after the 404 so live pages win.
 */
const VERSION_PREFIX = /^\/docs\/(?:\{\{version\}\}|%7B%7Bversion%7D%7D)(\/.*)?$/i;
const NUMERIC_DOCS_VERSION = /^\/docs\/\d+\.x(\/.*)?$/i;
const FALLBACK_MAP = [
    [/^\/jobs\/.+/i, "/jobs/"],
    [/^\/prompts\/.+/i, "/prompts/"],
    [/^\/books\/.+/i, "/books/"],
    [/^\/blog\/.+/i, "/blog/"],
    [
        /^\/(?:guides|tutorials|tech-blog|articles|learn|learning|learning-center|resources|tag|tags|category|categories|series|android|android-development|blackberry|bower|developers|development|events|ios-development|\d{4}|blogs|tech-blogs|tech-tutorials|technical-blog|advanced-tutorials|android-app-development|blog-categories|courses|learning-paths|topics|tutorial|whitepapers|forums|general|guide|post|posts|gitbook|it-infrastructure|telecom|telephony|tips|vb-net|windows-phone-development|collections|integrations|sdk|support|directory|feature|ategories|changelog|ios)(?:\/.*)?$/i,
        "/blog/",
    ],
    [
        /^\/(?:magento|magento-2-development|magento-2-extensions|magento-extensions|extensions)(?:\/.*)?$/i,
        "/magento-agency-london/",
    ],
    [/^\/(?:documentation|framework|knowledge-base)(?:\/.*)?$/i, "/docs/"],
    [/^\/packages(?:\/.*)?$/i, "/open-source/"],
    [
        /^\/(?:developer-resources|development-resources|learning-resources|tools)(?:\/.*)?$/i,
        "/resources/",
    ],
    [/^\/faq\/.+/i, "/faq/"],
    [/^\/shop\/.+/i, "/shop/"],
    [/^\/docs\/.+/i, "/docs/"],
    [/^\/magento-development\/.+/i, "/magento-agency-london/"],
    [/^\/our-services(?:\/.*)?$/i, "/services/"],
    [/^\/solutions\/.+/i, "/solutions/"],
    [/^\/services\/.+/i, "/services/"],
    [/^\/products\/.+/i, "/products/"],
    [/^\/partners\/.+/i, "/partners/"],
];

// Legacy root-level slugs from the pre-rebuild site (GSC 2026-12-07 export,
// validation failed again 2026-12-01): single-segment paths matched only
// after the origin answered 404, so any future live page with the same slug
// always wins. Exact slugs first, then the legacy keyword families that
// cover the long tail of tutorial/article URLs. Legacy app endpoints
// (/admin, /console, /signup, /confirm, /api) and junk paths stay real 404s.
const LEGACY_ROOT_EXACT = new Map([
        ["/consulting", "/laravel-consulting/"],
        ["/api-development", "/laravel-api-development/"],
        ["/api-services", "/laravel-api-development/"],
        ["/migrating-to-laravel", "/laravel-migration-services/"],
        ["/legacy-system-migration", "/laravel-migration-services/"],
        ["/optimization", "/laravel-performance-optimization/"],
        ["/extension-manager", "/open-source/"],
        ["/hosting", "/laravel-aws-deployment-services/"],
        ["/managed-hosting", "/laravel-aws-deployment-services/"],
        ["/authentication", "/blog/"],
        ["/newsletter", "/blog/"],
        ["/our-project-structures", "/blog/"],
        ["/package-management", "/blog/"],
        ["/projects.html", "/blog/"],
        ["/ansible-best-practices", "/blog/"],
        ["/bigcommerce-development", "/blog/"],
        ["/clockwork", "/blog/"],
        ["/codeigniter-development", "/blog/"],
        ["/designing-an-sms-service", "/blog/"],
        ["/docker-development", "/blog/"],
        ["/drupal-8-theming-guide", "/blog/"],
        ["/drupal-development-services", "/blog/"],
        ["/drupal-performance-optimization-tips", "/blog/"],
        ["/identity-server-wso2-tutorials", "/blog/"],
        ["/mobicents-media-server-guide", "/blog/"],
        ["/oms-schema-validator", "/blog/"],
        ["/prestashop-development", "/blog/"],
        ["/uwp-development", "/blog/"],
        ["/vbnet-sms-gateway-configurations", "/blog/"],
        ["/blackberry-mobile-app-development.[", "/blog/"],
        ["/blackberry-software-development.[", "/blog/"],
]);

const LEGACY_ROOT_PREFIXES = [
    [
        /^\/(?:magento|amasty|one-step-checkout-magento|optimize-magento|understanding-magento|updating-magento)[\w.-]*\/?$/i,
        "/magento-agency-london/",
    ],
    [
        /^\/(?:advanced|amazon-sns|android|applescript|arduino|asp-net|asp|asterisk|a2billing|at-commands|audio-processing|aws|azure|best-practices|bitbucket|blackberry|bloggit|building|c-development|c-socket|cellular|celery|clickatell|cloud-deployment|connect-raspberry|cpp|crm-integration|csharp|delphi|deploying|developer-tips|development-environment|development-guides|django|embedded-systems|environment-variables|error-logging|esp32|exporting-data|facebook-integration|fastsms|firebase|fluter-app|fortumo|freeswitch|genymotion|git|gitlab|gsm|gsmcomm|guide-to|how-to|iam|identity-management|integrating|intellij|interacts-with|intervention|ionic|ios|iphone|ipad|java|kamailio|laravel|learning|linphone|location-based|mac-vm|macos|mastering|matlab|messaging|mobile|monolog|mysql|nativescript|naudio|nexmo|node|ocs|odoo|opal|opensips|optimizing|parse-support|passport|pbx|philippines-sms|phonegap|php|project-management|pusher|python|qt|quickblox|r-blog|raspberry|react|real-time|restcomm|ringcentral|rtp|rtpengine|rxtx|scalability|sendgrid|serial-communication|signal-processing|sim900|sip|skypekit|smpp|sms|smslib|sofia|software-testing|ssh|telegram|telephony|telecom|telecommunication|titinum|tools-for|turn-server|twilio|ucma|udp-sockets|understanding|using|vbnet|vb-net|version-control|visual-studio|voice-calling|vonage|voip|webrtc|websocket|websockets|windows|windows-iot|working|wso2|xamarin|xcode)[\w.-]*\/?$/i,
        "/blog/",
    ],
];

export function redirectFor(pathname, search = "") {
  const versionMatch = VERSION_PREFIX.exec(pathname);
  if (versionMatch) {
    const rest = (versionMatch[1] || "/").replace(/\/+$/, "");
    return `/docs${rest}/`;
  }
  const numericVersionMatch = NUMERIC_DOCS_VERSION.exec(pathname);
  if (numericVersionMatch) {
    const rest = (numericVersionMatch[1] || "/").replace(/\/+$/, "");
    return `/docs${rest}/`;
  }
  const lastSegment = pathname.split("/").pop() || "";
  if (
    pathname !== "/" &&
    !pathname.endsWith("/") &&
    !pathname.startsWith("/api/") &&
    !pathname.startsWith("/books/") &&
    !lastSegment.includes(".")
  ) {
    return `${pathname}/`;
  }
  return null;
}

// /blog/<n>/ is a paginated archive page. When n is out of range the origin
// 404s; that must stay a real 404 rather than a redirect to /blog/ (soft-404).
const BLOG_ARCHIVE_PAGE = /^\/blog\/\d+\/?$/;

export function sectionFallbackFor(pathname) {
  if (BLOG_ARCHIVE_PAGE.test(pathname)) return null;
  for (const [pattern, target] of FALLBACK_MAP) {
    if (pattern.test(pathname)) return target;
  }
  const single = pathname.replace(/\/+$/, "");
  if (!single.slice(1).includes("/")) {
    const exact = LEGACY_ROOT_EXACT.get(single);
    if (exact) return exact;
    for (const [pattern, target] of LEGACY_ROOT_PREFIXES) {
      if (pattern.test(pathname)) return target;
    }
  }
  return null;
}

export async function onRequest(context) {
  const { request } = context;
  if (request.method === "GET" || request.method === "HEAD") {
    const url = new URL(request.url);
    const target = redirectFor(url.pathname, url.search);
    if (target) {
      return Response.redirect(new URL(target + url.search, url).toString(), 301);
    }
    const response = await context.next();
    const fallback = sectionFallbackFor(url.pathname);
    if (response.status === 404 && fallback) {
      return Response.redirect(new URL(fallback + url.search, url).toString(), 301);
    }
    return response;
  }
  return context.next();
}
