/** Encode one route segment and each query value independently. */
export function condominioHref(
  slug: string,
  user?: string,
  perfil?: string,
  subpath = "",
): string {
  const path = `/${encodeURIComponent(slug)}${subpath}`;
  const params = new URLSearchParams();
  if (user !== undefined) params.set("user", user);
  if (perfil !== undefined) params.set("perfil", perfil);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

/** Escape text before inserting it into manually assembled HTML. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}
