import type { RequestHandler } from './$types';
import { triggerServerCheckChannels } from '#lib/server/botBridge.ts';
import { GuildApiController } from '#lib/server/routeHandler.ts';

export const POST: RequestHandler = GuildApiController.withGuildAuth(({ serverId, actorId }) =>
	triggerServerCheckChannels(serverId, actorId)
);
