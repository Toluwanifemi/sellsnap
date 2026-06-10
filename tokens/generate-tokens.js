/**
 * Design Token Converter
 * 
 * Reads colour-tokens.json and design-tokens.tokens.json,
 * then generates a single design-tokens.css file containing:
 *   - Color role CSS variables (light theme on :root, dark theme on [data-theme="dark"])
 *   - Typography CSS variables on :root
 * 
 * Color roles reference the primitive palette via {color.palette.<group>.<tone>} syntax.
 * The script resolves those references to actual HSL values so the CSS is self-contained.
 */

const fs = require('fs');
const path = require('path');

// ──────────────────────────────────────────────
//  1. Load JSON token files
// ──────────────────────────────────────────────
const colorTokens = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'colour-tokens.json'), 'utf-8')
);
const designTokens = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'design-tokens.tokens.json'), 'utf-8')
);

// ──────────────────────────────────────────────
//  2. Build a flat lookup map from the primitive palette
//     e.g. "color.palette.primary.80" → "hsl(146, 77%, 53%)"
// ──────────────────────────────────────────────
const paletteLookup = {};

// Also include key colors so {color.key.primary} etc. resolve
if (colorTokens.color.key) {
  for (const [name, value] of Object.entries(colorTokens.color.key)) {
    paletteLookup[`color.key.${name}`] = value;
  }
}

if (colorTokens.color.palette) {
  for (const [group, tones] of Object.entries(colorTokens.color.palette)) {
    for (const [tone, value] of Object.entries(tones)) {
      paletteLookup[`color.palette.${group}.${tone}`] = value;
    }
  }
}

// ── Fallback: Error palette (not present in colour-tokens.json) ──
// Standard Material Design 3 error palette (red)
const errorPalette = {
  '0':   'hsl(0, 0%, 0%)',
  '10':  'hsl(358, 100%, 15%)',
  '20':  'hsl(358, 78%, 25%)',
  '30':  'hsl(358, 68%, 34%)',
  '40':  'hsl(358, 62%, 44%)',
  '50':  'hsl(358, 62%, 52%)',
  '60':  'hsl(358, 75%, 62%)',
  '70':  'hsl(358, 88%, 72%)',
  '80':  'hsl(358, 100%, 82%)',
  '90':  'hsl(358, 100%, 90%)',
  '95':  'hsl(358, 100%, 95%)',
  '99':  'hsl(358, 100%, 99%)',
  '100': 'hsl(0, 0%, 100%)',
};
for (const [tone, value] of Object.entries(errorPalette)) {
  if (!paletteLookup[`color.palette.error.${tone}`]) {
    paletteLookup[`color.palette.error.${tone}`] = value;
  }
}

// ── Fallback: Missing neutral tones referenced by dark theme roles ──
// These intermediate tones aren't in the palette JSON but are used by dark-mode roles.
// Values are linearly interpolated from the existing neutral 0% → 11% lightness range.
const missingNeutralTones = {
  '4':  'hsl(0, 0%, 4%)',
  '6':  'hsl(0, 0%, 6%)',
  '12': 'hsl(0, 0%, 12%)',
  '17': 'hsl(0, 0%, 17%)',
  '22': 'hsl(0, 0%, 22%)',
  '24': 'hsl(0, 0%, 24%)',
};
for (const [tone, value] of Object.entries(missingNeutralTones)) {
  if (!paletteLookup[`color.palette.neutral.${tone}`]) {
    paletteLookup[`color.palette.neutral.${tone}`] = value;
  }
}

// ──────────────────────────────────────────────
//  3. Resolve a token reference string like "{color.palette.primary.80}"
// ──────────────────────────────────────────────
function resolveRef(ref) {
  // Strip the curly braces
  const key = ref.replace(/^\{/, '').replace(/\}$/, '');
  const resolved = paletteLookup[key];
  if (!resolved) {
    console.warn(`  ⚠  Unresolved reference: ${ref}`);
    return `/* unresolved: ${ref} */`;
  }
  return resolved;
}

// ──────────────────────────────────────────────
//  4. Convert a camelCase or PascalCase name to kebab-case
//     e.g. "onPrimaryContainer" → "on-primary-container"
//          "surfaceContainerHighest" → "surface-container-highest"
// ──────────────────────────────────────────────
function toKebab(str) {
  return str
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

// ──────────────────────────────────────────────
//  5. Convert a space-separated name to kebab-case
//     e.g. "display large" → "display-large"
// ──────────────────────────────────────────────
function spaceToKebab(str) {
  return str.trim().toLowerCase().replace(/\s+/g, '-');
}

// ──────────────────────────────────────────────
//  6. Map font-weight numbers to CSS keyword (optional, kept numeric)
// ──────────────────────────────────────────────
function fontWeightValue(w) {
  return String(w);
}

// ──────────────────────────────────────────────
//  7. Generate color role variables
// ──────────────────────────────────────────────
function generateColorRoleVars(roles) {
  const lines = [];
  for (const [name, ref] of Object.entries(roles)) {
    const varName = `--color-${toKebab(name)}`;
    const value = resolveRef(ref);
    lines.push(`  ${varName}: ${value};`);
  }
  return lines;
}

// ──────────────────────────────────────────────
//  8. Generate typography variables
//     Uses the "typography" section from design-tokens.tokens.json
//     Each style (e.g. "display large") produces multiple variables.
// ──────────────────────────────────────────────
function generateTypographyVars(typography) {
  const lines = [];

  for (const [styleName, props] of Object.entries(typography)) {
    const prefix = `--typo-${spaceToKebab(styleName)}`;

    // fontSize
    if (props.fontSize) {
      lines.push(`  ${prefix}-font-size: ${props.fontSize.value}px;`);
    }
    // fontFamily
    if (props.fontFamily) {
      lines.push(`  ${prefix}-font-family: '${props.fontFamily.value}', sans-serif;`);
    }
    // fontWeight
    if (props.fontWeight) {
      lines.push(`  ${prefix}-font-weight: ${fontWeightValue(props.fontWeight.value)};`);
    }
    // fontStyle
    if (props.fontStyle && props.fontStyle.value !== 'normal') {
      lines.push(`  ${prefix}-font-style: ${props.fontStyle.value};`);
    }
    // letterSpacing
    if (props.letterSpacing) {
      lines.push(`  ${prefix}-letter-spacing: ${props.letterSpacing.value}px;`);
    }
    // lineHeight
    if (props.lineHeight) {
      lines.push(`  ${prefix}-line-height: ${props.lineHeight.value}px;`);
    }
    // textTransform (mapped from textCase)
    if (props.textCase && props.textCase.value !== 'none') {
      lines.push(`  ${prefix}-text-transform: ${props.textCase.value};`);
    }
    // textDecoration
    if (props.textDecoration && props.textDecoration.value !== 'none') {
      lines.push(`  ${prefix}-text-decoration: ${props.textDecoration.value};`);
    }
  }

  return lines;
}

// ──────────────────────────────────────────────
//  9. Assemble the CSS file
// ──────────────────────────────────────────────

const lightRoles = colorTokens.color.role.light;
const darkRoles  = colorTokens.color.role.dark;
const typography = designTokens.typography;

console.log('Generating design tokens CSS…\n');

const lightColorVars = generateColorRoleVars(lightRoles);
const darkColorVars  = generateColorRoleVars(darkRoles);
const typoVars       = generateTypographyVars(typography);

const css = `/* ============================================
   Design Tokens – Auto-generated
   Source: colour-tokens.json & design-tokens.tokens.json
   Generated: ${new Date().toISOString()}
   ============================================ */

/* ──────────────────────────────────────────────
   Light Theme Color Roles (default)
   ────────────────────────────────────────────── */
:root {
${lightColorVars.join('\n')}

  /* ──────────────────────────────────────────
     Typography
     ────────────────────────────────────────── */
${typoVars.join('\n')}
}

/* ──────────────────────────────────────────────
   Dark Theme Color Roles
   ────────────────────────────────────────────── */
[data-theme="dark"] {
${darkColorVars.join('\n')}
}
`;

// ──────────────────────────────────────────────
//  10. Write to disk
// ──────────────────────────────────────────────
const outputPath = path.join(__dirname, 'design-tokens.css');
fs.writeFileSync(outputPath, css, 'utf-8');

console.log(`✅  design-tokens.css written (${css.length} bytes)`);
console.log(`    → ${outputPath}`);
