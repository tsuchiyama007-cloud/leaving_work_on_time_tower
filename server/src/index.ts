import { handle, type Env } from './app';

/** Cloudflare Workers の入口。 */
export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env);
  },
};
