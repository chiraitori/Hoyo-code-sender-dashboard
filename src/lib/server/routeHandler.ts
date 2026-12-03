import type { Cookies, RequestEvent } from '@sveltejs/kit';
import { createRedactedJsonResponse, proxyBotJson } from './botBridge.ts';
import { authorizeGuildRequest } from './discordAuth.ts';

export interface AuthorizedGuildContext {
	request: Request;
	url: URL;
	cookies: Cookies;
	serverId: string;
	actorId: string | null | undefined;
}

/**
 * Reusable controller eliminating auth/JSON-parse/503 boilerplate across SvelteKit guild API routes (SRP).
 */
export class GuildApiController {
	static withGuildAuth(
		handler: (ctx: AuthorizedGuildContext) => Promise<{ status: number; data: unknown }>
	) {
		return async ({
			request,
			url,
			cookies,
			params
		}: Pick<RequestEvent<{ serverId: string }>, 'request' | 'url' | 'cookies' | 'params'>): Promise<Response> => {
			const auth = await authorizeGuildRequest(request, url, cookies, params.serverId);
			if (auth.errorResponse) return auth.errorResponse;

			try {
				const { status, data } = await handler({
					request,
					url,
					cookies,
					serverId: params.serverId,
					actorId: auth.actorId
				});
				return createRedactedJsonResponse(data, { status });
			} catch (err) {
				if (err instanceof Response) {
					return err;
				}
				return createRedactedJsonResponse({ error: 'Bot API is unreachable' }, { status: 503 });
			}
		};
	}

	static async parseJsonBody(request: Request, errorMessage = 'Malformed JSON body'): Promise<unknown> {
		try {
			return await request.json();
		} catch {
			throw createRedactedJsonResponse({ error: errorMessage }, { status: 400 });
		}
	}

	static createResourceProxy(section: 'config' | 'language' | 'settings') {
		return {
			GET: GuildApiController.withGuildAuth(({ serverId, actorId }) =>
				proxyBotJson(`/api/server/${serverId}/${section}`, { actor: actorId })
			),
			PUT: GuildApiController.withGuildAuth(async ({ request, serverId, actorId }) => {
				const body = await GuildApiController.parseJsonBody(request);
				return proxyBotJson(`/api/server/${serverId}/${section}`, {
					method: 'PUT',
					body,
					actor: actorId
				});
			})
		};
	}
}
