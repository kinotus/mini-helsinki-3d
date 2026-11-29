export const SEASONS = Object.freeze(['winter', 'spring', 'summer', 'autumn']);

export function getSeasonForMonth(month) {
    if (!Number.isInteger(month) || month < 0 || month > 11) {
        throw new RangeError(`Invalid zero-based month: ${month}`);
    }
    if (month >= 10 || month <= 2) {
        return 'winter';
    }
    if (month <= 4) {
        return 'spring';
    }
    if (month <= 7) {
        return 'summer';
    }
    return 'autumn';
}

export function getSeasonForDate(date = new Date(), timeZone = 'Europe/Helsinki') {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
        throw new TypeError('date must be a valid Date');
    }
    const month = Number(new Intl.DateTimeFormat('en-US', {
        month: 'numeric',
        timeZone
    }).format(date));

    return getSeasonForMonth(month - 1);
}

export function parseSeason(value) {
    const season = typeof value === 'string' ? value.toLowerCase() : '';

    return SEASONS.includes(season) ? season : null;
}

export function getSeasonState(value, date = new Date(), timeZone = 'Europe/Helsinki') {
    const manualSeason = parseSeason(value);

    return {
        mode: manualSeason ? 'manual' : 'automatic',
        manualSeason,
        activeSeason: manualSeason || getSeasonForDate(date, timeZone)
    };
}

export function getSeasonStylePath(season) {
    if (!SEASONS.includes(season)) {
        throw new RangeError(`Invalid season: ${season}`);
    }
    return `assets/seasons/style-${season}.json`;
}

export function validateSeasonStyle(style) {
    if (!style || style.version !== 8 || !Array.isArray(style.layers) ||
        !style.sources || typeof style.sources !== 'object') {
        throw new Error('Season style must be a valid Mapbox v8 style');
    }

    const layerIds = new Set(style.layers.map(layer => layer.id));

    for (const layerId of ['poi', 'trees']) {
        if (!layerIds.has(layerId)) {
            throw new Error(`Season style is missing required layer "${layerId}"`);
        }
    }
}
