// Rendering quality. "Lite" is used on touch devices (phones, iPads), where hundreds of 3D-transformed
// faces with offset shadows and blur filters overwhelm the GPU and make Safari flicker.
// Lite keeps the same geometry, colours and outlines; it drops the riso offset shadow on 3D faces,
// the blur on floor shadows, and pauses the cat animations while the 3D view is moving.
// Override with ?quality=full or ?quality=lite (remembered on this device).
function detect() {
  if (typeof window === 'undefined') return false;
  try {
    const q = new URLSearchParams(window.location.search).get('quality');
    if (q === 'full' || q === 'lite') localStorage.setItem('cs-quality', q);
    const saved = q || localStorage.getItem('cs-quality');
    if (saved === 'full') return false;
    if (saved === 'lite') return true;
  } catch { /* storage blocked */ }
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  return !!(coarse || navigator.maxTouchPoints > 1);
}
export const LITE = detect();
if (typeof document !== 'undefined') document.documentElement.classList.toggle('cs-lite', LITE);
