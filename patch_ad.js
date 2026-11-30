import fs from 'fs';

// 1. Update index.html to include Monetag SDK and In-App Interstitial auto-trigger
let html = fs.readFileSync('index.html', 'utf8');
if (!html.includes('10904838')) {
  const adScript = `
    <script src="https://libtl.com/sdk.js" data-zone="10904838" data-sdk="show_10904838"></script>
    <script>
      // Auto trigger In-App Interstitial
      window.addEventListener('load', () => {
        if (typeof show_10904838 === 'function') {
          show_10904838({
            type: 'inApp',
            inAppSettings: {
              frequency: 2,
              capping: 0.1,
              interval: 30,
              timeout: 5,
              everyPage: false
            }
          });
        }
      });
    </script>
  `;
  html = html.replace('</head>', adScript + '\n</head>');
  fs.writeFileSync('index.html', html);
  console.log('In-App ad successfully injected into index.html!');
}
