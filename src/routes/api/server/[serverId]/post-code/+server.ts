import type { RequestHandler } from './$types';
import { createRedactedJsonResponse, triggerServerPostCode } from '#lib/server/botBridge.ts';
import { GuildApiController } from '#lib/server/routeHandler.ts';
import { defaultGameRegistry, type GameId } from '#lib/types.ts';

export const POST: RequestHandler = GuildApiController.withGuildAuth(async ({ request, serverId, actorId }) => {
	const body = await GuildApiController.parseJsonBody(request, 'Invalid JSON request body');
	if (!body || typeof body !== 'object' || Array.isArray(body)) {
		throw createRedactedJsonResponse({ error: 'Invalid code broadcast payload' }, { status: 400 });
	}

	const raw = body as Record<string, unknown>;
	if (!defaultGameRegistry.isGameId(raw.game)) {
		throw createRedactedJsonResponse({ error: 'Select a valid game' }, { status: 400 });
	}

	if (!Array.isArray(raw.codes) || raw.codes.length === 0 || raw.codes.length > 3) {
		throw createRedactedJsonResponse({ error: 'Provide between 1 and 3 codes' }, { status: 400 });
	}

	const codes = raw.codes
		.filter((c): c is string => typeof c === 'string')
		.map((c) => c.trim().toUpperCase())
		.filter((c) => /^[A-Z0-9_-]{3,32}$/.test(c));
	if (codes.length === 0) {
		throw createRedactedJsonResponse({ error: 'Codes must be 3-32 alphanumeric characters' }, { status: 400 });
	}

	const targetRaw = raw.target;
	const target: 'auto' | 'channel' | 'livestream' | 'thread' =
		targetRaw === 'channel' || targetRaw === 'livestream' || targetRaw === 'thread'
			? targetRaw
			: 'auto';

	return triggerServerPostCode(
		serverId,
		{
			game: raw.game as GameId,
			codes: [...new Set(codes)],
			message: typeof raw.message === 'string' ? raw.message.trim().slice(0, 500) : '',
			mentionRole: typeof raw.mentionRole === 'boolean' ? raw.mentionRole : true,
			target
		},
		actorId
	);
});
