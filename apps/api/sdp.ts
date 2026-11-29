const SDP_ORIGIN = "https://api-devnet.solana.com";

export type SdpStatus = "unconfigured" | "verified" | "unavailable";

export function makeSdpCheck(
  config: { key?: string; projectId?: string },
  request: typeof fetch = fetch,
): () => Promise<SdpStatus> {
  const { key, projectId } = config;
  if (!key || !projectId) return async () => "unconfigured";
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(projectId)) return async () => "unavailable";

  async function read(path: string) {
    const response = await request(new URL(path, SDP_ORIGIN), {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error("SDP request unavailable");
    const payload = await response.json() as { data?: unknown };
    return payload?.data;
  }

  return async () => {
    try {
      const base = `/v1/projects/${projectId}`;
      const project = await read(base);
      if (typeof project !== "object" || !project || !("id" in project) || project.id !== projectId) {
        return "unavailable";
      }
      const availability = await read(`${base}/provider-availability`);
      return availability && typeof availability === "object" ? "verified" : "unavailable";
    } catch {
      return "unavailable";
    }
  };
}
