// The folded iPhone Duo's screen in points.
const FOLDED_DUO = { width: 466, height: 678 };

// In Firefox on the folded Duo, taps in roughly the rightmost 40–80px of the
// page, beside the side status bar, never reach it (the page reports no safe
// area there). Seen on a real device: a button centred 40px from the edge
// didn't respond, one centred 81px in did. Safari wasn't reported affected.
const DEAD_STRIP = 70;
const OTHER_IOS_BROWSER = /FxiOS|CriOS|EdgiOS|OPiOS/;

const deadStripWidth = (): number =>
  screen.width === FOLDED_DUO.width &&
  screen.height === FOLDED_DUO.height &&
  OTHER_IOS_BROWSER.test(navigator.userAgent)
    ? DEAD_STRIP
    : 0;

// Sets --duo-side-bar, which --safe-right takes into account, so controls on
// the right edge stay where taps reach them.
export const reserveDuoSideBar = () => {
  const update = () =>
    document.documentElement.style.setProperty(
      '--duo-side-bar',
      `${deadStripWidth()}px`
    );
  update();
  addEventListener('resize', update);
};
