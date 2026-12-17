// The ticket reports bytes of completed files, including HTTP cache hits.
// No estimate of remaining time, GPU preparation or network bandwidth.
export type RaceFile = (
  name: string,
  signal?: AbortSignal,
) => Promise<ArrayBuffer>;
export function files(
  lifetime: AbortSignal,
  progress: (bytes: number) => void,
): RaceFile {
  let bytes = 0;
  return async (name, signal) => {
    const response = await fetch("/race/" + name, {
      signal: signal ?? lifetime,
    });
    if (!response.ok) throw new Error(name + " " + response.status);
    const data = await response.arrayBuffer();
    bytes += data.byteLength;
    if (!lifetime.aborted) progress(bytes);
    return data;
  };
}
