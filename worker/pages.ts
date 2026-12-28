import type { Context } from 'hono';
import type { AppEnv } from './http';

/** Entrega o app com o título da sala, para o link chegar com uma prévia boa no WhatsApp. */
export async function servePage(c: Context<AppEnv>): Promise<Response> {
  const code = c.req.param('code');
  const room = code
    ? await c.env.DB.prepare('SELECT name FROM rooms WHERE code = ?').bind(code).first<{ name: string }>()
    : null;

  const { origin } = new URL(c.req.url);
  const page = await c.env.ASSETS.fetch(new Request(`${origin}/`));
  const title = room ? `${room.name} no Rachaí` : 'Rachaí';
  const description = room
    ? 'Entre na sala para dividir a conta. Sem cadastro e sem senha.'
    : 'Divida a conta do rolê com a galera, sem cadastro.';

  const setContent = (value: string) => ({
    element(element: Element) {
      element.setAttribute('content', value);
    },
  });

  const response = new HTMLRewriter()
    .on('title', { element: (element) => void element.setInnerContent(title) })
    .on('meta[property="og:title"]', setContent(title))
    .on('meta[property="og:description"]', setContent(description))
    .on('meta[property="og:image"]', setContent(`${origin}/capa.png`))
    .transform(new Response(page.body, page));
  response.headers.set('Referrer-Policy', 'same-origin');
  if (code) response.headers.set('X-Robots-Tag', 'noindex');
  return response;
}
