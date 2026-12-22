// Full screen, mostly for phones. Android phones, iPads and computers can switch a page to full screen.
// iPhones can't do that for a web page: there the way in is a Home Screen icon, which opens the game
// without Safari's bars (see manifest.webmanifest), so the button explains how to add one.
const root = document.documentElement;
const ask = root.requestFullscreen || root.webkitRequestFullscreen;
const leave = document.exitFullscreen || document.webkitExitFullscreen;
const enabled = () => !!ask && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
const isOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
// opened from a Home Screen icon: already full screen, nothing to offer
export const installed = () => !isOn() && (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches);

export async function goFullscreen() {
  if (!enabled()) return false;
  try {
    await ask.call(root, { navigationUI: 'hide' });
    // Android can also turn the picture sideways by itself (where it can't, it simply stays as it is)
    screen.orientation?.lock?.('landscape')?.catch?.(() => {});
    return true;
  } catch { return false; }
}

export function setupFullscreen(touch) {
  const buttons = [...document.querySelectorAll('[data-fs]')], help = document.getElementById('fshelp');
  const refresh = () => {
    const on = isOn(), hide = installed() || (!enabled() && !touch());
    for (const b of buttons) {
      b.hidden = hide || (b.dataset.fs === 'go' && on);
      if (b.dataset.fs === 'toggle') b.textContent = on ? 'Exit Full Screen' : 'Full Screen';
    }
    document.body.classList.toggle('fs', on || installed());
  };
  for (const b of buttons) {
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (isOn()) { leave.call(document); return; }
      if (!(await goFullscreen())) help.classList.add('on');
      b.blur();
    });
  }
  document.getElementById('fsClose').addEventListener('click', (e) => { e.stopPropagation(); help.classList.remove('on'); });
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { refresh(); dispatchEvent(new Event('resize')); });
  refresh();
  return refresh;
}
