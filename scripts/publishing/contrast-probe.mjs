// Metoda měření schváleného vizuálního auditu V1.
export function inspectText() {
  const colorData = css => css.match(/^rgba?\(([^)]+)\)$/)?.[1].split(',').map(Number);
  const luminance = rgb => rgb.slice(0, 3).reduce((sum, value, i) => {
    const channel = value / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] *
      (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  }, 0);
  const compose = (front, back) => front.slice(0, 3).map((value, i) => value * (front[3] ?? 1) + back[i] * (1 - (front[3] ?? 1)));
  const describe = el => el.localName + (el.id ? '#' + el.id : '') + [...el.classList].slice(0, 5).map(c => '.' + c).join('');
  const styleCache = new WeakMap();
  function style(el) {
    if (!styleCache.has(el)) styleCache.set(el, getComputedStyle(el));
    return styleCache.get(el);
  }
  const rules = [];
  function collect(items, source) {
    for (const rule of items) {
      if (rule.selectorText && rule.style?.getPropertyValue('color')) rules.push({
        source, selector: rule.selectorText, declaration: rule.style.getPropertyValue('color'),
      });
      if (rule.type === CSSRule.MEDIA_RULE && !matchMedia(rule.conditionText).matches) continue;
      if (rule.type === CSSRule.SUPPORTS_RULE && !CSS.supports(rule.conditionText)) continue;
      if (rule.cssRules) collect(rule.cssRules, source);
    }
  }
  for (const [i, sheet] of [...document.styleSheets].entries()) {
    try { collect(sheet.cssRules, sheet.href || 'inline:' + (i + 1)); } catch {}
  }
  function candidates(el, cssColor) {
    const matches = [];
    for (let node = el; node && style(node).color === cssColor; node = node.parentElement) {
      for (const rule of rules) {
        try {
          if (node.matches(rule.selector)) matches.push({ ...rule, element: describe(node) });
        } catch {}
      }
      if (node.style.color) matches.push({ source: 'atribut style', selector: describe(node), declaration: node.style.color, element: describe(node) });
      if (matches.length) return matches.slice(-5);
    }
    return matches;
  }
  const text = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const unique = new Map();
  let tested = 0;
  let complex = 0;
  for (let node = text.nextNode(); node; node = text.nextNode()) {
    const value = node.textContent.replace(/\s+/g, ' ').trim();
    const el = node.parentElement;
    if (!/[\p{Letter}\p{Number}]/u.test(value) ||
        el.closest('script,style,noscript,svg,option,pre,code,[hidden],[aria-hidden=true],button:disabled, .skip-link')) continue;
    const computed = style(el);
    if (computed.visibility !== 'visible') continue;
    range.selectNode(node);
    if (![...range.getClientRects()].some(r => r.width > 2 && r.height > 2 && r.right > 0 && r.left < innerWidth)) continue;
    const chain = [];
    let backgroundBlocked = false;
    let effective = null;
    for (let parent = el; parent; parent = parent.parentElement) {
      const current = style(parent);
      if (Number(current.opacity) < .99) { backgroundBlocked = true; break; }
      if (effective) continue;
      if (current.backgroundImage !== 'none') { backgroundBlocked = true; break; }
      const color = colorData(current.backgroundColor);
      if (!color) { backgroundBlocked = true; break; }
      if ((color[3] ?? 1) === 1) effective = color;
      else chain.push(color);
    }
    effective ??= [255, 255, 255];
    if (backgroundBlocked) { complex++; continue; }
    const ink = colorData(computed.webkitTextFillColor || computed.color);
    if (!ink || (ink[3] ?? 1) < .15 || computed.textShadow !== 'none') { complex++; continue; }
    tested++;
    const surface = chain.reverse().reduce((back, front) => compose(front, back), effective).slice(0, 3);
    const [light, dark] = [luminance(surface), luminance(compose(ink, surface))].sort((a, b) => b - a);
    const ratio = (light + .05) / (dark + .05);
    const minimum = parseFloat(computed.fontSize) >= 24 ||
      (parseFloat(computed.fontSize) >= 18.66 && +computed.fontWeight >= 700) ? 3 : 4.5;
    if (ratio >= minimum) continue;
    const key = [describe(el).replace(/#[^.]+/, ''), computed.color, surface.map(Math.round), minimum].join('|');
    if (!unique.has(key)) unique.set(key, {
      element: describe(el), text: value.slice(0, 95), ratio: +ratio.toFixed(2), min: minimum,
      color: computed.color, effective: surface.map(Math.round), rules: candidates(el, computed.color), count: 0,
    });
    unique.get(key).count++;
  }
  return { tested, complex, findings: [...unique.values()] };
}
