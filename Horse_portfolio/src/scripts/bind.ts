// The performance rig mutates its bind. Retain only compressed source bytes
// between scenes so each gets its own skeleton and independently disposable maps.
const files = new Map<string, Promise<ArrayBuffer>>();

async function download(url: string, retry = true): Promise<ArrayBuffer> {
  try {
    const response = await fetch(url, { cache: retry ? "default" : "reload" });
    if (!response.ok) throw new Error(`Model request failed (${response.status}): ${url}`);
    const data = await response.arrayBuffer();
    // GLB headers include the full file length, including the header itself.
    if (data.byteLength < 12 || new DataView(data).getUint32(8, true) !== data.byteLength)
      throw new Error(`Incomplete model: ${url}`);
    return data;
  } catch (error) {
    if (!retry) throw error;
    return download(url, false);
  }
}

export function bindData(file: "mounted" | "selvedge") {
  const known = files.get(file);
  if (known) return known;
  const pending = download("/models/" + file + ".glb").catch((e) => {
    files.delete(file);
    throw e;
  });
  files.set(file, pending);
  return pending;
}
