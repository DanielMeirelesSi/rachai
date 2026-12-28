import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { expenses } from './expenses';
import type { AppEnv } from './http';
import { servePage } from './pages';
import { payments } from './payments';
import { rooms } from './rooms';

const app = new Hono<AppEnv>();

app.use('/api/*', bodyLimit({ maxSize: 32 * 1024 }));
app.use('/api/*', async (c, next) => {
  await next();
  c.header('Cache-Control', 'no-store');
});

app.route('/api/rooms', rooms);
app.route('/api/rooms', expenses);
app.route('/api/rooms', payments);

app.all('/api/*', (c) => c.json({ error: 'Rota não encontrada.' }, 404));
app.get('/', servePage);
app.get('/s/:code/*', servePage);
app.get('/s/:code', servePage);

app.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
  console.error(error);
  return c.json({ error: 'Algo deu errado por aqui. Tente de novo.' }, 500);
});

export default app;
