// Victor direction, 29 Dec 2026: lock page view, no zoom in or out.
// The viewport meta is the primary lock. These guards cover browsers that
// ignore user-scalable=no (notably iOS Safari pinch and double tap).
// Ordinary one-finger scrolling, typing and tapping are untouched.

const prevent = (event: Event) => event.preventDefault()

// iOS Safari proprietary pinch events.
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, prevent, { passive: false })
}

// Multi-touch move is a pinch. One finger still scrolls normally.
document.addEventListener('touchmove', (event: TouchEvent) => {
  if (event.touches.length > 1) event.preventDefault()
}, { passive: false })

// Ctrl or Cmd plus wheel is browser zoom on desktop trackpads and mice.
document.addEventListener('wheel', (event: WheelEvent) => {
  if (event.ctrlKey || event.metaKey) event.preventDefault()
}, { passive: false })

// Ctrl or Cmd plus +, -, = or 0 zoom shortcuts. Plain typing is untouched.
document.addEventListener('keydown', (event: KeyboardEvent) => {
  if ((event.ctrlKey || event.metaKey) && ['+', '-', '=', '0'].includes(event.key)) {
    event.preventDefault()
  }
})
