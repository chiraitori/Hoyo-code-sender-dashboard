import type { RequestHandler } from './$types';
import { fetchServerSnapshot, saveServerSnapshot } from '#lib/server/botBridge.ts';
import { GuildApiController } from '#lib/server/routeHandler.ts';

export const GET: RequestHandler = GuildApiController.withGuildAuth(({ serverId, actorId }) =>
	fetchServerSnapshot(serverId, actorId)
);

export const PUT: RequestHandler = GuildApiController.withGuildAuth(async ({ request, serverId, actorId }) => {
	const body = (await GuildApiController.parseJsonBody(request)) as {
		config?: unknown;
		settings?: unknown;
		language?: string;
	};
	return saveServerSnapshot(serverId, body, actorId);
});
