/********************************************************************
 * BehStats.gs — สถิติคะแนนความประพฤติรายปี (ส่วนล่างของแดชบอร์ด)
 *  - ปีที่ผ่านมา: ตัวเลขรวมรายระดับชั้น (ไม่มีรายชื่อ) จากชีต BehaviorYearStats หรือค่าตั้งต้น BEH_YEAR_SEED
 *  - ปีปัจจุบัน: คำนวณสดจาก summary_ (คะแนนคงเหลือ) + BehaviorLog (ครั้งที่หัก)
 *    บวกจำนวนครั้งที่หักภาค 1/2569 จากระบบเดิม (BEH_EVENT_CARRY) เพราะ Shield มีเพียงยอดยกมา
 *  - ตัวชี้วัดหลัก: นักเรียนคะแนนไม่เกิน 70 (ตรงกับตาราง "สรุปคะแนนความประพฤติ" เดิมของโรงเรียน)
 ********************************************************************/

/** year, grade, n, avg, ded, le70, events, full(≥100), b50_69, b30_49, b_lt30, sev_5, sev_10, sev_15_25, sev_30 — จากไฟล์ระบบเดิม 2567, 2568 */
var BEH_YEAR_SEED = [
  ['2567', 'ม.1', 235, 90.0, 158, 22, 379, 77, 9, 5, 1, 357, 3, 3, 16],
  ['2567', 'ม.2', 228, 85.3, 185, 36, 601, 48, 18, 5, 4, 583, 4, 0, 14],
  ['2567', 'ม.3', 231, 71.5, 207, 77, 1089, 27, 26, 20, 20, 1006, 27, 17, 39],
  ['2567', 'ม.4', 199, 90.8, 108, 20, 358, 91, 6, 7, 0, 354, 3, 0, 1],
  ['2567', 'ม.5', 190, 82.7, 156, 34, 482, 34, 15, 10, 4, 417, 15, 32, 18],
  ['2567', 'ม.6', 199, 78.9, 159, 58, 746, 49, 27, 15, 9, 682, 36, 14, 14],
  ['2568', 'ม.1', 239, 96.3, 90, 3, 148, 149, 0, 0, 0, 132, 6, 10, 0],
  ['2568', 'ม.2', 233, 82.4, 172, 56, 630, 61, 22, 18, 4, 570, 12, 23, 25],
  ['2568', 'ม.3', 220, 75.1, 197, 68, 991, 24, 22, 22, 11, 951, 9, 22, 9],
  ['2568', 'ม.4', 184, 94.6, 68, 10, 169, 116, 4, 2, 0, 154, 2, 13, 0],
  ['2568', 'ม.5', 193, 84.4, 135, 38, 558, 58, 19, 7, 5, 541, 2, 11, 4],
  ['2568', 'ม.6', 187, 70.9, 165, 73, 811, 22, 31, 15, 15, 688, 21, 87, 15]
];
/** ครั้งที่หักภาคเรียนที่ 1/2569 (ระบบเดิม): year, grade, events, sev_5, sev_10, sev_15_25, sev_30 */
var BEH_EVENT_CARRY = [
  ['2569', 'ม.1', 216, 205, 2, 6, 3],
  ['2569', 'ม.2', 355, 329, 6, 16, 4],
  ['2569', 'ม.3', 1061, 973, 21, 40, 27],
  ['2569', 'ม.4', 175, 169, 1, 5, 0],
  ['2569', 'ม.5', 247, 225, 6, 16, 0],
  ['2569', 'ม.6', 678, 652, 6, 16, 4]
];
var BEH_COLS = ['year', 'grade', 'n', 'avg', 'ded', 'le70', 'events', 'full', 'b50_69', 'b30_49', 'b_lt30', 'sev_5', 'sev_10', 'sev_15_25', 'sev_30'];

function behSev_(p) { p = Math.abs(p); return p <= 5 ? 'sev_5' : p <= 10 ? 'sev_10' : p < 30 ? 'sev_15_25' : 'sev_30'; }

/** สถิติปีปัจจุบัน (คำนวณสด) รายระดับชั้น */
function behYearLive_(year) {
  var by = {}, carry = {}, ev = {}, dedIds = {}, gOf = {};
  BEH_EVENT_CARRY.forEach(function (c) { if (c[0] === year) carry[c[1]] = c; });
  summary_().forEach(function (s) { gOf[s.id] = s.g; });
  rows_('BehaviorLog').forEach(function (b) {
    if (b.year !== year || b.status === 'void' || num_(b.points) >= 0) return;
    var g = gOf[b.student_id]; if (!g) return;
    dedIds[b.student_id] = 1;
    if (b.item_id === 'OPEN') return;                // ยอดยกมา: นับว่าเคยถูกหัก แต่ไม่นับเป็นครั้ง
    var e = ev[g] = ev[g] || { events: 0, sev_5: 0, sev_10: 0, sev_15_25: 0, sev_30: 0 };
    e.events++; e[behSev_(num_(b.points))]++;
  });
  summary_().forEach(function (s) {
    var x = by[s.g] = by[s.g] || { year: year, grade: s.g, n: 0, sum: 0, ded: 0, le70: 0, full: 0, b50_69: 0, b30_49: 0, b_lt30: 0 };
    var sc = num_(s.score);
    x.n++; x.sum += sc;
    if (dedIds[s.id] || sc < 100) x.ded++;
    if (sc <= 70) x.le70++;
    if (sc >= 100) x.full++; else if (sc >= 70) {} else if (sc >= 50) x.b50_69++; else if (sc >= 30) x.b30_49++; else x.b_lt30++;
  });
  return Object.keys(by).map(function (g) {
    var x = by[g], e = ev[g] || {}, c = carry[g] || [];
    x.avg = x.n ? round1_(x.sum / x.n) : 0; delete x.sum;
    x.events = (e.events || 0) + (c[2] || 0);
    x.sev_5 = (e.sev_5 || 0) + (c[3] || 0); x.sev_10 = (e.sev_10 || 0) + (c[4] || 0);
    x.sev_15_25 = (e.sev_15_25 || 0) + (c[5] || 0); x.sev_30 = (e.sev_30 || 0) + (c[6] || 0);
    return x;
  });
}

/** ข้อมูลปีที่ผ่านมา: ชีต BehaviorYearStats มาก่อน ค่าตั้งต้นเติมปีที่ยังไม่มี */
function behYearStored_() {
  var out = {};
  BEH_YEAR_SEED.forEach(function (r) { var o = {}; BEH_COLS.forEach(function (c, i) { o[c] = r[i]; }); (out[o.year] = out[o.year] || {})[o.grade] = o; });
  var sheetYears = {};
  rows_('BehaviorYearStats').forEach(function (r) {
    if (!r.year || !r.grade) return;
    if (!sheetYears[r.year]) { sheetYears[r.year] = 1; out[r.year] = {}; }
    var o = {}; BEH_COLS.forEach(function (c) { o[c] = c === 'year' || c === 'grade' ? r[c] : num_(r[c]); });
    out[r.year][r.grade] = o;
  });
  return out;
}

/** API: สถิติ 3 ปีล่าสุด (ปีปัจจุบันคำนวณสด) */
function behStats_() {
  var cur = year_(), stored = behYearStored_(), years = Object.keys(stored).filter(function (y) { return y !== cur; }).sort();
  var res = years.slice(-2).map(function (y) {
    return { year: y, current: false, grades: Object.keys(stored[y]).sort().map(function (g) { return stored[y][g]; }) };
  });
  res.push({ year: cur, current: true, grades: behYearLive_(cur).sort(function (a, b) { return a.grade.localeCompare(b.grade, 'th'); }) });
  return res;
}

/** เก็บสถิติปีปัจจุบันลงชีต (เรียกตอนเริ่มปีการศึกษาใหม่) */
function behSnapshot_(year) {
  if (rows_('BehaviorYearStats').some(function (r) { return r.year === year; })) return 0;
  var rows = behYearLive_(year).map(function (x) { var o = {}; BEH_COLS.forEach(function (c) { o[c] = x[c]; }); o.saved_at = now_(); return o; });
  append_('BehaviorYearStats', rows);
  return rows.length;
}
