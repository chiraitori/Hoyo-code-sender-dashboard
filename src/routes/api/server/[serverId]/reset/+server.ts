import type { RequestHandler } from './$types';
import { triggerServerReset } from '#lib/server/botBridge.ts';
import { GuildApiController } from '#lib/server/routeHandler.ts';

export const POST: RequestHandler = GuildApiController.withGuildAuth(({ serverId, actorId }) =>
	triggerServerReset(serverId, actorId)
);
