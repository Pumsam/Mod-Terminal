// Shared local-asset resolution.
//
// Electron can display `file://` images directly, but Tauri's WebKitGTK
// webview blocks local file subresources from the `tauri://localhost` origin.
// The Node sidecar exposes `asset:data` for exactly that case: it returns a
// `data:` URL for cached images so icons work identically on Linux/Windows.

export async function displayAssetUrl(bridge, local) {
  if (!local) return '';
  if (String(local).startsWith('file:') && bridge && typeof bridge.assetData === 'function') {
    try {
      const data = await bridge.assetData(local);
      if (data) return data;
    } catch (_) { /* fall back to the original URL */ }
  }
  return local;
}
