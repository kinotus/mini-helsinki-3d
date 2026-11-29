import {Evented} from 'mapbox-gl';
import JapaneseHolidays from 'japanese-holidays';
import {createElement} from '../helpers/helpers';

const DATE_FORMAT = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    weekday: 'short'
};

const DATE_COMPONENTS = [
    {id: 'year', fn: 'FullYear', digits: 4, extra: 0},
    {id: 'month', fn: 'Month', digits: 2, extra: 1},
    {id: 'day', fn: 'Date', digits: 2, extra: 0},
    {id: 'hour', fn: 'Hours', digits: 2, extra: 0},
    {id: 'minute', fn: 'Minutes', digits: 2, extra: 0},
    {id: 'second', fn: 'Seconds', digits: 2, extra: 0}
];

export default class extends Evented {

    constructor(options) {
        super();

        const me = this;

        me._lang = options.lang;
        me._dict = options.dict;
        me._clock = options.clock;
        me._hour12 = options.hour12;
        me._mode = options.mode || 'realtime';
        me._seasonState = options.seasonState;
        me._timePreviewSupported = options.timePreviewSupported;
        me._timePreviewState = options.timePreviewState || {active: false};
        me._onDocumentClick = event => {
            if (me._container && !me._container.contains(event.target)) {
                me._seasonOpen = false;
                me._timePreviewOpen = false;
                me._update();
            }
        };
        me._onDocumentKeyDown = event => {
            if (event.key === 'Escape' && (me._seasonOpen || me._timePreviewOpen)) {
                me._seasonOpen = false;
                me._timePreviewOpen = false;
                me._update();
            }
        };
    }

    getDefaultPosition() {
        return 'top-left';
    }

    onAdd(map) {
        const me = this;

        me._map = map;

        me._container = createElement('div', {className: 'mapboxgl-ctrl ctrl-group'});
        me._element = createElement('div', {className: 'clock-ctrl'}, me._container);
        me._update();
        document.addEventListener('click', me._onDocumentClick);
        document.addEventListener('keydown', me._onDocumentKeyDown);

        (function repeat() {
            const now = me._clock.getTime();

            if (Math.floor(now / 1000) !== Math.floor(me._lastRefresh / 1000)) {
                me._refresh();
                me._lastRefresh = now;
            }
            if (me._container) {
                requestAnimationFrame(repeat);
            }
        })();

        return me._container;
    }

    onRemove() {
        const me = this,
            container = me._container;

        container.parentNode.removeChild(container);
        document.removeEventListener('click', me._onDocumentClick);
        document.removeEventListener('keydown', me._onDocumentKeyDown);
        delete me._container;
        delete me._map;
    }

    setMode(mode) {
        const me = this;

        me._mode = mode;
        delete me._tempDate;
        me._editing = false;
        me._update();
    }

    setSeasonState(state) {
        this._seasonState = state;
        this._update();
    }

    setTimePreviewState(state) {
        this._timePreviewState = state || {active: false};
        delete this._timePreviewError;
        if (!this._timePreviewState.active) {
            this._timePreviewOpen = false;
        }
        this._update();
    }

    setTimePreviewError(message) {
        this._timePreviewError = message;
        this._update();
    }

    _onChange() {
        const me = this;

        me.fire({type: 'change', clock: me._clock});
    }

    _onTimePreviewChange(minutes) {
        this.fire({type: 'timepreviewchange', minutes});
    }

    _update() {
        const me = this,
            element = me._element,
            dict = me._dict,
            clock = me._clock,
            mode = me._mode,
            editing = me._editing,
            seasonState = me._seasonState,
            timePreviewSupported = me._timePreviewSupported,
            seasonLabel = seasonState && (dict[`season-${seasonState.activeSeason}`] ||
                seasonState.activeSeason);

        element.innerHTML = [
            mode === 'realtime' || !editing ?
                [
                    seasonState ? `<button id="season-toggle" class="season-clock-button" type="button" aria-expanded="${!!me._seasonOpen}" aria-label="${dict['select-season'] || 'Select season'}">` : '',
                    '<span id="date"></span><br><span id="time"></span><br>',
                    seasonState ? `<span class="active-season">${seasonLabel}</span>` : '',
                    seasonState ? '</button>' : ''
                ].join('') : '',
            seasonState && me._seasonOpen && !editing ? me._buildSeasonSelector(seasonState) : '',
            mode === 'playback' && !editing ? [
                '<div class="clock-button">',
                `<span><button id="edit-time-button">${dict['edit-date-time']}</button></span>`,
                '</div>'
            ].join('') : '',
            mode === 'playback' && editing ? [
                '<div class="clock-controller">',
                DATE_COMPONENTS.slice(0, 3).map(({id}) => [
                    '<span class="spin-box">',
                    `<div><button id="${id}-increase-button" class="top-button"><span class="increase-icon"></span></button></div>`,
                    `<div id="${id}"></div>`,
                    `<div><button id="${id}-decrease-button" class="bottom-button"><span class="decrease-icon"></span></button></div>`,
                    '</span>'
                ].join('')).join('<span class="clock-controller-separator">-</span>'),
                '<span class="clock-controller-separator"></span>',
                DATE_COMPONENTS.slice(-3).map(({id}) => [
                    '<span class="spin-box">',
                    `<div><button id="${id}-increase-button" class="top-button"><span class="increase-icon"></span></button></div>`,
                    `<div id="${id}"></div>`,
                    `<div><button id="${id}-decrease-button" class="bottom-button"><span class="decrease-icon"></span></button></div>`,
                    '</span>'
                ].join('')).join('<span class="clock-controller-separator">:</span>'),
                '</div>',
                '<div class="clock-button">',
                `<span><button id="edit-time-cancel-button">${dict['cancel']}</button></span>`,
                '<span class="clock-controller-separator"></span>',
                `<span><button id="edit-time-ok-button" disabled>${dict['ok']}</button></span>`,
                '</div>'
            ].join('') : '',
            mode === 'playback' ? [
                '<div class="speed-controller">',
                '<span><button id="speed-decrease-button" class="left-button"',
                clock.speed === 1 ? ' disabled' : '',
                '><span class="decrease-icon"></span></button></span>',
                `<span id="clock-speed">${clock.speed}${dict['x-speed']}</span>`,
                '<span><button id="speed-increase-button" class="right-button"',
                clock.speed === 600 ? ' disabled' : '',
                '><span class="increase-icon"></span></button></span>',
                '</div>'
            ].join('') : '',
            timePreviewSupported && mode === 'realtime' && !editing ?
                me._buildTimePreview() : ''
        ].join('');

        me._refresh();

        if (seasonState && !editing) {
            element.querySelector('#season-toggle').addEventListener('click', event => {
                event.stopPropagation();
                me._seasonOpen = !me._seasonOpen;
                if (me._seasonOpen) {
                    me._timePreviewOpen = false;
                }
                me._update();
            });
            if (me._seasonOpen) {
                for (const button of element.querySelectorAll('[data-season-mode]')) {
                    button.addEventListener('click', () => {
                        const season = button.dataset.season;

                        me.fire({
                            type: 'seasonchange',
                            season: season || null,
                            mode: button.dataset.seasonMode
                        });
                    });
                }
            }
        }

        if (mode === 'playback' && editing) {
            element.querySelector('#edit-time-cancel-button').addEventListener('click', () => {
                delete me._tempDate;
                me._editing = false;
                me._update();
            });
            element.querySelector('#edit-time-ok-button').addEventListener('click', () => {
                const date = me._tempDate;

                if (date) {
                    clock.setDate(date);
                    me._onChange();
                    delete me._tempDate;
                }

                me._editing = false;
                me._update();
            });
        }

        if (mode === 'playback' && !editing) {
            element.querySelector('#edit-time-button').addEventListener('click', () => {
                me._editing = true;
                me._update();
            });
        }

        if (mode === 'playback' && editing) {
            for (const {id, fn} of DATE_COMPONENTS) {
                element.querySelector(`#${id}-increase-button`).addEventListener('click', () => {
                    const date = me._tempDate = me._tempDate || clock.getDate();

                    date[`set${fn}`](date[`get${fn}`]() + 1);
                    me._refresh();
                });
                element.querySelector(`#${id}-decrease-button`).addEventListener('click', () => {
                    const date = me._tempDate = me._tempDate || clock.getDate();

                    date[`set${fn}`](date[`get${fn}`]() - 1);
                    me._refresh();
                });
            }
        }

        if (mode === 'playback') {
            element.querySelector('#speed-increase-button').addEventListener('click', e => {
                let speed = clock.speed;

                speed += speed < 10 ? 1 : speed < 100 ? 10 : 100;
                clock.setSpeed(speed);
                e.currentTarget.disabled = speed === 600;
                element.querySelector('#speed-decrease-button').disabled = false;
                element.querySelector('#clock-speed').innerHTML = speed + dict['x-speed'];
            });
            element.querySelector('#speed-decrease-button').addEventListener('click', e => {
                let speed = clock.speed;

                speed -= speed <= 10 ? 1 : speed <= 100 ? 10 : 100;
                clock.setSpeed(speed);
                e.currentTarget.disabled = speed === 1;
                element.querySelector('#speed-increase-button').disabled = false;
                element.querySelector('#clock-speed').innerHTML = speed + dict['x-speed'];
            });
        }

        if (timePreviewSupported && mode === 'realtime') {
            const startButton = element.querySelector('#time-preview-start-button'),
                editButton = element.querySelector('#time-preview-edit-button'),
                returnButton = element.querySelector('#time-preview-return-button'),
                slider = element.querySelector('#time-preview-slider');

            if (startButton) {
                startButton.addEventListener('click', event => {
                    event.stopPropagation();
                    const date = clock.getDate(),
                        minutes = Math.floor((date.getHours() * 60 + date.getMinutes()) / 15) * 15;

                    me._seasonOpen = false;
                    me._timePreviewOpen = true;
                    me._onTimePreviewChange(minutes);
                });
            }
            if (editButton) {
                editButton.addEventListener('click', event => {
                    event.stopPropagation();
                    me._seasonOpen = false;
                    me._timePreviewOpen = true;
                    me._update();
                });
            }
            if (returnButton) {
                returnButton.addEventListener('click', event => {
                    event.stopPropagation();
                    me._onTimePreviewChange(null);
                });
            }
            if (slider) {
                const output = element.querySelector('#time-preview-value');

                slider.addEventListener('click', event => {
                    event.stopPropagation();
                });
                slider.addEventListener('input', () => {
                    const label = me._formatPreviewTime(+slider.value);

                    output.innerHTML = label;
                    slider.setAttribute('aria-valuetext', label);
                });
                slider.addEventListener('change', () => {
                    me._onTimePreviewChange(+slider.value);
                });
            }
        }
    }

    _buildTimePreview() {
        const me = this,
            dict = me._dict,
            state = me._timePreviewState,
            active = !!state.active,
            minutes = active ? state.minutes : 0,
            label = me._formatPreviewTime(minutes);

        if (!active) {
            return [
                '<div class="clock-button time-preview-actions">',
                `<span><button id="time-preview-start-button" type="button">${dict['time-preview'] || 'Preview time of day'}</button></span>`,
                '</div>'
            ].join('');
        }
        return [
            '<div class="time-preview">',
            '<div class="time-preview-header">',
            `<span class="time-preview-indicator">${dict['time-preview-active'] || 'Lighting preview'}</span>`,
            me._timePreviewOpen ? [
                `<output id="time-preview-value" aria-live="polite">${label}</output>`,
                `<input id="time-preview-slider" type="range" min="0" max="1439" step="15" value="${minutes}"`,
                ` aria-label="${dict['time-preview-select'] || 'Preview time'}" aria-valuetext="${label}">`
            ].join('') : [
                `<button id="time-preview-edit-button" type="button">${label}</button>`
            ].join(''),
            '</div>',
            '<div class="clock-button time-preview-actions">',
            `<span><button id="time-preview-return-button" type="button">${dict['time-preview-live'] || 'Return to live time'}</button></span>`,
            '</div>',
            me._timePreviewError ?
                `<div class="time-preview-error" role="alert">${me._timePreviewError}</div>` : '',
            '</div>'
        ].join('');
    }

    _formatPreviewTime(minutes) {
        const hours = `0${Math.floor(minutes / 60)}`.slice(-2),
            minute = `0${minutes % 60}`.slice(-2);

        return `${hours}:${minute}`;
    }

    _buildSeasonSelector(state) {
        const me = this,
            dict = me._dict,
            automatic = state.mode === 'automatic',
            disabled = state.loading ? ' disabled' : '';

        return [
            '<div class="season-selector" role="group" aria-label="',
            dict['select-season'] || 'Select season',
            '">',
            `<button type="button" data-season-mode="automatic" class="${automatic ? 'active' : ''}"${disabled}>`,
            dict['season-automatic'] || 'Automatic',
            '</button>',
            '<div class="season-buttons">',
            ['winter', 'spring', 'summer', 'autumn'].map(season => [
                `<button type="button" data-season-mode="manual" data-season="${season}"`,
                state.mode === 'manual' && state.activeSeason === season ? ' class="active"' : '',
                disabled,
                '>',
                dict[`season-${season}`] || season,
                '</button>'
            ].join('')).join(''),
            '</div>',
            state.loading ? `<div class="season-status">${dict['season-loading'] || 'Loading…'}</div>` : '',
            state.error ? `<div class="season-status season-error" role="alert">${dict['season-loading-failed'] || 'Style loading failed'}</div>` : '',
            automatic ? `<span class="season-mode-hint">${dict['season-automatic-hint'] || 'Uses the current month'}</span>` :
            `<button type="button" class="season-return" data-season-mode="automatic"${disabled}>${dict['season-return-automatic'] || 'Return to Automatic'}</button>`,
            '</div>'
        ].join('');
    }

    _refresh() {
        const me = this,
            element = me._element;
        let date = me._timePreviewState.active && me._timePreviewState.time !== null ?
            me._clock.getDate(me._timePreviewState.time) : me._clock.getDate();

        if (!me._editing) {
            const lang = me._lang;
            let dateString = date.toLocaleDateString(lang, DATE_FORMAT);

            if (lang === 'ja' && JapaneseHolidays.isHoliday(date)) {
                dateString = dateString.replace(/\(.+\)/, '(祝)');
            }
            element.querySelector('#date').innerHTML = dateString;
            const timeOptions = {};

            if (me._hour12 !== undefined) {
                timeOptions.hour = '2-digit';
                timeOptions.minute = '2-digit';
                timeOptions.second = '2-digit';
                timeOptions.hour12 = me._hour12;
            }
            element.querySelector('#time').innerHTML = date.toLocaleTimeString(lang, timeOptions);
        } else {
            const tempDate = me._tempDate;

            if (tempDate) {
                date = tempDate;
                for (const {id} of DATE_COMPONENTS) {
                    element.querySelector(`#${id}`).classList.add('desc-caution');
                }
                element.querySelector('#edit-time-ok-button').disabled = false;
            }
            for (const {id, fn, digits, extra} of DATE_COMPONENTS) {
                element.querySelector(`#${id}`).innerHTML =
                    `0${date[`get${fn}`]() + extra}`.slice(-digits);
            }
        }
        const slider = element.querySelector('#time-preview-slider');

        if (slider && me._timePreviewState.active) {
            slider.value = me._timePreviewState.minutes;
        }
    }
}
