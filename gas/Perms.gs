/********************************************************************
 * Perms.gs — สิทธิ์ตามตาราง Permissions และขอบเขตข้อมูลตามบทบาท
 ********************************************************************/

function permTable_() {
  if (MEMO_._perm) return MEMO_._perm;
  var key = permKey_(), c = cache_().get(key);
  if (c) { MEMO_._perm = JSON.parse(c); return MEMO_._perm; }
  var t = {}, seed = {};
  PERMISSIONS_SEED.forEach(function (p) { seed[p[0]] = p; });
  rows_('Permissions').forEach(function (r) {
    if (!r.action) return;
    // ช่องว่าง (เช่น คอลัมน์บทบาทที่เพิ่มใหม่) → ใช้ค่าตั้งต้นจาก PERMISSIONS_SEED
    t[r.action] = ROLES.filter(function (role, i) {
      var v = String(r[role] === undefined ? '' : r[role]).trim();
      return v === '' ? !!(seed[r.action] && seed[r.action][2 + i] === 1) : bool_(v);
    });
  });
  // action ใหม่ที่ยังไม่มีในชีต Permissions → ใช้ค่าตั้งต้นจาก PERMISSIONS_SEED
  PERMISSIONS_SEED.forEach(function (p) {
    if (t[p[0]]) return;
    t[p[0]] = ROLES.filter(function (role, i) { return p[2 + i] === 1; });
  });
  cache_().put(key, JSON.stringify(t), 600);
  MEMO_._perm = t;
  return t;
}
/** คีย์แคชเปลี่ยนเมื่อโค้ดเพิ่มสิทธิ์/บทบาทใหม่ → deploy แล้วเห็นสิทธิ์ใหม่ทันที ไม่ต้องรอแคชหมดอายุ */
function permKey_() { return 'PERM_TABLE_' + PERMISSIONS_SEED.map(function (p) { return p[0]; }).join(',').length + '_' + PERMISSIONS_SEED.length + '_' + ROLES.length; }
function clearPermCache_() { cache_().remove(permKey_()); delete MEMO_._perm; }

function can_(u, action) {
  if (!u || u.kind !== 'staff') return false;
  var allowed = permTable_()[action] || [];
  return u.roles.some(function (r) { return allowed.indexOf(r) >= 0; });
}
function permsOf_(u) {
  var t = permTable_();
  return Object.keys(t).filter(function (a) { return can_(u, a); });
}
function need_(u, action) {
  if (!can_(u, action)) throw err_('PERM', 'ไม่มีสิทธิ์ใช้งานส่วนนี้');
}

/** ขอบเขตข้อมูล: ผู้บริหาร งานกิจการนักเรียน แอดมินบันทึกคะแนน ผู้ดูแลระบบ = ทั้งโรงเรียน, หัวหน้าระดับ = ชั้นของตน, ครูที่ปรึกษา = ห้องของตน */
function scope_(u) {
  if (u.kind !== 'staff') return { all: false, grades: [], rooms: [] };
  var all = u.roles.some(function (r) { return r === 'executive' || r === 'affairs' || r === 'score_admin' || r === 'sysadmin'; });
  return {
    all: all,
    grades: u.roles.indexOf('head') >= 0 ? u.grades : [],
    rooms: u.roles.indexOf('advisor') >= 0 ? u.rooms : []
  };
}
function inScope_(sc, grade, room) {
  return sc.all || sc.grades.indexOf(grade) >= 0 || sc.rooms.indexOf(cls_(grade, room)) >= 0;
}
/** ขอบเขตการ "ดำเนินการ" (ติดตาม/เยี่ยมบ้าน/ส่งต่อ) — เฉพาะชั้น/ห้องของตน */
function careScope_(u) { return { all: false, grades: u.roles.indexOf('head') >= 0 ? u.grades : [], rooms: u.roles.indexOf('advisor') >= 0 ? u.rooms : [] }; }
