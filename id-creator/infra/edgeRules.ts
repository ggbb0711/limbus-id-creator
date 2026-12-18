const PROBE_DIRECTORIES = [
    '/wp-admin', '/wp-content', '/wp-includes', '/wp-json', '/.git', '/phpmyadmin', '/vendor', '/cgi-bin',
]
const PROBE_FILES = ['/wp-login.php', '/xmlrpc.php', '/.env']
const IMAGE_DIRECTORIES = ['/Images/', '/creator/Images/']

interface EdgeRulesOptions {
    assetUrl: string
    notFoundHtml: string
}

export function buildViewerRequestRules({ assetUrl, notFoundHtml }: EdgeRulesOptions): string {
    return `{
  const uri = event.request.uri;
  const isProbe = ${JSON.stringify(PROBE_FILES)}.includes(uri)
    || ${JSON.stringify(PROBE_DIRECTORIES)}.some(path => uri === path || uri.startsWith(path + "/"));
  if (isProbe) {
    return {
      statusCode: 404,
      statusDescription: "Not Found",
      headers: {
        "content-type": { value: "text/html; charset=utf-8" },
        "cache-control": { value: "public, max-age=86400" },
      },
      body: { encoding: "text", data: ${JSON.stringify(notFoundHtml)} },
    };
  }
  const assetUrl = ${JSON.stringify(assetUrl.replace(/\/+$/, ''))};
  const imageDirectory = ${JSON.stringify(IMAGE_DIRECTORIES)}.find(path => uri.startsWith(path));
  if (assetUrl && imageDirectory) {
    return {
      statusCode: 301,
      statusDescription: "Moved Permanently",
      headers: { location: { value: assetUrl + "/Images/" + uri.slice(imageDirectory.length) } },
    };
  }
}`
}
