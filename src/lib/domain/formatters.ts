export interface StreamBadgeInput {
	version: string | null;
	streamTime: number;
	disabled: boolean;
	found: boolean;
	distributed: boolean;
}

function splitRewardSegments(raw: string): string[] {
	return String(raw || '')
		.replace(/\r/g, '\n')
		.split(/;|\n+|\s+\+\s+|,(?=\s+|[^\d\s])/)
		.map((part) => part.trim())
		.filter(Boolean);
}

function formatSingleRewardSegment(part: string): string {
	const qtyFirst = part.match(/^(\d[\d,]*(?:\.\d+)?)\s*[x×*]?\s+(.+)$/i);
	if (qtyFirst) {
		return `${qtyFirst[2].trim()} ×${qtyFirst[1]}`;
	}
	return part.replace(/^([^*×x]+?)\s*[x×*]\s*(\d[\d,]*)$/i, '$1 ×$2');
}

export class TelemetryFormatter {
	static formatRewardsText(raw: string): string {
		if (!raw) return 'In-game rewards';
		const formatted = splitRewardSegments(raw)
			.map(formatSingleRewardSegment)
			.filter(Boolean);
		return formatted.length > 0 ? formatted.join(' · ') : 'In-game rewards';
	}

	static formatVersionTag(raw: string | null | undefined): string {
		if (!raw) return '';
		const clean = raw.trim();
		return clean.startsWith('v') || clean.startsWith('V') ? clean : `v${clean}`;
	}

	static formatUptime(sec: number): string {
		if (!Number.isFinite(sec) || sec <= 0) return '—';
		const d = Math.floor(sec / 86400);
		const h = Math.floor((sec % 86400) / 3600);
		const m = Math.floor((sec % 3600) / 60);
		if (d > 0) return `${d}d ${h}h`;
		if (h > 0) return `${h}h ${m}m`;
		return `${m}m`;
	}

	static formatDateLabel(iso: string): string {
		const date = new Date(iso);
		if (Number.isNaN(date.getTime())) return '';
		return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	}

	static formatStreamBadge(ls: StreamBadgeInput | null, nowMs = Date.now()): string {
		if (!ls || ls.disabled) return 'Tracker idle';
		if (ls.found && ls.distributed) return ls.version ? `v${ls.version} distributed` : 'Codes distributed';
		if (ls.found) return ls.version ? `v${ls.version} ready` : 'Codes found';
		if (ls.streamTime > 0) {
			const diffSec = ls.streamTime - Math.floor(nowMs / 1000);
			if (diffSec > 0) {
				const d = Math.floor(diffSec / 86400);
				const h = Math.floor((diffSec % 86400) / 3600);
				return `v${ls.version || '?'} in ${d > 0 ? `${d}d ` : ''}${h}h`;
			}
			return ls.version ? `v${ls.version} tracked` : 'Recently tracked';
		}
		return ls.version ? `v${ls.version} queued` : 'Monitoring';
	}
}

export function formatRewardsText(raw: string): string {
	return TelemetryFormatter.formatRewardsText(raw);
}

export function formatVersionTag(raw: string | null | undefined): string {
	return TelemetryFormatter.formatVersionTag(raw);
}
