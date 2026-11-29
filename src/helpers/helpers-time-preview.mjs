const DAY = 86400000;

function getDatePartsInTimezone(time, timezone) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(new Date(time));
    const values = {};

    for (const {type, value} of parts) {
        if (type !== 'literal') {
            values[type] = Number(value);
        }
    }
    return {
        year: values.year,
        month: values.month,
        day: values.day,
        hour: values.hour,
        minute: values.minute
    };
}

export function normalizePreviewMinutes(minutes) {
    const value = Number(minutes);

    if (!Number.isInteger(value) || value < 0 || value > 1439) {
        throw new RangeError('Preview time must be an integer between 0 and 1439');
    }
    return value;
}

export function getOperatingDateParts(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) {
        throw new TypeError('A valid local clock date is required');
    }
    const operatingTime = Date.UTC(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    ) - (date.getHours() < 3 ? DAY : 0);
    const operatingDate = new Date(operatingTime);

    return {
        year: operatingDate.getUTCFullYear(),
        month: operatingDate.getUTCMonth() + 1,
        day: operatingDate.getUTCDate()
    };
}

export function getPreviewTimestamp(dateParts, minutes, timezone) {
    const value = normalizePreviewMinutes(minutes),
        {year, month, day} = dateParts || {},
        operatingTime = Date.UTC(year, month - 1, day),
        operatingDate = new Date(operatingTime);

    if (!Number.isFinite(operatingTime) ||
        !Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) ||
        operatingDate.getUTCFullYear() !== year ||
        operatingDate.getUTCMonth() !== month - 1 ||
        operatingDate.getUTCDate() !== day) {
        throw new TypeError('Valid preview date parts are required');
    }
    const previewDayTime = operatingTime + (value < 180 ? DAY : 0),
        previewDay = new Date(previewDayTime),
        target = {
            year: previewDay.getUTCFullYear(),
            month: previewDay.getUTCMonth() + 1,
            day: previewDay.getUTCDate(),
            hour: Math.floor(value / 60),
            minute: value % 60
        },
        wallTime = previewDayTime + value * 60000,
        offsets = new Set();
    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone
    });

    // Force IANA zone validation even in environments that defer formatter work.
    formatter.format(0);
    for (const sampleOffset of [-36, -12, 0, 12, 36]) {
        const sampleTime = wallTime + sampleOffset * 3600000,
            local = getDatePartsInTimezone(sampleTime, timezone),
            localTime = Date.UTC(
                local.year,
                local.month - 1,
                local.day,
                local.hour,
                local.minute
            );

        offsets.add(localTime - sampleTime);
    }

    const matches = [];

    for (const offset of offsets) {
        const candidate = wallTime - offset,
            local = getDatePartsInTimezone(candidate, timezone);

        if (local.year === target.year &&
            local.month === target.month &&
            local.day === target.day &&
            local.hour === target.hour &&
            local.minute === target.minute) {
            matches.push(candidate);
        }
    }
    if (!matches.length) {
        throw new RangeError('Preview time does not exist in the configured time zone');
    }
    return Math.min(...matches);
}

export function getEffectiveLayerVisibility(preference, previewActive) {
    return previewActive ? 'none' : preference;
}
