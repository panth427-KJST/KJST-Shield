/********************************************************************
 * Cert.gs — ใบรับรองความประพฤติ
 *  - ระดับความประพฤติตามคะแนนปัจจุบัน (certRules_ / summary_) · ระดับที่ issue = false ออกไม่ได้
 *  - เลขที่ รป. ปปปป/NNNN ต่อเนื่องรายปีการศึกษา · ทะเบียนคุมในชีต CertLog
 *  - วันเกิด/ชื่อบิดา/ชื่อมารดา: จาก DMC (นำเข้า) แก้ได้ในหน้าต่างออกใบรับรอง
 *  - สิทธิ์ cert.print: ผู้ดูแลระบบ · แอดมินบันทึกคะแนน · งานกิจการนักเรียน
 ********************************************************************/

var CERT_SIGNERS_SEED = [
  { code: 'T001', pos: 'ผู้อำนวยการโรงเรียนกาญจนาภิเษกวิทยาลัย สุราษฎร์ธานี' },
  { code: 'T520', pos: 'หัวหน้ากลุ่มบริหารงานกิจการนักเรียน' }
];

function certSigners_() {
  var v = cfg_('CERT_SIGNERS');
  if (v) { try { var a = JSON.parse(v); if (a && a.length === 2) return a; } catch (e) {} }
  var st = staffNames_();
  return CERT_SIGNERS_SEED.map(function (s) { return { code: s.code, name: (st[s.code] || {}).display_name || '', pos: s.pos }; });
}

function certNextNo_(year) {
  var n = 0;
  rows_('CertLog').forEach(function (c) {
    if (c.year !== year) return;
    var m = String(c.cert_no).match(/\/(\d+)$/); if (m) n = Math.max(n, Number(m[1]));
  });
  return 'รป. ' + year + '/' + ('000' + (n + 1)).slice(-4);
}

/** วันที่แบบ พ.ศ. (ปปปป-ดด-วว) → { d, m, y } */
function beParts_(iso) { var a = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return a ? { y: +a[1], m: +a[2], d: +a[3] } : null; }
/** ปปปป-ดด-วว (ค.ศ.) + n วัน → ค.ศ. */
function addDaysIso_(iso, n) { var a = iso.split('-'); var d = new Date(+a[0], +a[1] - 1, +a[2] + n); return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }

function certStudent_(u, id) {
  id = sid_(id);
  var s = summary_().filter(function (x) { return x.id === id; })[0];
  if (!s) throw err_('INPUT', 'ไม่พบนักเรียนรหัส ' + id + ' (หรือไม่ได้อยู่ในสถานะกำลังศึกษา)');
  var r = rows_('Students').filter(function (x) { return x.student_id === id; })[0] || {};
  return { s: s, r: r };
}

/** ข้อมูลสำหรับหน้าต่างออกใบรับรอง */
function certInfo_(u, p) {
  var x = certStudent_(u, p.id), s = x.s, r = x.r, y = year_();
  return {
    student: { id: s.id, name: s.name, g: s.g, r: s.r, no: s.no, score: s.score, cert: s.cert, certOk: s.certOk },
    dob: r.dob || '', father: r.father_name || '', mother: r.mother_name || '',
    validDays: Number(cfg_('CERT_VALID_DAYS')) || 60, today: today_(), nextNo: certNextNo_(y),
    signers: certSigners_(),
    history: rows_('CertLog').filter(function (c) { return c.student_id === s.id && c.status !== 'void'; })
      .map(function (c) { return { no: c.cert_no, date: c.issued_date, expire: c.expire_date, level: c.level, score: c.score, by: c.issued_by }; })
      .sort(function (a, b) { return a.no < b.no ? 1 : -1; })
  };
}

/** ออกใบรับรอง: ตรวจระดับซ้ำฝั่งเซิร์ฟเวอร์ ออกเลขที่ บันทึกทะเบียน (และบันทึกวันเกิด/บิดา/มารดา ถ้าเลือก) */
function certIssue_(u, p) {
  var x = certStudent_(u, p.id), s = x.s, by = by_(u), y = year_();
  if (!s.certOk) throw err_('INPUT', 'คะแนน ' + s.score + ' อยู่ในระดับ "' + s.cert + '" — ออกหนังสือรับรองความประพฤติไม่ได้');
  var dob = normDob_(p.dob), father = str_(p.father).slice(0, 120), mother = str_(p.mother).slice(0, 120);
  if (!dob) throw err_('INPUT', 'กรุณากรอกวันเกิดเป็น วว/ดด/ปปปป (พ.ศ.)');
  if (!father && !mother) throw err_('INPUT', 'กรุณากรอกชื่อบิดาหรือมารดา');
  var issued = normDate_(p.issued) || today_(), days = Math.max(1, Math.min(365, Number(p.validDays) || Number(cfg_('CERT_VALID_DAYS')) || 60));
  var signers = [].concat(p.signers || []).slice(0, 2).map(function (g) { return { code: str_(g.code).slice(0, 10), name: str_(g.name).slice(0, 120), pos: str_(g.pos).slice(0, 160) }; });
  if (signers.length < 2) signers = certSigners_();
  return lock_(function () {
    var no = certNextNo_(y), at = now_(), expire = addDaysIso_(issued, days - 1);
    append_('CertLog', [{ cert_no: no, year: y, student_id: s.id, name: s.name, grade: s.g, room: s.r, score: s.score, level: s.cert,
      issued_date: issued, expire_date: expire, valid_days: days, signers: JSON.stringify(signers), issued_by: by, issued_at: at, status: 'active' }]);
    if (p.save) {
      var r = x.r, ef = splitList_(r.edited_fields), nv = { dob: dob, father_name: father, mother_name: mother };
      Object.keys(nv).forEach(function (k) { if (String(r[k] || '') !== nv[k] && ef.indexOf(k) < 0) ef.push(k); });   // แก้จากค่า DMC → ไม่ให้นำเข้าครั้งหน้าทับ
      updateRows_('Students', [Object.assign({}, r, { dob: dob, father_name: father, mother_name: mother, edited_fields: ef.join(','), edited_by: by, edited_at: at })]);
    }
    if (p.saveSigners) setCfg_('CERT_SIGNERS', JSON.stringify(signers));
    audit_(by, 'certIssue', no + ' ' + s.id + ' ' + s.cert);
    return { no: no, student: { id: s.id, name: s.name, g: s.g, r: s.r, score: s.score }, level: s.cert, dob: dob, father: father, mother: mother,
             issued: issued, expire: expire, validDays: days, signers: signers, school: cfg_('SCHOOL_NAME'), addr: cfg_('SCHOOL_ADDR') };
  });
}
