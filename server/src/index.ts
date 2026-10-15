import 'dotenv/config';
import { createServer } from 'node:http';
import express from 'express';
import { errorHandler } from './errors';
import { initRealtime } from './realtime';
import { ideasRouter } from './routes/ideas';
import { outingsRouter } from './routes/outings';
import { placesRouter } from './routes/places';

const app = express();
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});
app.use('/api/outings', outingsRouter);
app.use('/api/places', placesRouter);
app.use('/api/ideas', ideasRouter);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});
app.use(errorHandler);

const httpServer = createServer(app);
initRealtime(httpServer);

const port = Number(process.env.PORT) || 4000;
httpServer.listen(port, () => {
  console.log(`API + Socket.IO listening on http://localhost:${port}`);
});
