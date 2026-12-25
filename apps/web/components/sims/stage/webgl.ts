/** Whether this browser can give three.js the WebGL 2 context it needs. */
export function hasWebGL2(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    // Browsers cap live contexts, so hand the probe's straight back.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}
