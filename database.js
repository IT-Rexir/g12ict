/**
 * database.js
 * Jagobiao National High School Attendance System
 * ---------------------------------------------------
 * Persistence layer backed by Firebase Realtime Database.
 * Handles: student roster fetching + attendance records.
 */

const firebaseConfig = {
  apiKey: "AIzaSyCmhmx-xWEvKDIjtt43IsqZduRP-EyTjIU",
  authDomain: "attendance-f61dc.firebaseapp.com",
  databaseURL: "https://attendance-f61dc-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "attendance-f61dc",
  storageBucket: "attendance-f61dc.firebasestorage.app",
  messagingSenderId: "441272090418",
  appId: "1:441272090418:web:862fe4b4a38ba92838212b",
  measurementId: "G-QEN8WHNQHP"
};

firebase.initializeApp(firebaseConfig);
const rtdb = firebase.database();
const attendanceRef = rtdb.ref("jnhs_attendance");

const DB = (() => {
  /* ---------------- Students ---------------- */
  // Roster still ships as a static students.json file alongside the app;
  // it's just fetched fresh each time (no localStorage caching needed).

  async function loadStudents() {
    return await fetchStudentsJSON();
  }

  async function fetchStudentsJSON() {
    const res = await fetch("students.json", { cache: "no-store" });
    if (!res.ok) throw new Error("Unable to load students.json");
    return await res.json();
  }

  async function refreshStudents() {
    return await fetchStudentsJSON();
  }

  function findByLRN(students, lrn) {
    const clean = String(lrn).replace(/\D/g, "");
    return students.find((s) => String(s.lrn).replace(/\D/g, "") === clean) || null;
  }

  /* ---------------- Attendance ---------------- */

  async function getAttendance() {
    const snap = await attendanceRef.once("value");
    const val = snap.val() || {};
    return Object.keys(val).map((key) => ({ id: key, ...val[key] }));
  }

  function todayStr(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  async function hasAttendanceToday(lrn, date = new Date()) {
    const today = todayStr(date);
    const list = await getAttendance();
    return list.some((r) => r.lrn === lrn && r.date === today);
  }

  function computeStatus(date = new Date()) {
    const h = date.getHours();
    const m = date.getMinutes();
    const minutes = h * 60 + m;
    const present_cutoff = 7 * 60 + 30; // 7:30 AM
    const late_cutoff = 8 * 60 + 0; // 8:00 AM
    if (minutes <= present_cutoff) return "Present";
    if (minutes <= late_cutoff) return "Late";
    return "Absent";
  }

  async function recordAttendance(student, date = new Date()) {
    if (await hasAttendanceToday(student.lrn, date)) {
      return { ok: false, reason: "duplicate" };
    }
    const status = computeStatus(date);
    const entry = {
      lrn: student.lrn,
      name: student.name,
      grade: student.grade,
      strand: student.strand,
      section: student.section,
      date: todayStr(date),
      time: date.toLocaleTimeString("en-PH", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }),
      status,
    };
    const newRef = attendanceRef.push();
    await newRef.set(entry);
    return { ok: true, entry: { id: newRef.key, ...entry } };
  }

  async function deleteAttendance(id) {
    await attendanceRef.child(id).remove();
  }

  async function clearTodayAttendance(date = new Date()) {
    const today = todayStr(date);
    const list = await getAttendance();
    const updates = {};
    list.forEach((r) => {
      if (r.date === today) updates[r.id] = null;
    });
    if (Object.keys(updates).length) {
      await attendanceRef.update(updates);
    }
  }

  async function clearAllAttendance() {
    await attendanceRef.set(null);
  }

  return {
    loadStudents,
    refreshStudents,
    findByLRN,
    getAttendance,
    todayStr,
    hasAttendanceToday,
    computeStatus,
    recordAttendance,
    deleteAttendance,
    clearTodayAttendance,
    clearAllAttendance,
  };
})();

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js");
}
