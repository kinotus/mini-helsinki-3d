import assert from 'node:assert/strict';
import test from 'node:test';
import {
    getEffectiveLayerVisibility,
    getOperatingDateParts,
    getPreviewTimestamp,
    normalizePreviewMinutes
} from '../src/helpers/helpers-time-preview.mjs';

const HELSINKI = 'Europe/Helsinki';

test('preview minutes are validated', () => {
    assert.equal(normalizePreviewMinutes(0), 0);
    assert.equal(normalizePreviewMinutes(720), 720);
    assert.equal(normalizePreviewMinutes(1439), 1439);
    assert.throws(() => normalizePreviewMinutes(-1), RangeError);
    assert.throws(() => normalizePreviewMinutes(1440), RangeError);
    assert.throws(() => normalizePreviewMinutes(12.5), RangeError);
    assert.throws(() => normalizePreviewMinutes('12:30'), RangeError);
});

test('operating date changes at 03:00', () => {
    assert.deepEqual(getOperatingDateParts(new Date(2026, 0, 2, 2, 59)), {
        year: 2026,
        month: 1,
        day: 1
    });
    assert.deepEqual(getOperatingDateParts(new Date(2026, 0, 2, 3, 0)), {
        year: 2026,
        month: 1,
        day: 2
    });
});

test('preview time uses Helsinki timezone and operating-day rollover', () => {
    const midday = getPreviewTimestamp({
        year: 2026,
        month: 11,
        day: 29
    }, 720, HELSINKI);
    const afterMidnight = getPreviewTimestamp({
        year: 2026,
        month: 11,
        day: 29
    }, 30, HELSINKI);

    assert.equal(new Date(midday).toISOString(), '2026-11-29T10:00:00.000Z');
    assert.equal(new Date(afterMidnight).toISOString(), '2026-11-29T22:30:00.000Z');
});

test('preview time rejects a nonexistent DST wall time', () => {
    assert.throws(() => getPreviewTimestamp({
        year: 2026,
        month: 3,
        day: 29
    }, 210, HELSINKI), RangeError);
});

test('ambiguous DST wall time resolves deterministically to the first occurrence', () => {
    const timestamp = getPreviewTimestamp({
        year: 2026,
        month: 10,
        day: 25
    }, 210, HELSINKI);

    assert.equal(new Date(timestamp).toISOString(), '2026-10-25T00:30:00.000Z');
});

test('preview visibility preserves the configured layer preference', () => {
    assert.equal(getEffectiveLayerVisibility('visible', false), 'visible');
    assert.equal(getEffectiveLayerVisibility('none', false), 'none');
    assert.equal(getEffectiveLayerVisibility('visible', true), 'none');
    assert.equal(getEffectiveLayerVisibility('none', true), 'none');
});
