// Content-Security-Policy directives for the CloudFront response headers
// policy (site-stack.ts joins them with '; ').
//
// FINAL (implementation step 11 of doc/seo-refresh): fonts are self-hosted, so
// no Google hosts are allowed. Deploy this only after the self-hosted web is
// live; to roll the web back, first redeploy the transitional commit (see
// infra/aws/README.md, "Deploy order").
export const CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];
