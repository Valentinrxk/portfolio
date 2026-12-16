import * as blob from '@vercel/blob';
import { createHandlers } from './_lib/handlers.js';
import { createBlobStorage } from './_lib/storage.js';

export const { GET, POST, PUT } = createHandlers({
  storage: createBlobStorage(blob),
  key: process.env.PANEL_KEY,
});
