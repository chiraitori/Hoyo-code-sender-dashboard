import type { PageServerLoad } from './$types';
import { fetchAllCodes, fetchLivestreams } from '#lib/server/botBridge.ts';
import { defaultGameRegistry } from '#lib/types.ts';

export const load: PageServerLoad = async ({ url }) => {
	const [result, livestreams] = await Promise.all([fetchAllCodes(), fetchLivestreams()]);

	return {
		codes: result.codes,
		source: result.source,
		fetchedAt: result.fetchedAt,
		livestreams,
		initialGame: defaultGameRegistry.parseGameParam(url.searchParams.get('game'))
	};
};
