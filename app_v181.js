// ============================================================================
// Směnářek 1.8.5 – KOMPLETNÍ FULL VERZE (Hanuman & Family Edition)
// ============================================================================

const MEAL_DEDUCT = 40;
const LUNCH_DEDUCT = 40;
const MEAL_INFO_VALUE = 110;

// Centrální definice všech směn a absencí
const SHIFT_DEFS = {
    R:     { label: 'R 06:00–14:31',   defaultH: 8.00,  mode775H: 7.75, afterH: 0.00, nightH: 0.00, hluk: false, isWork: true },
    RJ:    { label: 'RJ 05:45–14:16',  defaultH: 8.00,  mode775H: 7.75, afterH: 0.00, nightH: 0.25, hluk: false, isWork: true },
    O:     { label: 'O 13:45–22:01',   defaultH: 7.75,  mode775H: 7.75, afterH: 7.75, nightH: 0.00, hluk: false, isWork: true },
    D:     { label: 'D 05:45–18:01',   defaultH: 11.25, mode775H: 11.25,afterH: 3.75, nightH: 0.25, hluk: false, isWork: true },
    N:     { label: 'N 17:45–06:01',   defaultH: 11.25, mode775H: 11.25,afterH: 3.25, nightH: 8.00, hluk: false, isWork: true },
    F:     { label: 'F 05:45–14:01',   defaultH: 7.75,  mode775H: 7.75, afterH: 0.00, nightH: 0.25, hluk: true,  isWork: true },
    FO:    { label: 'FO 13:45–22:01',  defaultH: 7.75,  mode775H: 7.75, afterH: 7.75, nightH: 0.00, hluk: true,  isWork: true },
    F16:   { label: 'F16 05:45–22:01', defaultH: 15.25, mode775H: 15.25,afterH: 7.75, nightH: 0.25, hluk: true,  isWork: true },
    V:     { label: 'Dovolená (7.5h)', defaultH: 7.50,  mode775H: 7.50, afterH: 0.00, nightH: 0.00, hluk: false, isWork: false },
    L:     { label: 'Lékař (7.5h)',    defaultH: 7.50,  mode775H: 7.50, afterH: 0.00, nightH: 0.00, hluk: false, isWork: false },
    LD:    { label: 'Lékař+Dov. (7.5h)',defaultH: 7.50, mode775H: 7.50, afterH: 0.00, nightH: 0.00, hluk: false, isWork: false },
    '1/2': { label: 'Půl dov. (3.75h)',defaultH: 3.75,  mode775H: 3.75, afterH: 0.00, nightH: 0.00, hluk: false, isWork: false }
};

// Povolené směny podle zvoleného režimu
function getModeCodes() {
    if (state.mode === '7.75') {
        // V módu 7.75 jen R a O + absence
        return ['R', 'O', 'V', 'L', 'LD', '1/2'];
    }
    if (state.mode === '8') {
        // V 8h módu klasika + Ferrari
        return ['R', 'RJ', 'O', 'F', 'FO', 'F16', 'V', 'L', 'LD', '1/2'];
    }
    // V 12h módu dvanáctky + Ferrari
    return ['D', 'N', 'F', 'FO', 'F16', 'V', 'L', 'LD', '1/2'];
}

let state = JSON.parse(localStorage.getItem('smenarek_state_v181') || '{}');

if (!state.shifts) state.shifts = {};
if (!state.dayHours) state.dayHours = {};
if (!state.rates) state.rates = {};
if (!state.mode) state.mode = '12';
if (state.bonus_pct == null) state.bonus_pct = 10;
if (state.annual_bonus == null) state.annual_bonus = 0;
if (state.cafeteria_ok == null) state.cafeteria_ok = false;

if (!state.monthFunds) state.monthFunds = {};
if (!state.monthRates) state.monthRates = {};
if (!state.monthOvertime) state.monthOvertime = {};
if (!state.monthOTIn) state.monthOTIn = {};
if (!state.monthOTOut) state.monthOTOut = {};

if (!state.monthLunchPlus) state.monthLunchPlus = {};
if (!state.monthLunchMinus) state.monthLunchMinus = {};
if (!state.monthMealPlus) state.monthMealPlus = {};
if (!state.monthMealMinus) state.monthMealMinus = {};

if (!state.avg) {
    state.avg = {
        net1: null, h1: null, net2: null, h2: null, net3: null, h3: null, avg_manual: null
    };
}

if (!state.yearSummary) state.yearSummary = {};

let current = new Date();
let selectedDate = null;
let modalState = { dateStr: null, shift: '', hours: 0, isCustom: false };

const $ = id => document.getElementById(id);
const pad = n => n < 10 ? '0' + n : n;
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const ym = d => d.getFullYear() + '-' + pad(d.getMonth() + 1);
const md = d => pad(d.getMonth() + 1) + '-' + pad(d.getDate());

function daysIn(y, m) {
    return new Date(y, m + 1, 0).getDate();
}

function firstDay(y, m) {
    let n = new Date(y, m, 1).getDay();
    return n === 0 ? 7 : n;
}

const isW = d => [0, 6].includes(d.getDay());
const isSat = d => d.getDay() === 6;

const r2 = x => Math.round(x * 100) / 100;
const nval = v => (+v) || 0;

function money(x) {
    return (Math.round((x || 0) * 100) / 100).toLocaleString('cs-CZ', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }) + ' Kč';
}

function save() {
    localStorage.setItem('smenarek_state_v181', JSON.stringify(state));
}

async function setTodayNameday() {
    try {
        const d = new Date();
        const y = d.getFullYear();
        const m = ('0' + (d.getMonth() + 1)).slice(-2);
        const dd = ('0' + d.getDate()).slice(-2);
        const res = await fetch(`https://svatkyapi.cz/api/day?date=${y}-${m}-${dd}`);
        const data = await res.json();
        if ($('todayNameday')) {
            $('todayNameday').textContent = 'Svátek: ' + (data.name || '—');
        }
    } catch (e) {
        if ($('todayNameday')) {
            $('todayNameday').textContent = 'Svátek: —';
        }
    }
}

const HOLI_CACHE = {};
function easterSunday(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = 1 + ((h + l - 7 * m + 114) % 31);
    return new Date(year, month - 1, day);
}

function czechHolidays(year) {
    if (HOLI_CACHE[year]) return HOLI_CACHE[year];
    const fixed = ['01-01', '05-01', '05-08', '07-05', '07-06', '09-28', '10-28', '11-17', '12-24', '12-25', '12-26'];
    const set = new Set(fixed);
    const easter = easterSunday(year);
    const goodFriday = new Date(easter);
    goodFriday.setDate(easter.getDate() - 2);
    const easterMonday = new Date(easter);
    easterMonday.setDate(easter.getDate() + 1);
    set.add(pad(goodFriday.getMonth() + 1) + '-' + pad(goodFriday.getDate()));
    set.add(pad(easterMonday.getMonth() + 1) + '-' + pad(easterMonday.getDate()));
    HOLI_CACHE[year] = set;
    return set;
}

function isHoliday(dt) {
    return czechHolidays(dt.getFullYear()).has(md(dt));
}

function applyBackground() {
    const layer = $('bg-layer');
    if (!layer) return;
    let url = 'bg_12h.jpg';
    if (state.mode === '8') url = 'bg_8h.jpg';
    if (state.mode === '7.75') url = 'bg_775h.jpg';
    layer.style.backgroundImage = `url("backgrounds/${url}")`;
}

function updateHeader() {
    const today = new Date();
    const t = state.shifts[ymd(today)] || '—';
    let label = '—';
    if (t !== '—' && SHIFT_DEFS[t]) {
        if (t === 'R' && state.mode === '7.75') {
            label = 'R 05:45–14:01 (7.75h)';
        } else {
            label = SHIFT_DEFS[t].label;
        }
    }
    if ($('todayShift')) {
        $('todayShift').textContent = 'Dnes: ' + label;
    }
    setTodayNameday();
}

function getDefaultShiftHours(t) {
    const def = SHIFT_DEFS[t];
    if (!def) return 0;
    return state.mode === '7.75' ? def.mode775H : def.defaultH;
}

function getDayHours(dateStr, t) {
    if (state.dayHours && state.dayHours[dateStr] != null) {
        return nval(state.dayHours[dateStr]);
    }
    return getDefaultShiftHours(t);
}

function nextCode(cur) {
    const codes = ['', ...getModeCodes()];
    let idx = codes.indexOf(cur);
    if (idx === -1) return codes[1] || '';
    return codes[(idx + 1) % codes.length];
}

function setShift(dateStr, t, rerender = true) {
    if (t !== '' && !SHIFT_DEFS[t]) return;
    if (t === '') {
        delete state.shifts[dateStr];
        delete state.dayHours[dateStr];
    } else {
        state.shifts[dateStr] = t;
        // Při změně typu směny smažeme případné staré ruční hodiny z jiné směny
        delete state.dayHours[dateStr];
    }
    save();
    if (rerender) renderCalendar();
}

// ============================================================================
// RYCHLÝ EDITOR SMĚNY A HODIN (MODAL)
// ============================================================================

function openShiftModal(dateStr) {
    const curShift = state.shifts[dateStr] || getModeCodes()[0] || 'R';
    const hasCustom = state.dayHours[dateStr] != null;
    const curHours = hasCustom ? nval(state.dayHours[dateStr]) : getDefaultShiftHours(curShift);

    modalState = {
        dateStr,
        shift: curShift,
        hours: curHours,
        isCustom: hasCustom
    };

    const [yy, mm, dd] = dateStr.split('-');
    $('modalDateTitle').textContent = `Úprava dne ${parseInt(dd, 10)}. ${parseInt(mm, 10)}. ${yy}`;

    renderModalContent();
    $('shiftModal').classList.add('open');
}

function closeShiftModal() {
    $('shiftModal').classList.remove('open');
}

function renderModalContent() {
    const codes = getModeCodes();
    if (!codes.includes(modalState.shift) && SHIFT_DEFS[modalState.shift]) {
        codes.unshift(modalState.shift);
    }

    const def = SHIFT_DEFS[modalState.shift];
    $('modalShiftDesc').textContent = def
        ? `${def.label} • Základ: ${getDefaultShiftHours(modalState.shift)} h`
        : 'Vyber typ směny';

    $('modalShiftButtons').innerHTML = codes.map(code => {
        const active = code === modalState.shift ? 'active' : '';
        return `<button type="button" class="shift-btn ${active}" data-code="${code}">${code}</button>`;
    }).join('');

    $('modalShiftButtons').querySelectorAll('.shift-btn').forEach(btn => {
        btn.onclick = () => {
            const newCode = btn.dataset.code;
            modalState.shift = newCode;
            modalState.hours = getDefaultShiftHours(newCode);
            modalState.isCustom = false;
            renderModalContent();
        };
    });

    const baseH = getDefaultShiftHours(modalState.shift);
    const diff = r2(modalState.hours - baseH);
    let diffText = '';
    if (diff < 0) diffText = ` (${diff} h)`;
    else if (diff > 0) diffText = ` (+${diff} h)`;

    $('modalHoursDisplay').textContent = `${r2(modalState.hours)} h${diffText}`;
    $('modalCustomHours').value = r2(modalState.hours);
}

function bindModalEvents() {
    if (window._modalBound) return;
    window._modalBound = true;

    document.querySelectorAll('#shiftModal .step-btn').forEach(btn => {
        btn.onclick = () => {
            const delta = nval(btn.dataset.delta);
            const nextH = Math.max(0, Math.min(24, r2(modalState.hours + delta)));
            modalState.hours = nextH;
            modalState.isCustom = (nextH !== getDefaultShiftHours(modalState.shift));
            renderModalContent();
        };
    });

    $('modalCustomHours').oninput = e => {
        const val = Math.max(0, Math.min(24, nval(e.target.value)));
        modalState.hours = val;
        modalState.isCustom = (val !== getDefaultShiftHours(modalState.shift));
        const baseH = getDefaultShiftHours(modalState.shift);
        const diff = r2(val - baseH);
        $('modalHoursDisplay').textContent = `${r2(val)} h${diff !== 0 ? ` (${diff > 0 ? '+' : ''}${diff} h)` : ''}`;
    };

    $('modalResetHours').onclick = () => {
        const baseH = getDefaultShiftHours(modalState.shift);
        modalState.hours = baseH;
        modalState.isCustom = false;
        renderModalContent();
    };

    $('modalSaveBtn').onclick = () => {
        if (!modalState.dateStr) return;
        state.shifts[modalState.dateStr] = modalState.shift;
        const baseH = getDefaultShiftHours(modalState.shift);
        if (modalState.isCustom && r2(modalState.hours) !== r2(baseH)) {
            state.dayHours[modalState.dateStr] = r2(modalState.hours);
        } else {
            delete state.dayHours[modalState.dateStr];
        }
        selectedDate = modalState.dateStr;
        save();
        closeShiftModal();
        renderCalendar();
    };

    $('modalDeleteBtn').onclick = () => {
        if (modalState.dateStr) {
            setShift(modalState.dateStr, '', false);
        }
        closeShiftModal();
        renderCalendar();
    };

    $('modalCloseBtn').onclick = closeShiftModal;
    $('shiftModal').onclick = e => {
        if (e.target === $('shiftModal')) closeShiftModal();
    };
}

// ============================================================================
// VSTUPY A VÝPOČET STATISTIK A MEZD
// ============================================================================

function bindInputsOnce() {
    if (window._inputsBound) return;
    window._inputsBound = true;

    bindModalEvents();

    ['rate_base', 'rate_odpo', 'rate_noc', 'rate_vikend'].forEach(id => {
        const el = $(id);
        if (!el) return;
        if (id === 'rate_noc' && !state.rates[id]) state.rates[id] = 25;
        if (id === 'rate_vikend' && !state.rates[id]) state.rates[id] = 35;
        el.value = state.rates[id] ?? '';
        el.oninput = () => {
            state.rates[id] = el.value === '' ? null : nval(el.value);
            save();
            calcPay();
        };
    });

    const otEl = $('rate_nepretrzity');
    if (otEl) {
        otEl.oninput = e => {
            const key = ym(current);
            state.monthOvertime[key] = e.target.value === '' ? null : nval(e.target.value);
            save();
            calcPay();
        };
    }

    const otIn = $('ot_prev_in');
    if (otIn) {
        otIn.oninput = e => {
            const key = ym(current);
            state.monthOTIn[key] = e.target.value === '' ? null : nval(e.target.value);
            save();
            calcPay();
        };
    }

    const otOut = $('ot_prev_out');
    if (otOut) {
        otOut.oninput = e => {
            const key = ym(current);
            state.monthOTOut[key] = e.target.value === '' ? null : nval(e.target.value);
            save();
            calcPay();
        };
    }

    const monthFoodInputs = [
        ['lunch_plus', 'monthLunchPlus'],
        ['lunch_minus', 'monthLunchMinus'],
        ['meal_plus', 'monthMealPlus'],
        ['meal_minus', 'monthMealMinus']
    ];
    monthFoodInputs.forEach(([id, storeKey]) => {
        const el = $(id);
        if (!el) return;
        el.oninput = e => {
            const key = ym(current);
            state[storeKey][key] = e.target.value === '' ? null : Math.max(0, Math.round(nval(e.target.value)));
            save();
            calcPay();
        };
    });

    if ($('bonus_pct')) {
        $('bonus_pct').value = state.bonus_pct;
        $('bonus_pct').oninput = e => {
            state.bonus_pct = nval(e.target.value);
            save();
            calcPay();
        };
    }

    if ($('annual_bonus')) {
        $('annual_bonus').value = state.annual_bonus;
        $('annual_bonus').oninput = e => {
            state.annual_bonus = nval(e.target.value);
            save();
            calcPay();
        };
    }

    if ($('caf_check')) {
        $('caf_check').checked = !!state.cafeteria_ok;
        $('caf_check').onchange = e => {
            state.cafeteria_ok = e.target.checked;
            save();
            calcPay();
        };
    }

    const fbm = $('fund_bonus_month');
    if (fbm) {
        fbm.oninput = e => {
            const key = ym(current);
            state.monthFunds[key] = e.target.value === '' ? null : nval(e.target.value);
            save();
            calcPay();
        };
    }

    const rbm = $('rate_base_month');
    if (rbm) {
        rbm.oninput = e => {
            const key = ym(current);
            state.monthRates[key] = e.target.value === '' ? null : nval(e.target.value);
            save();
            calcPay();
        };
    }

    const fields = [
        ['avg_net1', 'net1'], ['avg_net2', 'net2'], ['avg_net3', 'net3'],
        ['avg_h1', 'h1'], ['avg_h2', 'h2'], ['avg_h3', 'h3'],
        ['avg_manual', 'avg_manual']
    ];
    fields.forEach(([id, key]) => {
        const el = $(id);
        if (!el) return;
        el.value = state.avg[key] ?? '';
        el.oninput = () => {
            state.avg[key] = el.value === '' ? null : nval(el.value);
            save();
            calcPay();
        };
    });

    if ($('prev')) {
        $('prev').onclick = () => {
            current.setMonth(current.getMonth() - 1);
            selectedDate = null;
            renderCalendar();
        };
    }
    if ($('next')) {
        $('next').onclick = () => {
            current.setMonth(current.getMonth() + 1);
            selectedDate = null;
            renderCalendar();
        };
    }
    if ($('editDayBtn')) {
        $('editDayBtn').onclick = () => {
            const target = selectedDate || ymd(new Date());
            openShiftModal(target);
        };
    }
    if ($('setToday')) {
        $('setToday').onclick = () => {
            const k = ymd(new Date());
            selectedDate = k;
            setShift(k, nextCode(state.shifts[k] || ''));
        };
    }
    if ($('clearDay')) {
        $('clearDay').onclick = () => {
            if (selectedDate) setShift(selectedDate, '');
        };
    }
    if ($('mode12')) {
        $('mode12').onclick = () => {
            state.mode = '12';
            save();
            renderCalendar();
        };
    }
    if ($('mode8')) {
        $('mode8').onclick = () => {
            state.mode = '8';
            save();
            renderCalendar();
        };
    }
    if ($('mode775')) {
        $('mode775').onclick = () => {
            state.mode = '7.75';
            save();
            renderCalendar();
        };
    }
}

function refreshMonthScopedInputs() {
    const key = ym(current);
    if ($('fund_bonus_month')) $('fund_bonus_month').value = state.monthFunds[key] ?? '';
    if ($('rate_base_month')) $('rate_base_month').value = state.monthRates[key] ?? '';
    if ($('rate_nepretrzity')) $('rate_nepretrzity').value = state.monthOvertime[key] ?? '';
    if ($('ot_prev_in')) $('ot_prev_in').value = state.monthOTIn[key] ?? '';
    if ($('ot_prev_out')) $('ot_prev_out').value = state.monthOTOut[key] ?? '';
    if ($('lunch_plus')) $('lunch_plus').value = state.monthLunchPlus[key] ?? '';
    if ($('lunch_minus')) $('lunch_minus').value = state.monthLunchMinus[key] ?? '';
    if ($('meal_plus')) $('meal_plus').value = state.monthMealPlus[key] ?? '';
    if ($('meal_minus')) $('meal_minus').value = state.monthMealMinus[key] ?? '';
}

function updateStats() {
    const y = current.getFullYear();
    const m = current.getMonth();
    const last = new Date(y, m + 1, 0);

    let dDay = 0, nDay = 0, vacDays = 0, docDays = 0;
    let hours = 0, nightH = 0, afterH = 0, weekendH = 0, holWorkedH = 0, hlukH = 0;
    let rDays = 0, oDays = 0, fDays = 0;
    let vacHours = 0, docHours = 0, unworkedHolHours = 0;
    let continuousH = 0;
    let workDaysCount = 0;

    for (let i = 1; i <= last.getDate(); i++) {
        const dt = new Date(y, m, i);
        const key = ymd(dt);
        const t = state.shifts[key];
        const isH = isHoliday(dt);
        const isWk = isW(dt);

        if (!isWk) {
            workDaysCount++;
            // Svátek mimo práci v pracovní den = 7.50 h
            if (isH && !t) {
                unworkedHolHours += 7.50;
            }
        }

        if (!t || !SHIFT_DEFS[t]) continue;

        const def = SHIFT_DEFS[t];
        const curH = getDayHours(key, t);
        const baseH = getDefaultShiftHours(t);
        const ratio = baseH > 0 ? Math.min(1, curH / baseH) : 1;

        if (t === 'V') {
            vacDays += 1;
            vacHours += curH;
        } else if (t === '1/2') {
            vacDays += 0.5;
            vacHours += curH; // 3.75 h
        } else if (t === 'L') {
            docDays += 1;
            docHours += curH; // 7.50 h
        } else if (t === 'LD') {
            vacDays += 0.5;
            docDays += 0.5;
            vacHours += curH / 2; // 3.75 h
            docHours += curH / 2; // 3.75 h
        } else if (def.isWork) {
            hours += curH;

            // Příplatky se při zkrácení směny (odchod dřív) poměrně oříznou
            if (t === 'O' || t === 'FO') {
                afterH += curH;
            } else if (def.afterH > 0) {
                afterH += def.afterH * ratio;
            }

            if (def.nightH > 0) {
                // U N (8h noční od 22:00) se při odchodu dřív krátí konec noci
                if (t === 'N' && curH < baseH) {
                    nightH += Math.max(0, def.nightH - (baseH - curH));
                } else {
                    nightH += def.nightH * ratio;
                }
            }

            if (def.hluk) {
                hlukH += curH;
            }

            if (isWk) weekendH += curH;
            if (isH) holWorkedH += curH;

            if (t === 'D') {
                dDay++;
                continuousH += curH;
            } else if (t === 'N') {
                nDay++;
                continuousH += curH;
                const nextDay = new Date(y, m, i + 1);
                if (isHoliday(nextDay) && curH >= 6) holWorkedH += 6;
            } else if (t === 'F' || t === 'FO' || t === 'F16') {
                fDays += (t === 'F16' ? 2 : 1);
            } else if (t === 'O') {
                oDays++;
            } else {
                rDays++;
            }
        }
    }

    const ymKey = ym(current);
    const otIn = nval(state.monthOTIn[ymKey]);
    const otOut = nval(state.monthOTOut[ymKey]);

    const monthFundHours = workDaysCount * 7.50;
    const totalRecognized = hours + vacHours + docHours + unworkedHolHours;
    const autoOT = Math.max(0, totalRecognized - monthFundHours);
    
    const finalOT = autoOT + otIn - otOut;
    const paidBaseHours = Math.max(0, hours + otIn - otOut);

    if ($('stats')) {
        $('stats').innerHTML = `R:${rDays} O:${oDays} F:${fDays} D:${dDay} N:${nDay} V:${vacDays} L:${docDays}<br>Odpracováno (dílna): <b>${r2(hours)}h</b> / Fond: <b>${monthFundHours}h</b>`;
    }

    if ($('substats')) {
        $('substats').style.display = 'block';
        $('substats').innerHTML = [
            `<div class="payline"><span>Odpolední hodiny</span><span><b>${r2(afterH)}</b> h</span></div>`,
            `<div class="payline"><span>Noční hodiny (22–6)</span><span><b>${r2(nightH)}</b> h</span></div>`,
            `<div class="payline"><span>Hlukové hodiny (6 Kč/h)</span><span><b>${r2(hlukH)}</b> h</span></div>`,
            `<div class="payline"><span>Víkendové hodiny</span><span><b>${r2(weekendH)}</b> h</span></div>`,
            `<div class="payline"><span>Nepřetržitý provoz (D+N)</span><span><b>${r2(continuousH)}</b> h</span></div>`,
            `<div class="payline"><span>Přesčas měsíc (nad fond)</span><span><b>${r2(autoOT)}</b> h</span></div>`,
            `<div class="payline"><span>Převody (+minulý / -příští)</span><span><b>+${otIn} / -${otOut}</b> h</span></div>`,
            `<div class="payline" style="color:var(--goodtext)"><span>Celkové zaplacené hodiny (základ)</span><span><b>${r2(paidBaseHours)}</b> h</span></div>`
        ].join('');
    }
    state._calc = {
        hours, paidBaseHours, vacHours, docHours, unworkedHolHours,
        afterH, nightH, hlukH, weekendH, continuousH, vacDays, docDays,
        holWorkedH, autoOT, finalOT, fDays, monthFundHours
    };
    save();
}

function avgRate() {
    const man = nval(state.avg.avg_manual);
    if (man > 0) {
        if ($('avg_info')) $('avg_info').innerHTML = `Průměr z pásky (ručně): <b>${money(man)}</b>`;
        return man;
    }
    const y = current.getFullYear();
    const m = current.getMonth();
    let sumNet = 0, sumHours = 0;
    for (let i = 1; i <= 3; i++) {
        let d = new Date(y, m - i, 1);
        let sy = d.getFullYear(), sm = d.getMonth();
        if (state.yearSummary[sy] && state.yearSummary[sy][sm]) {
            const h = state.yearSummary[sy][sm];
            sumNet += (h.net || 0);
            sumHours += (h.hours || 0);
        }
    }
    if (sumNet > 0 && sumHours > 0) {
        const calculatedAvg = sumNet / sumHours;
        if ($('avg_info')) $('avg_info').innerHTML = `Auto průměr z historie: <b>${calculatedAvg.toFixed(2)} Kč/h</b>`;
        return calculatedAvg;
    }
    if ($('avg_info')) $('avg_info').innerHTML = `Zadejte průměr z pásky!`;
    return 0; 
}

function calcPay() {
    const avg = avgRate();
    const C = state._calc || {
        hours: 0, paidBaseHours: 0, vacHours: 0, docHours: 0, unworkedHolHours: 0,
        afterH: 0, nightH: 0, hlukH: 0, weekendH: 0, continuousH: 0, vacDays: 0,
        docDays: 0, holWorkedH: 0, autoOT: 0, finalOT: 0, fDays: 0, monthFundHours: 0
    };
    const ymKey = ym(current);
    const effB = nval(state.monthRates[ymKey]) || nval(state.rates['rate_base']) || 148.50;
    const manualOT = nval(state.monthOvertime[ymKey]);

    const r = {
        b: effB,
        o: nval(state.rates['rate_odpo']) || 10,
        n: nval(state.rates['rate_noc']) || 25,
        v: nval(state.rates['rate_vikend']) || 35,
        nep: manualOT
    };

    const vacPay = avg * C.vacHours;
    const unworkedHolPay = avg * C.unworkedHolHours;
    const docPay = avg * C.docHours;

    const basePay = r.b * C.paidBaseHours;
    const holWorkedPay = avg * 1.25 * C.holWorkedH;
    
    const totalOT = C.finalOT + r.nep;
    const otExtraPay = (avg * 0.25) * totalOT;
    
    const weekPay = r.v * C.weekendH;
    const nightPay = r.n * C.nightH;
    const odpoPay = r.o * C.afterH;
    const hlukPay = C.hlukH * 6;
    const continuousPay = C.continuousH * 4;

    const currentMonth = current.getMonth();
    let annB = (currentMonth === 5 || currentMonth === 10) ? 7000 : nval(state.annual_bonus);

    const fund = nval(state.monthFunds[ymKey]);
    const primeP = basePay * (nval(state.bonus_pct) / 100);

    let mc = 0, lc = 0, satB = 0;
    for (let i = 1; i <= daysIn(current.getFullYear(), current.getMonth()); i++) {
        const dt = new Date(current.getFullYear(), current.getMonth(), i);
        const key = ymd(dt);
        const t = state.shifts[key];
        if (!t || !SHIFT_DEFS[t] || !SHIFT_DEFS[t].isWork) continue;

        const curH = getDayHours(key, t);
        if (curH < 3) continue; // Zákonný nárok na stravenku až od 3 odpracovaných hodin

        const noL = isSat(dt) || isHoliday(dt);

        if (t === 'N') {
            mc += (curH >= 9 ? 2 : 1);
        } else if (t === 'D') {
            if (isW(dt)) mc += (curH >= 9 ? 2 : 1);
            else {
                mc += 1;
                if (!noL) lc++; else if (curH >= 9) mc++;
            }
        } else if (t === 'F16') {
            mc += 1;
            if (curH >= 9) {
                if (!noL) lc += 1; else mc += 1;
            }
        } else if (t === 'O' || t === 'FO') {
            mc += 1;
        } else if (t === 'R' || t === 'RJ' || t === 'F') {
            if ((t === 'R' || t === 'RJ') && isSat(dt)) satB += 500;
            if (isW(dt) || isHoliday(dt)) {
                mc += 1;
            } else {
                if (!noL) lc++; else mc++;
            }
        }
    }

    const lPlus = nval(state.monthLunchPlus[ymKey]);
    const lMinus = nval(state.monthLunchMinus[ymKey]);
    const mPlus = nval(state.monthMealPlus[ymKey]);
    const mMinus = nval(state.monthMealMinus[ymKey]);

    lc = Math.max(0, lc + lPlus - lMinus);
    mc = Math.max(0, mc + mPlus - mMinus);

    const mealDeduct = mc * MEAL_DEDUCT;
    const lunchDeduct = lc * LUNCH_DEDUCT;
    
    const gross = basePay + odpoPay + nightPay + weekPay + holWorkedPay + otExtraPay + primeP + vacPay + docPay + unworkedHolPay + annB + fund + satB + hlukPay + continuousPay;

    const soc = Math.ceil(gross * 0.071);
    const hlth = Math.ceil(gross * 0.045);

    const taxBase = Math.ceil(gross / 100) * 100;
    const tax = Math.max(0, Math.ceil(taxBase * 0.15) - 2570);

    const net = gross - soc - hlth - tax - (mealDeduct + lunchDeduct);

    if ($('pay')) {
        $('pay').innerHTML = [
            ['Čerpání dovolené', money(vacPay)],
            ['Svátek - náhrada', money(unworkedHolPay)],
            ['Náhrada - návštěva lékaře', money(docPay)],
            ['Mzda časová přímá (' + r2(C.paidBaseHours) + 'h)', money(basePay)],
            ['Práce ve svátek 125%', money(holWorkedPay)],
            ['Příplatek za přesčas 25% (' + r2(totalOT) + 'h)', money(otExtraPay)],
            ['Přípl. za práci v So Ne', money(weekPay)],
            ['Přípl. za práci v noci', money(nightPay)],
            ['Přípl. za II. směnu', money(odpoPay)],
            ['Přípl. za obtížné prac. podmínky (' + r2(C.hlukH) + 'h)', money(hlukPay)],
            ['Přípl. za práci v nepřetržitém režimu', money(continuousPay)],
            ['Přípl. za ranní směny v sobotu', money(satB)],
            ['Odměna z fondu vedoucího', money(fund)],
            ['Prémie k časové mzdě přímé (' + (state.bonus_pct || 0) + '%)', money(primeP)],
            ['Motivační odměna', money(annB)],
            ['Obědy Gastro (' + lc + ' ks)', '− ' + money(lunchDeduct)],
            ['Stravenky ks (' + mc + ' ks)', '− ' + money(mealDeduct)]
        ].map(([k, v]) => `<div class="payline"><span>${k}</span><span><b>${v}</b></span></div>`).join('');
    }

    $('gross').textContent = '💼 Hrubá mzda: ' + money(gross);
    $('net').textContent = '💵 Čistá mzda (odhad): ' + money(net);
    $('meal').textContent = '🍽️ Stravenky: ' + mc + ' ks — ' + money(mc * MEAL_INFO_VALUE);
    const cafVal = state.cafeteria_ok ? '1 000,00 Kč' : '0,00 Kč';
    if ($('cafInfo')) {
        $('cafInfo').innerHTML = `🎁 Cafeterie: <b>${cafVal}</b>`;
    }
    state.yearSummary[current.getFullYear()] = state.yearSummary[current.getFullYear()] || {};
    state.yearSummary[current.getFullYear()][current.getMonth()] = { gross, net, hours: C.hours, mealCount: mc, mealValue: mc * MEAL_INFO_VALUE, ts: Date.now() };
    save();
    renderYearSummary();
}

function renderYearSummary() {
    const box = $('yearSummary');
    if (!box) return;
    const y = current.getFullYear();
    const rows = state.yearSummary[y] || {};
    const months = Object.keys(rows).map(k => +k).sort((a, b) => a - b);
    let sG = 0, sN = 0, sMC = 0, sMV = 0;
    months.forEach(m => {
        sG += (rows[m].gross || 0);
        sN += (rows[m].net || 0);
        sMC += (rows[m].mealCount || 0);
        sMV += (rows[m].mealValue || 0);
    });
    box.innerHTML = `<hr><div class="payline"><span>Hrubá (rok ${y})</span><span><b>${money(sG)}</b></span></div><div class="payline"><span>Čistá (rok ${y})</span><span><b>${money(sN)}</b></span></div><div class="payline"><span>Stravenky (rok ${y})</span><span><b>${sMC} ks — ${money(sMV)}</b></span></div>`;
}

function renderCalendar() {
    document.body.className = state.mode === '8' ? 'mode8' : (state.mode === '7.75' ? 'mode775' : '');
    if ($('mode12')) $('mode12').classList.toggle('active-mode', state.mode === '12');
    if ($('mode8')) $('mode8').classList.toggle('active-mode', state.mode === '8');
    if ($('mode775')) $('mode775').classList.toggle('active-mode', state.mode === '7.75');

    applyBackground();
    const y = current.getFullYear();
    const m = current.getMonth();
    const total = daysIn(y, m);
    const start = firstDay(y, m) - 1;
    const todayKey = ymd(new Date());

    $('monthLabel').textContent = new Date(y, m).toLocaleString('cs-CZ', { month: 'long', year: 'numeric' });
    let html = `<thead><tr>${["Po", "Út", "St", "Čt", "Pá", "So", "Ne"].map(d => `<th>${d}</th>`).join("")}</tr></thead><tbody>`;
    let day = 1;
    for (let r = 0; r < 6; r++) {
        html += "<tr>";
        for (let c = 0; c < 7; c++) {
            if ((r === 0 && c < start) || day > total) {
                html += "<td></td>";
                continue;
            }
            const dt = new Date(y, m, day);
            const key = ymd(dt);
            const t = state.shifts[key] || "";
            const cssClass = t === '1/2' ? 'HALF' : t;
            
            const isCustom = (state.dayHours && state.dayHours[key] != null);
            const customVal = isCustom ? state.dayHours[key] : null;

            html += `<td data-date="${key}" class="${cssClass} ${selectedDate === key ? 'selected' : ''} ${key === todayKey ? 'today' : ''}">
                 <div class="daynum">${day}${isHoliday(dt) ? ' 🎌' : ''}</div>
                 ${t ? `<span class="badge">${t}</span>` : ''}
                 ${isCustom ? `<span class="edited-hours">${customVal}h</span><span class="edited-icon">⏱️</span>` : ''}
               </td>`;
            day++;
        }
        html += "</tr>";
        if (day > total) break;
    }
    $('cal').innerHTML = html + "</tbody>";

    $('cal').querySelectorAll('td[data-date]').forEach(td => {
        let pressTimer = null;
        let longPressed = false;

        td.addEventListener('touchstart', () => {
            longPressed = false;
            pressTimer = setTimeout(() => {
                longPressed = true;
                selectedDate = td.dataset.date;
                openShiftModal(td.dataset.date);
            }, 420);
        }, { passive: true });

        td.addEventListener('touchend', () => clearTimeout(pressTimer));
        td.addEventListener('touchmove', () => clearTimeout(pressTimer));

        td.onclick = () => {
            if (longPressed) return;
            const dateStr = td.dataset.date;
            if (selectedDate === dateStr && state.shifts[dateStr]) {
                // Druhé klepnutí na již vybraný den otevře rychlý editor
                openShiftModal(dateStr);
            } else {
                selectedDate = dateStr;
                setShift(dateStr, nextCode(state.shifts[dateStr] || ''));
            }
        };
    });

    updateStats();
    updateHeader();
    bindInputsOnce();
    refreshMonthScopedInputs();
    calcPay();
}

renderCalendar();
