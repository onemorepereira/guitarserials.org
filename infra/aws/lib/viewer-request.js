// CloudFront Function (runtime cloudfront-js-2.0), viewer-request event.
// CloudFront calls `handler` by name: do not rename it.
//
// 1. www.<anything> -> one 301 to the hard-coded apex, with the trailing slash
//    already added for extensionless paths (never a double hop) and the query
//    kept. The apex is hard-coded, so no part of the Host header reaches
//    Location (no open redirect).
// 2. Extensionless path without a trailing slash -> 301 to the slash form,
//    query kept. The slash form is the canonical URL.
// 3. /folder/ -> /folder/index.html, because S3 behind OAC can't resolve index
//    documents on its own.
//
// Query values are passed through unchanged, on the assumption that CloudFront
// hands them to the function still percent-encoded (re-encoding would then
// double-encode). AWS's event-structure doc doesn't say either way; the live
// check after deploy is `curl -I 'https://www.guitarserials.org/brands/gibson/?s=A%20B'`.

const APEX = 'https://guitarserials.org';
const REDIRECT_CACHE_CONTROL = 'public, max-age=604800';

function queryString(querystring) {
  const pairs = [];
  const keys = Object.keys(querystring || {});
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const param = querystring[key];
    if (param.multiValue && param.multiValue.length > 0) {
      for (let j = 0; j < param.multiValue.length; j++) {
        pairs.push(`${key}=${param.multiValue[j].value}`);
      }
    } else {
      pairs.push(`${key}=${param.value}`);
    }
  }
  return pairs.length > 0 ? `?${pairs.join('&')}` : '';
}

function redirect(location) {
  return {
    statusCode: 301,
    statusDescription: 'Moved Permanently',
    headers: {
      location: { value: location },
      'cache-control': { value: REDIRECT_CACHE_CONTROL },
    },
  };
}

function handler(event) {
  const req = event.request;
  const uri = req.uri;
  const host = req.headers.host ? req.headers.host.value.toLowerCase() : '';
  const needsSlash = !uri.endsWith('/') && uri.indexOf('.') < 0;
  const target = needsSlash ? `${uri}/` : uri;

  if (host.startsWith('www.')) {
    return redirect(APEX + target + queryString(req.querystring));
  }
  if (needsSlash) {
    return redirect(target + queryString(req.querystring));
  }
  if (uri.endsWith('/')) {
    req.uri = `${uri}index.html`;
  }
  return req;
}
