import app from './app';
import { builtSite, serveSpa } from './spa';

const PORT = process.env.PORT || 5000;
const site = builtSite(__filename);

if (site) serveSpa(app, site);

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
  if (site) {
    console.log(`Site served from client/dist`);
  } else {
    console.log(`UI (Vite): http://localhost:3000  ← use this in development`);
    console.log(`Do not use :${PORT} for the website while developing — it will not hot-reload.`);
  }
});
