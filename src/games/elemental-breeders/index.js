export function mount(el) {
  el.innerHTML = '<div style="padding:24px">Slot ready</div>';
  return () => {};
}