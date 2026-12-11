import { createApp } from './app.js';
import { getConfig } from './config/env.js';

const cfg = getConfig();
const app = createApp();

app.listen(cfg.port, () => {
  console.log(`Sakxu Portfolio & CMS listening on ${cfg.appUrl} (port ${cfg.port})`);
});
