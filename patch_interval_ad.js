import fs from 'fs';

let appCode = fs.readFileSync('src/App.jsx', 'utf8');

// Inject automatic 2-minute ad trigger hook if not already present
if (!appCode.includes('show_10904838')) {
  const adEffect = `
  // Auto background ad trigger every 2 minutes / page navigation
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof window.show_10904838 === 'function') {
        window.show_10904838({
          type: 'inApp',
          inAppSettings: {
            frequency: 2,
            capping: 0.1,
            interval: 30,
            timeout: 5,
            everyPage: true
          }
        });
      }
    }, 120000); // 2 minutes (120,000 ms)
    return () => clearInterval(timer);
  }, []);
`;

  // Insert inside the main App component right after imports or top of component
  appCode = appCode.replace(/export default function App\(\)\s*\{/, (match) => match + '\n' + adEffect);
  fs.writeFileSync('src/App.jsx', appCode);
  console.log('2-minute automatic ad trigger added to App.jsx!');
}
