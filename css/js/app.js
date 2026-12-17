
import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  getDocs,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import { firebaseConfig } from "./firebase.js";

/* =====================================
   FIREBASE INITIALIZATION
===================================== */

const configured =
  firebaseConfig.apiKey &&
  firebaseConfig.apiKey !== "PASTE_API_KEY" &&
  firebaseConfig.projectId &&
  firebaseConfig.appId;

const $ = id => document.getElementById(id);

let auth = null;
let db = null;

let currentUser = null;
let currentProfile = null;
let currentAdmin = null;

let unsubComplaints = null;
let unsubNotices = null;

let authVersion = 0;
let chartInstance = null;

let adminComplaintMode = "active";
let currentAdminDepartment = "";
let adminLoadVersion = 0;

const provider = new GoogleAuthProvider();

provider.setCustomParameters({
  prompt: "select_account"
});

/* =====================================
   DEPARTMENT INFORMATION
===================================== */

const deptInfo = {
  "College": {
    categories: [
      "Lab PC / Equipment",
      "Classroom",
      "Electricity",
      "Water",
      "Library",
      "Washroom",
      "Internet / Wi-Fi",
      "Furniture",
      "Other"
    ],
    desc: "College building, classrooms, labs and campus facilities."
  },

  "Boys Hostel": {
    categories: [
      "Room maintenance",
      "Electricity",
      "Water",
      "Washroom",
      "Wi-Fi",
      "Cleaning",
      "Furniture",
      "Security",
      "Other"
    ],
    desc: "Boys hostel facilities and maintenance."
  },

  "Girls Hostel": {
    categories: [
      "Room maintenance",
      "Electricity",
      "Water",
      "Washroom",
      "Wi-Fi",
      "Cleaning",
      "Furniture",
      "Security",
      "Other"
    ],
    desc: "Girls hostel facilities and maintenance."
  },

  "Canteen": {
    categories: [
      "Food quality",
      "Taste",
      "Hygiene",
      "Quantity",
      "Overpricing",
      "Drinking water",
      "Cleanliness",
      "Other"
    ],
    desc: "Canteen food, hygiene and service issues."
  }
};

/* =====================================
   UI HELPERS
===================================== */

function notify(message) {
  const toast = $("toast");

  if (!toast) {
    alert(message);
    return;
  }

  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3500);
}

function safe(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function showProfile() {
  $("profileModal")?.classList.remove("hidden");
}

function hideProfile() {
  $("profileModal")?.classList.add("hidden");
}

function showApp() {
  $("appShell")?.classList.remove("hidden");

  ["main", ".header", ".topline", "footer"].forEach(selector => {
    document.querySelector(selector)?.classList.add("hidden");
  });
}

function hideApp() {
  $("appShell")?.classList.add("hidden");

  ["main", ".header", ".topline", "footer"].forEach(selector => {
    document.querySelector(selector)?.classList.remove("hidden");
  });
}

function setHeader(title) {
  if ($("viewTitle")) {
    $("viewTitle").textContent = title;
  }
}

function statusTag(status) {
  const cls =
    status === "Solved" ? "status-solved" :
    status === "In Progress" ? "status-progress" :
    "status-pending";

  return `<span class="tag ${cls}">${safe(status || "Pending")}</span>`;
}

function profileIsAdmin() {
  return (
    currentAdmin?.role === "mainAdmin" ||
    currentAdmin?.role === "admin"
  );
}

function isMainAdmin() {
  return currentAdmin?.role === "mainAdmin";
}

function allowedDept() {
  if (isMainAdmin()) {
    return Object.keys(deptInfo);
  }

  if (currentAdmin?.role === "admin") {
    return deptInfo[currentAdmin.department]
      ? [currentAdmin.department]
      : [];
  }

  return [];
}

function stopComplaintListener() {
  if (unsubComplaints) {
    unsubComplaints();
    unsubComplaints = null;
  }
}

function stopNoticeListener() {
  if (unsubNotices) {
    unsubNotices();
    unsubNotices = null;
  }
}

/* =====================================
   GOOGLE LOGIN
===================================== */

async function signIn() {
  if (!configured || !auth) {
    notify("Firebase configuration check karo.");
    return;
  }

  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    console.error("Google Login Error:", error);
    notify("Google Login Error: " + error.message);
  }
}

["loginBtn", "heroLogin", "ctaLogin"].forEach(id => {
  $(id)?.addEventListener("click", signIn);
});

/* =====================================
   STUDENT PROFILE
===================================== */

$("studentType")?.addEventListener("change", () => {
  const hosteller = $("studentType").value === "Hosteller";

  $("hostelField")?.classList.toggle("hidden", !hosteller);

  if ($("hostel")) {
    $("hostel").required = hosteller;
  }
});

$("closeProfile")?.addEventListener("click", () => {
  notify("Profile complete kiye bina portal use nahi hoga.");
});

$("profileForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser || !db) {
    notify("Please login again.");
    return;
  }

  const enrollment = $("enrollment")?.value.trim().toUpperCase();

  if (!enrollment) {
    notify("Enrollment number enter karo.");
    return;
  }

  const studentType = $("studentType")?.value;

  if (
    studentType === "Hosteller" &&
    !$("hostel")?.value
  ) {
    notify("Hostel select karo.");
    return;
  }

  try {
    const profileRef = doc(db, "profiles", currentUser.uid);
    const oldProfileSnap = await getDoc(profileRef);

    const oldProfile = oldProfileSnap.exists()
      ? oldProfileSnap.data()
      : {};

    const profile = {
      uid: currentUser.uid,
      name: $("fullName").value.trim(),
      email: currentUser.email,
      enrollment,
      roll: $("roll").value.trim(),
      branch: $("branch").value,
      year: $("year").value,
      studentType,
      gender: $("gender").value,
      hostel: studentType === "Hosteller"
        ? $("hostel").value
        : "",
      role: oldProfileSnap.exists()
        ? (oldProfile.role || "student")
        : "student"
    };

    if (!oldProfileSnap.exists()) {
      profile.createdAt = serverTimestamp();
    }

    await setDoc(profileRef, profile, { merge: true });

    currentProfile = {
      ...oldProfile,
      ...profile
    };

    hideProfile();
    enterPortal();

    notify("Profile successfully saved!");

  } catch (error) {
    console.error("Profile Error:", error);
    notify("Profile save nahi hua: " + error.message);
  }
});

/* =====================================
   AUTH STATE LISTENER
===================================== */

async function handleAuthState(user) {
  const thisAuthVersion = ++authVersion;

  currentUser = user;
  currentAdmin = null;

  stopComplaintListener();
  stopNoticeListener();

  if (!user) {
    currentProfile = null;
    window._notices = [];
    hideProfile();
    hideApp();
    return;
  }

  try {
    const profileRef = doc(db, "profiles", user.uid);
    const adminRef = doc(db, "admins", user.uid);

    const [profileSnap, adminSnap] = await Promise.all([
      getDoc(profileRef),
      getDoc(adminRef)
    ]);

    if (thisAuthVersion !== authVersion) return;

    currentAdmin = adminSnap.exists()
      ? adminSnap.data()
      : null;

    if (profileSnap.exists()) {
      currentProfile = profileSnap.data();

      hideProfile();
      enterPortal();

    } else {
      currentProfile = null;

      if ($("email")) {
        $("email").value = user.email || "";
      }

      if ($("fullName")) {
        $("fullName").value = user.displayName || "";
      }

      hideApp();
      showProfile();
    }

  } catch (error) {
    console.error("Authentication State Error:", error);
    notify("Profile/Admin load error: " + error.message);
  }
}

/* =====================================
   PORTAL
===================================== */

function enterPortal() {
  if (!currentProfile) return;

  showApp();

  if ($("sideName")) {
    $("sideName").textContent =
      currentProfile.name || "Student";
  }

  if ($("sideBranch")) {
    $("sideBranch").textContent =
      currentProfile.branch || "";
  }

  const avatar =
    (currentProfile.name || "S")[0].toUpperCase();

  if ($("userAvatar")) {
    $("userAvatar").textContent = avatar;
  }

  if ($("topAvatar")) {
    $("topAvatar").textContent = avatar;
  }

  if ($("topEmail")) {
    $("topEmail").textContent = currentUser?.email || "";
  }

  $("adminNav")?.classList.toggle(
    "hidden",
    !profileIsAdmin()
  );

  openView("overview");
  listenNotices();
}

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    notify("Successfully signed out.");
  } catch (error) {
    notify("Logout failed: " + error.message);
  }
});

document.querySelectorAll(".side-link").forEach(button => {
  button.addEventListener("click", () => {
    openView(button.dataset.view);
  });
});

function openView(view) {
  stopComplaintListener();

  document.querySelectorAll(".side-link").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.view === view
    );
  });

  const names = {
    overview: "Overview",
    newComplaint: "New complaint",
    myComplaints: "My complaints",
    notices: "Notices",
    admin: "Admin panel"
  };

  setHeader(names[view] || "Overview");

  if (view === "overview") renderOverview();
  if (view === "newComplaint") renderNewComplaint();
  if (view === "myComplaints") renderMyComplaints();
  if (view === "notices") renderNotices();
  if (view === "admin") renderAdmin();
}

/* =====================================
   NOTICES LISTENER
===================================== */

function listenNotices() {
  stopNoticeListener();

  // No limit: Main Admin can manage all notices.
  unsubNotices = onSnapshot(
    query(
      collection(db, "notices"),
      orderBy("createdAt", "desc")
    ),

    snapshot => {
      const allNotices = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));

      const now = new Date();

      const notices = allNotices.filter(n => {
        const expiry = n.expiresAt
          ? new Date(n.expiresAt + "T23:59:59")
          : null;

        const notExpired =
          !expiry ||
          isNaN(expiry.getTime()) ||
          expiry >= now;

        // Main Admin can see all non-expired notices.
        if (isMainAdmin()) {
          return notExpired;
        }

        return (
          notExpired &&
          (
            n.audience === "All students" ||
            n.audience === "College" ||
            n.audience === "Canteen" ||
            n.audience === currentProfile?.hostel
          )
        );
      });

      window._notices = notices;

      if ($("noticeTrack")) {
        $("noticeTrack").innerHTML = notices.length
          ? notices.map(n =>
              `<span>${safe(n.title)} — ${safe(n.message)}</span>`
            ).join("　　•　　")
          : "<span>No new notices.</span>";
      }

      const latest = $("latestNotices");

      if (latest) {
        latest.innerHTML = notices.slice(0, 3).map(n => `
          <div class="notice-item">
            <b>${safe(n.title)}</b>
            <p>${safe(n.message)}</p>
          </div>
        `).join("") || `<div class="empty">No notices right now.</div>`;
      }

      if (
        $("appContent") &&
        $("viewTitle")?.textContent === "Notices"
      ) {
        renderNotices();
      }
    },

    error => {
      console.error("Notice Error:", error);
      notify("Notice loading error: " + error.message);
    }
  );
}

/* =====================================
   STUDENT COMPLAINT LISTENER
===================================== */

function listenMine(callback) {
  stopComplaintListener();

  unsubComplaints = onSnapshot(
    query(
      collection(db, "complaints"),
      where("studentUid", "==", currentUser.uid),
      orderBy("createdAt", "desc")
    ),

    snapshot => {
      callback(
        snapshot.docs.map(d => ({
          id: d.id,
          ...d.data()
        }))
      );
    },

    error => {
      console.error("Complaint Listener Error:", error);
      notify("Complaint loading error: " + error.message);
    }
  );
}

function getComplaintCategories(complaint) {
  if (Array.isArray(complaint.categories)) {
    return complaint.categories.join(", ");
  }

  return complaint.category || "—";
}

function complaintRows(items) {
  if (!items.length) {
    return `<div class="empty">No complaints yet.</div>`;
  }

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>COMPLAINT ID</th>
            <th>ISSUE</th>
            <th>DEPARTMENT</th>
            <th>DATE</th>
            <th>STATUS</th>
          </tr>
        </thead>

        <tbody>
          ${items.map(c => `
            <tr>
              <td>
                <b>${safe(c.complaintCode || c.id.slice(0, 8))}</b>
              </td>

              <td>${safe(getComplaintCategories(c))}</td>
              <td>${safe(c.department || "—")}</td>

              <td>
                ${c.createdAt?.toDate
                  ? c.createdAt.toDate().toLocaleDateString("en-IN")
                  : "—"}
              </td>

              <td>${statusTag(c.status)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

/* =====================================
   STUDENT OVERVIEW
===================================== */

function renderOverview() {
  $("appContent").innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">STUDENT DASHBOARD</span>
        <h2>Welcome, ${safe((currentProfile.name || "Student").split(" ")[0])}.</h2>
        <p>Report an issue and stay updated until it is resolved.</p>
      </div>

      <button class="btn btn-light" id="quickNew">
        ＋ New complaint
      </button>
    </div>

    <div class="stat-grid">
      <div class="stat">
        <small>Total complaints</small>
        <strong id="totalCount">—</strong>
      </div>

      <div class="stat">
        <small>Pending</small>
        <strong id="pendingCount">—</strong>
      </div>

      <div class="stat">
        <small>In progress</small>
        <strong id="progressCount">—</strong>
      </div>

      <div class="stat">
        <small>Solved</small>
        <strong id="solvedCount">—</strong>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <h3>Report an issue</h3>
      </div>

      <div class="quick-grid">
        ${Object.entries(deptInfo).map(([department, data]) => `
          <button class="quick-card" data-dept="${safe(department)}">
            <b>${safe(department)}</b>
            <small>${safe(data.desc)}</small>
          </button>
        `).join("")}
      </div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <h3>Recent complaints</h3>
      </div>
      <div id="recentComplaints">Loading...</div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <h3>Latest notices</h3>
      </div>
      <div id="latestNotices"></div>
    </div>
  `;

  $("quickNew")?.addEventListener("click", () => {
    openView("newComplaint");
  });

  document.querySelectorAll("[data-dept]").forEach(button => {
    button.onclick = () => {
      const department = button.dataset.dept;

      openView("newComplaint");

      if ($("department")) {
        $("department").value = department;
        updateCategories();
      }
    };
  });

  listenMine(items => {
    const pending = items.filter(
      c => (c.status || "Pending") === "Pending"
    ).length;

    const progress = items.filter(
      c => c.status === "In Progress"
    ).length;

    const solved = items.filter(
      c => c.status === "Solved"
    ).length;

    if ($("totalCount")) $("totalCount").textContent = items.length;
    if ($("pendingCount")) $("pendingCount").textContent = pending;
    if ($("progressCount")) $("progressCount").textContent = progress;
    if ($("solvedCount")) $("solvedCount").textContent = solved;

    if ($("recentComplaints")) {
      $("recentComplaints").innerHTML =
        complaintRows(items.slice(0, 5));
    }
  });

  if ($("latestNotices")) {
    $("latestNotices").innerHTML =
      (window._notices || []).slice(0, 3).map(n => `
        <div class="notice-item">
          <b>${safe(n.title)}</b>
          <p>${safe(n.message)}</p>
        </div>
      `).join("") || `<div class="empty">No notices right now.</div>`;
  }
}

/* =====================================
   NEW COMPLAINT FORM
===================================== */

function renderNewComplaint() {
  $("appContent").innerHTML = `
    <div class="panel">
      <div class="panel-head">
        <h3>Submit a new complaint</h3>
        <small>Fields marked * are required</small>
      </div>

      <p class="helper">
        Select the department based on where the actual problem happened.
      </p>

      <form id="complaintForm" class="complaint-form">

        <label class="field-label">
          Where is the problem? *

          <select class="field-input" id="department" required>
            <option value="">Select department</option>

            ${Object.keys(deptInfo).map(d =>
              `<option value="${safe(d)}">${safe(d)}</option>`
            ).join("")}
          </select>
        </label>

        <div class="field-label wide">
          Problem categories *
          <small>Select one or more problems.</small>

          <div id="categoryOptions" class="category-options">
            <p class="helper">Select department first.</p>
          </div>
        </div>

        <label class="field-label wide">
          Exact location *
          <input class="field-input" id="location" required>
        </label>

        <label class="field-label wide">
          Complaint title *
          <input class="field-input" id="title" required maxlength="90">
        </label>

        <label class="field-label wide">
          Describe the problem *
          <textarea class="field-input" id="description"
            required maxlength="1200"></textarea>
        </label>

        <div class="wide">
          <button class="btn btn-primary" type="submit">
            Submit complaint →
          </button>
        </div>

      </form>
    </div>
  `;

  $("department").onchange = updateCategories;
  $("complaintForm").onsubmit = submitComplaint;
}

/* =====================================
   MULTIPLE CATEGORY SELECTION
===================================== */

function updateCategories() {
  const department = $("department")?.value;
  const categories = deptInfo[department]?.categories || [];
  const container = $("categoryOptions");

  if (!container) return;

  if (!categories.length) {
    container.innerHTML =
      `<p class="helper">Select department first.</p>`;
    return;
  }

  container.innerHTML = categories.map((category, index) => `
    <label class="category-option" for="problem-${index}">
      <input
        type="checkbox"
        id="problem-${index}"
        name="problemCategories"
        value="${safe(category)}"
      >
      <span>${safe(category)}</span>
    </label>
  `).join("");
}

/* =====================================
   SUBMIT COMPLAINT
===================================== */

async function submitComplaint(event) {
  event.preventDefault();

  const department = $("department")?.value;

  const selectedCategories = [
    ...document.querySelectorAll(
      'input[name="problemCategories"]:checked'
    )
  ].map(input => input.value);

  if (!department || !deptInfo[department]) {
    return notify("Valid department select karo.");
  }

  if (selectedCategories.length === 0) {
    return notify("Kam se kam ek problem category select karo.");
  }

  if (
    department === "Boys Hostel" &&
    currentProfile.hostel !== "Boys Hostel"
  ) {
    return notify("Boys Hostel complaint sirf Boys Hostel students submit kar sakte hain.");
  }

  if (
    department === "Girls Hostel" &&
    currentProfile.hostel !== "Girls Hostel"
  ) {
    return notify("Girls Hostel complaint sirf Girls Hostel students submit kar sakte hain.");
  }

  const location = $("location").value.trim();
  const title = $("title").value.trim();
  const description = $("description").value.trim();

  if (!location || !title || !description) {
    return notify("Saare required fields fill karo.");
  }

  try {
    const complaintRef = doc(collection(db, "complaints"));

    const code =
      "CC-" + new Date().getFullYear() + "-" +
      complaintRef.id.slice(0, 6).toUpperCase();

    await setDoc(complaintRef, {
      studentUid: currentUser.uid,
      studentName: currentProfile.name,
      studentEmail: currentUser.email,
      branch: currentProfile.branch,
      roll: currentProfile.roll,
      department,
      categories: selectedCategories,
      category: selectedCategories.join(", "),
      location,
      title,
      description,
      status: "Pending",
      adminRemarks: "",
      complaintCode: code,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    notify("Complaint submitted. ID: " + code);
    openView("myComplaints");

  } catch (error) {
    console.error("Complaint Error:", error);
    notify("Complaint submit nahi hui: " + error.message);
  }
}

/* =====================================
   MY COMPLAINTS
===================================== */

function renderMyComplaints() {
  $("appContent").innerHTML = `
    <div class="panel">
      <div class="panel-head">
        <h3>Your complaint history</h3>
        <small>Updates appear automatically</small>
      </div>

      <div id="myRows">Loading...</div>
    </div>
  `;

  listenMine(items => {
    if ($("myRows")) {
      $("myRows").innerHTML = complaintRows(items);
    }
  });
}

/* =====================================
   NOTICES PAGE + DELETE NOTICE
===================================== */

function renderNotices() {
  const notices = window._notices || [];

  $("appContent").innerHTML = `
    <div class="panel">
      <div class="panel-head">
        <h3>Campus notices & announcements</h3>
      </div>

      ${notices.map(n => `
        <div class="notice-item">
          <b>${safe(n.title)}</b>

          <p>${safe(n.message)}</p>

          <small>
            Audience: ${safe(n.audience || "All students")}
          </small>

          ${n.expiresAt ? `
            <p>
              <small>Expiry date: ${safe(n.expiresAt)}</small>
            </p>
          ` : ""}

          ${isMainAdmin() ? `
            <div style="margin-top:10px">
              <button
                class="btn btn-danger"
                data-delete-notice="${safe(n.id)}">
                Delete Notice
              </button>
            </div>
          ` : ""}
        </div>
      `).join("") || `
        <div class="empty">No notices available.</div>
      `}
    </div>
  `;

  // Only Main Admin can delete notices
  document.querySelectorAll("[data-delete-notice]").forEach(button => {
    button.onclick = async () => {
      if (!isMainAdmin()) {
        return notify("Only Main Admin can delete notices.");
      }

      const id = button.dataset.deleteNotice;

      if (!confirm("Are you sure you want to delete this notice?")) {
        return;
      }

      button.disabled = true;

      try {
        await deleteDoc(doc(db, "notices", id));

        notify("Notice deleted successfully.");

        // onSnapshot automatically refreshes the notices list

      } catch (error) {
        console.error("Notice Delete Error:", error);
        notify("Notice delete failed: " + error.message);
        button.disabled = false;
      }
    };
  });
}

/* =====================================
   ADMIN PANEL
===================================== */

function renderAdmin() {
  if (!profileIsAdmin()) {
    notify("Admin access required.");
    openView("overview");
    return;
  }

  const departments = allowedDept();

  $("appContent").innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">AUTHORIZED ADMIN AREA</span>
        <h2>${isMainAdmin() ? "Main Admin" : "Department Admin"}</h2>
      </div>
    </div>

    ${isMainAdmin() ? `
      <div class="panel">
        <h3>Publish a notice</h3>

        <form id="noticeForm" class="complaint-form">

          <label class="field-label">
            Notice title *
            <input class="field-input" id="noticeTitle"
              required maxlength="100">
          </label>

          <label class="field-label">
            Audience

            <select class="field-input" id="audience">
              <option>All students</option>
              <option>College</option>
              <option>Boys Hostel</option>
              <option>Girls Hostel</option>
              <option>Canteen</option>
            </select>
          </label>

          <label class="field-label wide">
            Message *
            <textarea class="field-input" id="noticeMessage"
              required maxlength="2000"></textarea>
          </label>

          <label class="field-label">
            Expiry date
            <input class="field-input" type="date" id="expiry">
          </label>

          <label class="field-label">
            Important notice

            <select class="field-input" id="important">
              <option value="false">No</option>
              <option value="true">Yes</option>
            </select>
          </label>

          <div class="wide">
            <button class="btn btn-primary" type="submit">
              Publish notice
            </button>
          </div>

        </form>
      </div>
    ` : ""}

    <div class="panel">
      <div class="panel-head">
        <h3>Complaint Management</h3>
      </div>

      <div class="admin-tabs" id="complaintModeTabs">
        <button class="btn btn-primary" data-mode="active">
          Active Complaints
        </button>

        <button class="btn tag" data-mode="solved">
          Solved History
        </button>
      </div>

      <div class="admin-tabs">
        ${departments.map((d, i) => `
          <button
            class="btn ${i === 0 ? "btn-primary" : "tag"}"
            data-admindept="${safe(d)}">
            ${safe(d)}
          </button>
        `).join(" ")}
      </div>

      <div id="adminComplaintRows">
        ${departments.length ? "Loading..." : `
          <div class="empty">Admin department assign nahi hua.</div>
        `}
      </div>
    </div>

    ${isMainAdmin() ? `
      <div class="panel">
        <h3>Complaint summary</h3>
        <canvas id="reportChart" height="100"></canvas>
      </div>
    ` : ""}
  `;

  // Publish notice
  if ($("noticeForm")) {
    $("noticeForm").onsubmit = async event => {
      event.preventDefault();

      const title = $("noticeTitle").value.trim();
      const message = $("noticeMessage").value.trim();

      if (!title || !message) {
        return notify("Notice title aur message fill karo.");
      }

      try {
        await addDoc(collection(db, "notices"), {
          title,
          message,
          audience: $("audience").value,
          important: $("important").value === "true",
          expiresAt: $("expiry").value || "",
          createdBy: currentUser.uid,
          createdAt: serverTimestamp()
        });

        notify("Notice published successfully.");
        $("noticeForm").reset();

      } catch (error) {
        console.error("Notice Publish Error:", error);
        notify("Notice error: " + error.message);
      }
    };
  }

  // Active / Solved tabs
  document.querySelectorAll("[data-mode]").forEach(button => {
    button.onclick = () => {
      adminComplaintMode = button.dataset.mode;

      document.querySelectorAll("[data-mode]").forEach(tab => {
        tab.classList.toggle(
          "btn-primary",
          tab.dataset.mode === adminComplaintMode
        );

        tab.classList.toggle(
          "tag",
          tab.dataset.mode !== adminComplaintMode
        );
      });

      loadAdminComplaints(currentAdminDepartment);
    };
  });

  // Department tabs
  document.querySelectorAll("[data-admindept]").forEach(button => {
    button.onclick = () => {
      document.querySelectorAll("[data-admindept]").forEach(tab => {
        tab.classList.toggle("btn-primary", tab === button);
        tab.classList.toggle("tag", tab !== button);
      });

      loadAdminComplaints(button.dataset.admindept);
    };
  });

  if (departments.length) {
    adminComplaintMode = "active";
    currentAdminDepartment = departments[0];

    loadAdminComplaints(departments[0]);
  }

  if (isMainAdmin()) {
    loadChart();
  }
}

/* =====================================
   ADMIN COMPLAINT MANAGEMENT
===================================== */

async function loadAdminComplaints(department) {
  const element = $("adminComplaintRows");

  if (!element) return;

  if (!department || !deptInfo[department]) {
    element.innerHTML =
      `<div class="empty">Valid department select nahi hua.</div>`;
    return;
  }

  if (
    currentAdmin?.role === "admin" &&
    currentAdmin.department !== department
  ) {
    element.innerHTML =
      `<div class="empty">Is department ka access nahi hai.</div>`;
    return;
  }

  currentAdminDepartment = department;

  const thisLoad = ++adminLoadVersion;

  element.innerHTML = "Loading complaints...";

  try {
    const complaintQuery = query(
      collection(db, "complaints"),
      where("department", "==", department),
      orderBy("createdAt", "desc")
    );

    const snapshot = await getDocs(complaintQuery);

    // Ignore an older request if the user switched tabs/departments.
    if (
      thisLoad !== adminLoadVersion ||
      $("adminComplaintRows") !== element
    ) {
      return;
    }

    const items = snapshot.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    const filteredItems = items.filter(c => {
      if (adminComplaintMode === "solved") {
        return c.status === "Solved";
      }

      return c.status !== "Solved";
    });

    if (!filteredItems.length) {
      element.innerHTML = adminComplaintMode === "solved"
        ? `<div class="empty">No solved complaints in ${safe(department)}.</div>`
        : `<div class="empty">No active complaints in ${safe(department)}.</div>`;

      return;
    }

    element.innerHTML = filteredItems.map(c => `
      <div class="panel" data-complaint-card="${safe(c.id)}">

        <div class="panel-head">
          <b>${safe(c.complaintCode || c.id)}</b>
          ${statusTag(c.status)}
        </div>

        <h3>${safe(c.title)}</h3>

        <p>
          ${safe(c.studentName)} ·
          ${safe(c.branch)} ·
          ${safe(c.location)}
        </p>

        <p>
          <b>Problems:</b>
          ${safe(getComplaintCategories(c))}
        </p>

        <p>${safe(c.description)}</p>

        ${adminComplaintMode === "solved" ? `
          <div class="notice-item">
            <b>Admin Remarks</b>
            <p>${safe(c.adminRemarks || "No remarks added.")}</p>
          </div>

          <p>
            <b>Solved date:</b>
            ${c.updatedAt?.toDate
              ? c.updatedAt.toDate().toLocaleString("en-IN")
              : "—"}
          </p>
        ` : `
          <div class="admin-row">

            <select id="status-${safe(c.id)}">
              <option value="Pending"
                ${c.status === "Pending" ? "selected" : ""}>
                Pending
              </option>

              <option value="In Progress"
                ${c.status === "In Progress" ? "selected" : ""}>
                In Progress
              </option>

              <option value="Solved">
                Solved
              </option>
            </select>

            <input
              class="field-input"
              id="remark-${safe(c.id)}"
              placeholder="Admin remarks"
              value="${safe(c.adminRemarks || "")}">

            <button class="btn btn-primary" data-save="${safe(c.id)}">
              Update
            </button>

          </div>
        `}
      </div>
    `).join("");

    // Update buttons only for Active Complaints
    element.querySelectorAll("[data-save]").forEach(button => {
      button.onclick = async () => {
        const id = button.dataset.save;

        const statusInput = $("status-" + id);
        const remarkInput = $("remark-" + id);

        if (!statusInput || !remarkInput) return;

        const newStatus = statusInput.value;

        button.disabled = true;

        try {
          await updateDoc(doc(db, "complaints", id), {
            status: newStatus,
            adminRemarks: remarkInput.value.trim(),
            updatedAt: serverTimestamp()
          });

          notify("Complaint updated successfully.");

          if (newStatus === "Solved") {
            // Immediately remove from Active Complaints
            const card = element.querySelector(
              `[data-complaint-card="${CSS.escape(id)}"]`
            );

            card?.remove();

            if (!element.querySelector("[data-complaint-card]")) {
              element.innerHTML = `
                <div class="empty">
                  No active complaints in ${safe(department)}.
                </div>
              `;
            }

          } else {
            await loadAdminComplaints(department);
          }

        } catch (error) {
          console.error("Admin Update Error:", error);
          notify("Update failed: " + error.message);

        } finally {
          button.disabled = false;
        }
      };
    });

  } catch (error) {
    console.error("Admin Complaint Error:", error);

    if ($("adminComplaintRows") === element) {
      element.innerHTML = `
        <div class="empty">
          Complaint loading failed: ${safe(error.message)}
        </div>
      `;
    }
  }
}

/* =====================================
   ADMIN REPORT CHART
===================================== */

async function loadChart() {
  const canvas = $("reportChart");

  if (!canvas || !isMainAdmin() || typeof Chart === "undefined") {
    return;
  }

  try {
    const snapshot = await getDocs(
      collection(db, "complaints")
    );

    if (!$("reportChart")) return;

    const counts = Object.keys(deptInfo).map(department =>
      snapshot.docs.filter(
        d => d.data().department === department
      ).length
    );

    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }

    chartInstance = new Chart(canvas, {
      type: "bar",

      data: {
        labels: Object.keys(deptInfo),

        datasets: [{
          label: "Complaints",
          data: counts,
          backgroundColor: "#16a6a0",
          borderRadius: 6
        }]
      },

      options: {
        responsive: true,

        plugins: {
          legend: {
            display: false
          }
        },

        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              precision: 0
            }
          }
        }
      }
    });

  } catch (error) {
    console.error("Chart Error:", error);
  }
}

/* =====================================
   START APPLICATION
===================================== */

if (configured) {
  try {
    const app = initializeApp(firebaseConfig);

    auth = getAuth(app);
    db = getFirestore(app);

    onAuthStateChanged(auth, handleAuthState);

  } catch (error) {
    console.error("Firebase Initialization Error:", error);
    notify("Firebase initialization failed: " + error.message);
  }

} else {
  console.error("Firebase configuration missing.");
  notify("Firebase config check karo.");
}
