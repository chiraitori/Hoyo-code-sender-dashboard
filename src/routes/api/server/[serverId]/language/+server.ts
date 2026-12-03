import type { RequestHandler } from './$types';
import { GuildApiController } from '#lib/server/routeHandler.ts';

const handlers = GuildApiController.createResourceProxy('language');
export const GET: RequestHandler = handlers.GET;
export const PUT: RequestHandler = handlers.PUT;
