// ============================================================================
// Směnářek 1.8.3 – KOMPLETNÍ FULL VERZE (Hanuman & Family Edition)
// ============================================================================

const MEAL_DEDUCT = 40;
const LUNCH_DEDUCT = 40;
const MEAL_INFO_VALUE = 110;

const MAP12 = { 
    D: 'D 05:45–18:01', 
    N: 'N 17:45–06:01', 
    V: 'Dovolená',
    L: 'Lékař',
    LD: 'Lékař / Dovolená',
    '1/2': 'Půldenní 1/2'
};

const MAP8 = { 
    R: 'R 06:00–14:31', 
    RJ: 'RJ 05:45–14:16',
    V: 'Dovolená',
    L: 'Lékař',
    LD: 'Lékař / Dovolená',
    '1/2': 'Půldenní 1/2'
};

const MAP775 = { 
    R: 'R 05:45–14:01', 
    RJ: 'RJ 05:45–14:16',
    O: 'O 13:45–22:01', 
    F: 'F 05:45–14:01 (Hluk)',
    FO: 'FO 13:45–22:01 (Hluk+Stravenka)',
    F16: 'F16 05:45–22:01 (Hluk+Oběd+Strav)',
    V: 'Dovolená',
    L: 'Lékař',
    LD: 'Lékař / Dovolená',
    '1/2': 'Půldenní 1/2'
};

let state = JSON.parse(localStorage.getItem('smenarek_state_v181') || '{}');

if (!state.shifts) state.shifts = {};
if (!state.dayHours) state.dayHours = {};
if (!state.dayLunch) state.dayLunch = {}; // Ruční přepsání oběda: true = má oběd, false = bez oběda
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

if (!state.avg) {
    state.avg = {
        net1: null, 
        h1: null, 
        net2: null, 
        h2: null, 
        net3: null, 
        h3: null, 
        avg_manual: null
    };
}

if (!state.yearSummary) state.yearSummary = {};

let current = new Date();
let selectedDate = null;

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

function rShiftNightH(dt) {
    return 0;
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
    if (t !== '—') {
        if (t === 'R') {
            if (state.mode === '7.75') label = 'R 05:45–14:01';
            else label = isW(today) ? 'R 05:00–13:15' : 'R 06:00–14:31';
        } else if (t === 'RJ') {
            label = 'RJ 05:45–14:16';
        } else if (t === 'F') {
            label = 'F 05:45–14:01 (Hluk)';
        } else {
            label = (state.mode === '7.75' ? MAP775[t] : (state.mode === '8' ? MAP8[t] : MAP12[t])) || t;
        }
    }
    if ($('todayShift')) {
        $('todayShift').textContent = 'Dnes: ' + label;
    }
    setTodayNameday();
}

function nextCode(cur) {
    const codes = ["", "R", "RJ", "O", "D", "N", "F", "FO", "F16", "V", "L", "LD", "1/2"];
    let idx = codes.indexOf(cur);
    return codes[(idx + 1) % codes.length];
}

function setShift(dateStr, t, rerender = true) {
    const valid = ['R', 'RJ', 'O', 'D', 'N', 'F', 'FO', 'F16', 'V', 'L', 'LD', '1/2', ''];
    if (!valid.includes(t)) return;
    if (t === '') {
        delete state.shifts[dateStr];
        delete state.dayHours[dateStr];
        if (state.dayLunch) delete state.dayLunch[dateStr];
    } else {
        state.shifts[dateStr] = t;
    }
    save();
    if (rerender) renderCalendar();
}

// Výchozí nárok na stravenku a oběd pro daný den a směnu
function getDefaultDayMeals(dt, t) {
    if (!t || t === 'V' || t === 'L' || t === 'LD') return { mc: 0, lc: 0 };
    const noL = isSat(dt) || isHoliday(dt);
    let mc = 0, lc = 0;

    if (t === 'N') {
        mc = 2;
    } else if (t === 'D') {
        if (isW(dt)) mc = 2;
        else { mc = 1; if (!noL) lc = 1; else mc += 1; }
    } else if (t === 'R' || t === 'RJ' || t === 'O' || t === 'F' || t === 'FO' || t === 'F16' || t === '1/2') {
        if (t === 'FO') {
            mc = 1;
        } else if (t === 'F16') {
            mc = 1; lc = 1;
        } else if (state.mode === '7.75') {
            if (t === 'O' || t === 'F') mc = 1;
            else if (t === 'R' || t === 'RJ') {
                if (isW(dt)) mc = 1;
                else if (!isHoliday(dt)) {
                    if (!noL) lc = 1; else mc = 1;
                }
            }
        } else {
            if (isW(dt)) mc = 1;
            else if (!isHoliday(dt)) {
                if (!noL) lc = 1; else mc = 1;
            }
        }
    }
    return { mc, lc };
}

// Výsledný počet stravenek a obědů po zohlednění ručního přepínače
function getEffectiveDayMeals(dt, dateStr, t) {
    const def = getDefaultDayMeals(dt, t);
    let lc = def.lc;
    if (state.dayLunch && state.dayLunch[dateStr] !== undefined) {
        lc = state.dayLunch[dateStr] ? 1 : 0;
    }
    return { mc: def.mc, lc };
}

function toggleDayLunch(dateStr) {
    if (!dateStr || !state.shifts[dateStr]) return;
    const parts = dateStr.split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    const t = state.shifts[dateStr];
    const currentEffective = getEffectiveDayMeals(dt, dateStr, t).lc > 0;
    const nextState = !currentEffective;
    const defState = getDefaultDayMeals(dt, t).lc > 0;

    if (!state.dayLunch) state.dayLunch = {};
    if (nextState === defState) {
        delete state.dayLunch[dateStr];
    } else {
        state.dayLunch[dateStr] = nextState;
    }
    save();
    renderCalendar();
}

function updateLunchButtonLabel() {
    const btn = $('toggleLunch');
    if (!btn) return;
    if (!selectedDate || !state.shifts[selectedDate]) {
        btn.textContent = '🍽️ Oběd';
        btn.style.opacity = '0.6';
        return;
    }
    btn.style.opacity = '1';
    const parts = selectedDate.split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    const hasLunch = getEffectiveDayMeals(dt, selectedDate, state.shifts[selectedDate]).lc > 0;
    btn.textContent = hasLunch ? '🍽️ Oběd: ANO' : '🚫 Oběd: NE';
}

function getDefaultShiftHours(t) {
    if (t === 'RJ') return 8.0;
    if (t === '1/2') return 4.0;
    if (t === 'F16') return 16.25;
    if (t === 'D' || t === 'N') return 11.25;
    if (t === 'R' || t === 'O' || t === 'F' || t === 'FO') return state.mode === '8' ? 8.0 : 7.75;
    if (t === 'V' || t === 'L' || t === 'LD') return 7.50; 
    return 0;
}

function getDayHours(dateStr, t) {
    if (state.dayHours && state.dayHours[dateStr] != null) {
        return nval(state.dayHours[dateStr]);
    }
    return getDefaultShiftHours(t);
}

function bindInputsOnce() {
    if (window._inputsBound) return;
    window._inputsBound = true;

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
    if ($('setToday')) {
        $('setToday').onclick = () => {
            const k = ymd(new Date());
            selectedDate = k;
            setShift(k, nextCode(state.shifts[k] || ''));
        };
    }
    if ($('toggleLunch')) {
        $('toggleLunch').onclick = () => {
            if (selectedDate) {
                toggleDayLunch(selectedDate);
            } else {
                alert('Nejdřív klikni v kalendáři na den se směnou, u kterého chceš oběd odebrat nebo přidat.');
            }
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
}

function updateStats() {
    const y = current.getFullYear();
    const m = current.getMonth();
    const last = new Date(y, m + 1, 0);

    let dDay = 0, nDay = 0, vacDays = 0, docDays = 0, hours = 0, nightH = 0, afterH = 0, weekendH = 0, holWorkedH = 0, rDays = 0, oDays = 0, fDays = 0;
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
            if (isH && (!t || t === 'V' || t === 'L' || t === 'LD')) {
                if (!t) unworkedHolHours += 7.50;
            }
        }

        if (!t) continue;
        
        let curH = getDayHours(key, t);

        if (t === 'V') { 
            vacDays++; vacHours += curH; 
        } else if (t === 'L') { 
            docDays++; docHours += curH; 
        } else if (t === 'LD') { 
            vacDays += 0.5; docDays += 0.5; vacHours += (curH / 2); docHours += (curH / 2);
        } else if (t === 'R' || t === 'RJ' || t === 'O' || t === 'F' || t === 'FO' || t === 'F16' || t === '1/2') {
            if (t === 'F' || t === 'FO' || t === 'F16') {
                fDays += (t === 'F16' ? 2 : 1); 
                hours += curH; 
                afterH += (t === 'F' ? 0 : 7.75);
                if (isH) holWorkedH += curH;
                if (isWk) weekendH += curH;
            } else {
                if (t === 'O') oDays++; else rDays++;
                hours += curH;
                if (t === 'O') afterH += 7.75;

                if (t === 'RJ') {
                    nightH += 0.25;
                } else {
                    nightH += rShiftNightH(dt);
                }

                if (isWk) weekendH += curH;
                if (isH) holWorkedH += curH;
            }
        } else if (t === 'D') {
            dDay++; hours += curH; afterH += 3.75; continuousH += curH;
            if (isWk) weekendH += curH; 
            if (isH) holWorkedH += curH;
        } else if (t === 'N') {
            nDay++; hours += curH; afterH += 4; nightH += 7.25; continuousH += curH;
            if (isWk) weekendH += curH; 
            if (isH) holWorkedH += curH;
            const nextDay = new Date(y, m, i + 1);
            if (isHoliday(nextDay)) holWorkedH += 6;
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
            `<div class="payline"><span>Víkendové hodiny</span><span><b>${r2(weekendH)}</b> h</span></div>`,
            `<div class="payline"><span>Nepřetržitý provoz (D+N)</span><span><b>${r2(continuousH)}</b> h</span></div>`,
            `<div class="payline"><span>Přesčas měsíc (nad fond)</span><span><b>${r2(autoOT)}</b> h</span></div>`,
            `<div class="payline"><span>Převody (+minulý / -příští)</span><span><b>+${otIn} / -${otOut}</b> h</span></div>`,
            `<div class="payline" style="color:var(--goodtext)"><span>Celkové zaplacené hodiny (základ)</span><span><b>${r2(paidBaseHours)}</b> h</span></div>`
        ].join('');
    }
    state._calc = { hours, paidBaseHours, vacHours, docHours, unworkedHolHours, afterH, nightH, weekendH, continuousH, vacDays, docDays, holWorkedH, autoOT, finalOT, fDays, monthFundHours };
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
    const C = state._calc || { hours: 0, paidBaseHours: 0, vacHours: 0, docHours: 0, unworkedHolHours: 0, afterH: 0, nightH: 0, weekendH: 0, continuousH: 0, vacDays: 0, docDays: 0, holWorkedH: 0, autoOT: 0, finalOT: 0, fDays: 0, monthFundHours: 0 };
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
    const hlukPay = C.fDays * (7.75 * 6);                     
    const continuousPay = C.continuousH * 4;

    const currentMonth = current.getMonth();
    let annB = 0;
    if (currentMonth === 5 || currentMonth === 10) {
        annB = 7000;
    } else {
        annB = nval(state.annual_bonus);
    }

    const fund = nval(state.monthFunds[ymKey]);               
    const primeP = basePay * (nval(state.bonus_pct) / 100);   

    let mc = 0, lc = 0, satB = 0;
    for (let i = 1; i <= daysIn(current.getFullYear(), current.getMonth()); i++) {
        const dt = new Date(current.getFullYear(), current.getMonth(), i);
        const dateStr = ymd(dt);
        const t = state.shifts[dateStr];
        if (!t || t === 'V' || t === 'L' || t === 'LD') continue;

        if ((t === 'R' || t === 'RJ') && isSat(dt)) satB += 500;

        const dayMeals = getEffectiveDayMeals(dt, dateStr, t);
        mc += dayMeals.mc;
        lc += dayMeals.lc;
    }

    const mealDeduct = mc * MEAL_DEDUCT;                      
    const lunchDeduct = lc * LUNCH_DEDUCT;                    
    
    // 1. Hrubá mzda (bez cafeterie, která jde mimo výplatu na účet)
    const gross = basePay + odpoPay + nightPay + weekPay + holWorkedPay + otExtraPay + primeP + vacPay + docPay + unworkedHolPay + annB + fund + satB + hlukPay + continuousPay;

    // 2. Základ pro odvody a daň zahrnuje i cafeterii (1 000 Kč), stejně jako Elanor v Madetě
    const cafGross = state.cafeteria_ok ? 1000 : 0;
    const taxGross = gross + cafGross;

    // 3. Odvody zaměstnance (7,1 % sociální + 4,5 % zdravotní)
    const soc = Math.ceil(taxGross * 0.071);
    const hlth = Math.ceil(taxGross * 0.045);

    // 4. Záloha na daň z příjmu (15 % ze základu zaokrouhleného na stokoruny nahoru, minus sleva 2 570 Kč)
    const taxBase = Math.ceil(taxGross / 100) * 100;
    const tax = Math.max(0, Math.ceil(taxBase * 0.15) - 2570);

    // 5. Čistá mzda (před odečtem jídla) a finální částka k výplatě na účet (po odečtu obědů a stravenek)
    const netBeforeFood = gross - soc - hlth - tax;
    const net = netBeforeFood - (mealDeduct + lunchDeduct);

    if ($('pay')) {
        $('pay').innerHTML = [
            ['Čerpání dovolené', money(vacPay)],
            ['Svátek - náhrada', money(unworkedHolPay)],
            ['Náhrada - návštěva lékaře', money(docPay)],
            ['Mzda časová přímá (' + r2(C.paidBaseHours) + 'h)', money(basePay)],
            ['Práce ve svátek 125%', money(holWorkedPay)],
            ['Příplatek za přesčas 25% (' + r2(totalOT) + 'h)', money(otExtraPay)],
            ['Přípl. za práci v So Ne 40,-', money(weekPay)],
            ['Přípl. za práci v noci - 30', money(nightPay)],
            ['Přípl. za II. směnu - 10', money(odpoPay)],
            ['Přípl. za obtížné prac. podmínky', money(hlukPay)],
            ['Přípl. za práci v nepřetržitém režimu', money(continuousPay)],
            ['Přípl. za ranní směny v sobotu', money(satB)],
            ['Odměna z fondu vedoucího', money(fund)],
            ['Prémie k časové mzdě přímé (' + (state.bonus_pct || 0) + '%)', money(primeP)],
            ['Motivační odměna', money(annB)],
            ['Obědy Gastro (' + lc + ' ks) — z čisté', '− ' + money(lunchDeduct)],
            ['Stravenky ks (' + mc + ' ks) — z čisté', '− ' + money(mealDeduct)]
        ].map(([k, v]) => `<div class="payline"><span>${k}</span><span><b>${v}</b></span></div>`).join('');
    }

    $('gross').textContent = '💼 Hrubá mzda: ' + money(gross);
    if ($('netBefore')) $('netBefore').textContent = '🧾 Čistá mzda (před jídlem): ' + money(netBeforeFood);
    $('net').textContent = '💵 K výplatě na účet: ' + money(net);
    $('meal').textContent = '🍽️ Stravenky: ' + mc + ' ks — ' + money(mc * 110);
    const cafVal = state.cafeteria_ok ? '1 000,00 Kč' : '0,00 Kč';
    if ($('cafInfo')) {
        $('cafInfo').innerHTML = `🎁 Cafeterie: <b>${cafVal}</b>`;
    }
    state.yearSummary[current.getFullYear()] = state.yearSummary[current.getFullYear()] || {};
    state.yearSummary[current.getFullYear()][current.getMonth()] = { gross, net, hours: C.hours, mealCount: mc, mealValue: mc * 110, ts: Date.now() };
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

            let lunchBadge = '';
            if (t && state.dayLunch && state.dayLunch[key] !== undefined) {
                lunchBadge = state.dayLunch[key] ? '<div class="lunch-icon" title="Oběd přidán">🍽️</div>' : '<div class="lunch-icon" title="Bez oběda">🚫</div>';
            }

            html += `<td data-date="${key}" class="${cssClass} ${selectedDate === key ? 'selected' : ''} ${key === todayKey ? 'today' : ''}">
                 ${lunchBadge}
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
        td.onclick = () => {
            const dateStr = td.dataset.date;
            
            if (selectedDate === dateStr && state.shifts[dateStr]) {
                const curH = getDayHours(dateStr, state.shifts[dateStr]);
                const inputVal = prompt(`Upravit odpracované hodiny pro ${dateStr} (směna ${state.shifts[dateStr]}):\n(Nechte prázdné pro návrat k původním hodinám)`, curH);
                
                if (inputVal !== null) {
                    if (inputVal.trim() === '') {
                        delete state.dayHours[dateStr];
                    } else {
                        state.dayHours[dateStr] = nval(inputVal);
                    }
                    save();
                    renderCalendar();
                } else {
                    selectedDate = null;
                    renderCalendar();
                }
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
    updateLunchButtonLabel();
    calcPay();
}

renderCalendar();
