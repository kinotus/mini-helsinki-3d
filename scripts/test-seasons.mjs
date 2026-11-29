import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
    getSeasonForDate,
    getSeasonForMonth,
    getSeasonState,
    parseSeason,
    validateSeasonStyle
} from '../src/helpers/helpers-season.mjs';

test('months map to Helsinki seasons', () => {
    const expected = [
        'winter', 'winter', 'winter',
        'spring', 'spring',
        'summer', 'summer', 'summer',
        'autumn', 'autumn',
        'winter', 'winter'
    ];

    expected.forEach((season, month) => {
        assert.equal(getSeasonForMonth(month), season);
    });
    assert.throws(() => getSeasonForMonth(12), RangeError);
});

test('automatic season uses Helsinki calendar time', () => {
    assert.equal(getSeasonForDate(new Date('2026-03-31T22:00:00Z')), 'spring');
    assert.equal(getSeasonForDate(new Date('2026-08-31T21:00:00Z')), 'autumn');
});

test('season state validates manual URL values', () => {
    assert.equal(parseSeason('WINTER'), 'winter');
    assert.equal(parseSeason('rainy'), null);
    assert.deepEqual(getSeasonState('spring', new Date('2026-01-01T12:00:00Z')), {
        mode: 'manual',
        manualSeason: 'spring',
        activeSeason: 'spring'
    });
    assert.deepEqual(getSeasonState(null, new Date('2026-01-01T12:00:00Z')), {
        mode: 'automatic',
        manualSeason: null,
        activeSeason: 'winter'
    });
});

test('all bundled season styles are complete and retain required anchors', () => {
    for (const season of ['winter', 'spring', 'summer', 'autumn']) {
        const style = JSON.parse(fs.readFileSync(`assets/seasons/style-${season}.json`, 'utf8'));

        validateSeasonStyle(style);
    }
});
