import fs from 'fs';

let appCode = fs.readFileSync('src/App.jsx', 'utf8');

// Remove startup auto-trigger if present in index.html
let html = fs.readFileSync('index.html', 'utf8');
if (html.includes('window.addEventListener(\'load\'')) {
  html = html.replace(/<script>\s*\/\/ Auto trigger In-App Interstitial[\s\S]*?<\/script>/, '');
  fs.writeFileSync('index.html', html);
}

// Update App.jsx to delay the first automatic ad by 2 minutes
if (appCode.includes('setInterval')) {
  appCode = appCode.replace(/setInterval\(\(\) => \{/, 'setTimeout(() => {\n    // Start 2 min interval after initial delay\n    const timer = setInterval(() => {');
  // close the setTimeout properly
  appCode = appCode.replace(/return \(\) => clearInterval\(timer\);\s*\}, 120000\);/, 'return () => clearInterval(timer);\n    }, 120000);\n  }, 120000);');
  fs.writeFileSync('src/App.jsx', appCode);
  console.log('Startup ad removed, 2-minute delay applied!');
}
