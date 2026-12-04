import fs from 'fs';

function hexToHsl(hex) {
  hex = hex.replace(/^#/, '');
  if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  if (hex.length === 8) hex = hex.substring(0, 6);

  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;

  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;

  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

const data = JSON.parse(fs.readFileSync('mcp_result.json', 'utf8'));
const textData = JSON.parse(data.result.content[0].text);
const theme = textData.designs[0].theme;
const html = textData.designs[0].html;

let cssContent = `
  :root {
`;

for (const [key, val] of Object.entries(theme.colors)) {
  cssContent += `    ${key}: ${hexToHsl(val)};\n`;
}

cssContent += `  }
`;

console.log(cssContent);

// Dump HTML to a file so we can view it properly
fs.writeFileSync('kornest_landing.html', html, 'utf8');
