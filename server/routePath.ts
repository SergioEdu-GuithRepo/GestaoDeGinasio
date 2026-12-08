export function resolveApiPathname(fullUrl: URL): string {
  const rawPath = fullUrl.pathname.replace(/\/+$/, "") || "/";
  if (rawPath === "/api/index" || rawPath === "/api") {
    const rewritten = fullUrl.searchParams.get("__route")?.replace(/^\/+/, "").replace(/\/+$/, "");
    if (rewritten) {
      return `/api/${rewritten}`;
    }
  }
  return rawPath;
}
