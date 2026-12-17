// The performance rig mutates its bind. Retain only compressed source bytes
// between scenes so each gets its own skeleton and independently disposable maps.
const files = new Map<string, Promise<ArrayBuffer>>();
export function bindData(file: "mounted" | "selvedge") {
  const known = files.get(file);
  if (known) return known;
  const pending = fetch("/models/" + file + ".glb")
    .then((response) => {
      if (!response.ok) throw new Error("Unable to load " + file);
      return response.arrayBuffer();
    })
    .catch((e) => {
      files.delete(file);
      throw e;
    });
  files.set(file, pending);
  return pending;
}
