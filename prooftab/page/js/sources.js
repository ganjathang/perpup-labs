// Which "See the source" link may be shown. The page's pins name the sources; this only decides whether a
// target is fit to link: marked public, on GitHub, and pinned to a commit or a version tag, never a branch.
const PINNED = /^\/[\w.-]+\/[\w.-]+\/(?:(?:blob|tree|commit)\/[0-9a-f]{40}|(?:blob|tree|releases\/tag)\/v\d+\.\d+\.\d+(?:-rc\d+)?)(?:\/|$)/;

export function linkable(link) {
  if (link?.public !== true || typeof link.url !== "string") return false;
  let url;
  try { url = new URL(link.url); } catch { return false; }
  return url.protocol === "https:" && url.host === "github.com" && !url.username && PINNED.test(url.pathname);
}

/** `Lean 4.36.0`, `nanoda_lib 7aa17cf`: the short name of a pinned GitHub address. */
export function linkName(address) {
  const at = new URL(address).pathname.split("/").filter(Boolean);
  const pinned = at[2] === "releases" ? at[4] : at[3];
  if (at[1] === "lean4" && /^v\d/.test(pinned)) return `Lean ${pinned.slice(1)}`;
  return `${at[1]} ${/^[0-9a-f]{40}$/.test(pinned) ? pinned.slice(0, 7) : pinned}`;
}
