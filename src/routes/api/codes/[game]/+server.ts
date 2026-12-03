import type { RequestHandler } from './$types';
import { createRedactedJsonResponse, fetchCodesForGame } from '#lib/server/botBridge.ts';
import { defaultGameRegistry } from '#lib/types.ts';

export const GET: RequestHandler = async ({ params }) => {
	if (!defaultGameRegistry.isGameId(params.game)) {
		return createRedactedJsonResponse(
			{ error: 'Invalid game. Supported games: genshin, hsr, zzz, planet' },
			{ status: 400 }
		);
	}

	const game = params.game;
	try {
		const codes = await fetchCodesForGame(game);
		return createRedactedJsonResponse(
			{
				game,
				codes,
				lastUpdated: new Date().toISOString(),
				total: codes.length,
				active: codes.filter((c) => !c.isExpired).length,
				expired: codes.filter((c) => c.isExpired).length
			},
			{
				status: 200,
				headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' }
			}
		);
	} catch {
		return createRedactedJsonResponse(
			{
				error: 'Failed to fetch codes',
				game,
				codes: [],
				lastUpdated: new Date().toISOString(),
				total: 0,
				active: 0,
				expired: 0
			},
			{ status: 500 }
		);
	}
};
