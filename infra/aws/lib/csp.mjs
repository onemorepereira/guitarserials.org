// Content-Security-Policy directives for the CloudFront response headers
// policy (site-stack.ts joins them with '; ').
//
// TRANSITIONAL (implementation step 1 of doc/seo-refresh): fonts are allowed
// both from the site itself and from Google, so the web can switch to
// self-hosted fonts without breaking. Step 11 drops the Google hosts once the
// self-hosted web is live (see infra/aws/README.md, "Deploy order").
export const CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];
