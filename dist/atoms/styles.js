// Use an absolute module-relative URL, including inside a component's shadow root.
export const atomStyleURL = new URL('./atoms.css', import.meta.url).href;
