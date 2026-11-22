export const SVG_NS = 'http://www.w3.org/2000/svg';
export function svgElement(tag, attributes = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attributes)) if (value !== undefined && value !== null) node.setAttribute(key, String(value));
  for (const child of [children].flat(Infinity)) if (child !== undefined && child !== null) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return node;
}
export const svg = (children, { width = 320, height = 160, label = 'Data visualization', ...attributes } = {}) => svgElement('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label, ...attributes }, [svgElement('title', {}, label), ...[children].flat()]);
export const chartColor = index => `var(--chart-${index % 6 + 1},var(--accent,#8bd9b2))`;
