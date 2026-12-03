import type { RequestHandler } from './$types';
import { createRedactedJsonResponse, triggerServerTest } from '#lib/server/botBridge.ts';
import { GuildApiController } from '#lib/server/routeHandler.ts';
import { defaultGameRegistry, type GameId } from '#lib/types.ts';

export const POST: RequestHandler = GuildApiController.withGuildAuth(async ({ request, serverId, actorId }) => {
	let game: GameId | null = null;
	try {
		const rawText = await request.text();
		if (rawText.trim()) {
			const parsed = JSON.parse(rawText) as { game?: unknown };
			if (defaultGameRegistry.isGameId(parsed.game)) {
				game = parsed.game;
			} else if (parsed.game !== undefined && parsed.game !== null && parsed.game !== '') {
				throw createRedactedJsonResponse({ error: 'Invalid test game' }, { status: 400 });
			}
		}
	} catch (err) {
		if (err instanceof Response) throw err;
		throw createRedactedJsonResponse({ error: 'Invalid JSON request body' }, { status: 400 });
	}

	return triggerServerTest(serverId, actorId, game);
});
