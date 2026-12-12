
import {
  auth,
  db,
  realtimeDB,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  collection,
  addDoc,
  getDocs,
  doc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
  ref,
  set,
  get,
  remove
} from "./firebase.js";

import "./styles.css";

const app = document.querySelector("#app");

let currentUser = null;
let projects = [];
let activeProject = null;
let activeFile = "index.html";
let files = {};
let editor = null;

const starterFiles = {
  "index.html": `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My MorseCloud Project</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main>
    <h1>Hello, MorseCloud!</h1>
    <p>Мой первый проект в облаке.</p>
    <button id="hello">Нажми меня</button>
  </main>
  <script src="script.js"><\/script>
</body>
</html>`,
  "style.css": `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #07110d;
  color: #b5ffd0;
  font-family: Arial, sans-serif;
}

main {
  text-align: center;
  padding: 40px;
}

button {
  padding: 12px 22px;
  border: 1px solid #42e88b;
  border-radius: 8px;
  background: #123d29;
  color: white;
  cursor: pointer;
}`,
  "script.js": `document.querySelector("#hello")
  .addEventListener("click", () => {
    alert("Welcome to MorseCloud!");
  });`
};

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showMessage(message, type = "info") {
  const box = document.querySelector("#toast");
  if (!box) return;
  box.textContent = message;
  box.className = `toast visible ${type}`;
  setTimeout(() => box.classList.remove("visible"), 3000);
}

function authScreen() {
  app.innerHTML = `
    <div class="auth-layout">
      <section class="auth-brand">
        <div class="brand-mark">M<span>C</span></div>
        <div class="eyebrow">PERSONAL DEVELOPER CLOUD</div>
        <h1>Build something<br><span>extraordinary.</span></h1>
        <p>Your code. Your projects. Your universe.</p>
        <div class="auth-decoration">01 / CREATE &nbsp; 02 / BUILD &nbsp; 03 / DEPLOY</div>
      </section>

      <section class="auth-panel">
        <div class="auth-tabs">
          <button class="tab active" id="loginTab">Войти</button>
          <button class="tab" id="registerTab">Регистрация</button>
        </div>

        <form id="authForm">
          <div id="nameField" class="field hidden">
            <label>Имя пользователя</label>
            <input id="displayName" placeholder="Ваше имя" autocomplete="name">
          </div>

          <div class="field">
            <label>EMAIL ADDRESS</label>
            <input id="email" type="email" placeholder="you@example.com" required autocomplete="email">
          </div>

          <div class="field">
            <label>PASSWORD</label>
            <input id="password" type="password" placeholder="Минимум 6 символов" required minlength="6" autocomplete="current-password">
          </div>

          <button class="primary-btn" type="submit" id="authSubmit">Войти в систему <span>→</span></button>
          <p class="auth-error" id="authError"></p>
        </form>

        <div class="auth-footer">MORSECLOUD SYSTEMS © 2026</div>
      </section>
    </div>
    <div id="toast" class="toast"></div>
  `;

  let mode = "login";

  const loginTab = document.querySelector("#loginTab");
  const registerTab = document.querySelector("#registerTab");
  const nameField = document.querySelector("#nameField");
  const submit = document.querySelector("#authSubmit");

  function setMode(next) {
    mode = next;
    loginTab.classList.toggle("active", mode === "login");
    registerTab.classList.toggle("active", mode === "register");
    nameField.classList.toggle("hidden", mode === "login");
    submit.innerHTML = mode === "login"
      ? 'Войти в систему <span>→</span>'
      : 'Создать аккаунт <span>→</span>';
  }

  loginTab.onclick = () => setMode("login");
  registerTab.onclick = () => setMode("register");

  document.querySelector("#authForm").onsubmit = async event => {
    event.preventDefault();

    const email = document.querySelector("#email").value.trim();
    const password = document.querySelector("#password").value;
    const name = document.querySelector("#displayName").value.trim();
    const error = document.querySelector("#authError");

    error.textContent = "";
    submit.disabled = true;
    submit.textContent = "Подключение...";

    try {
      if (mode === "register") {
        if (!name) throw new Error("Введите имя пользователя.");
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(result.user, { displayName: name });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err) {
      error.textContent = readableError(err);
      submit.disabled = false;
      setMode(mode);
    }
  };
}

function readableError(error) {
  const messages = {
    "auth/email-already-in-use": "Этот email уже зарегистрирован.",
    "auth/invalid-email": "Неверный формат email.",
    "auth/weak-password": "Пароль слишком простой.",
    "auth/invalid-credential": "Неверный email или пароль.",
    "auth/network-request-failed": "Проверьте подключение к интернету."
  };
  return messages[error.code] || error.message || "Произошла ошибка.";
}

function dashboard() {
  app.innerHTML = `
    <div class="shell">
      <aside class="sidebar">
        <a class="brand" href="#" id="homeLink">MORSE<span>CLOUD</span><i>●</i></a>

        <div class="side-label">WORKSPACE</div>
        <button class="nav-item selected" id="projectsNav">▦ <span>Мои проекты</span></button>
        <button class="nav-item" id="newProjectNav">＋ <span>Новый проект</span></button>

        <div class="side-label">SYSTEM</div>
        <div class="system-status"><span class="pulse"></span> ALL SYSTEMS ONLINE</div>

        <div class="sidebar-bottom">
          <div class="user-card">
            <div class="avatar">${escapeHTML((currentUser.displayName || currentUser.email || "U")[0].toUpperCase())}</div>
            <div class="user-info">
              <strong>${escapeHTML(currentUser.displayName || "Developer")}</strong>
              <small>${escapeHTML(currentUser.email)}</small>
            </div>
          </div>
          <button class="logout-btn" id="logoutBtn">↪ Выйти</button>
        </div>
      </aside>

      <main class="main-area">
        <header class="topbar">
          <div><span class="topbar-dot"></span> MORSECLOUD / WORKSPACE</div>
          <div class="topbar-right">DEVELOPER ENVIRONMENT <span>v1.0</span></div>
        </header>

        <section class="content" id="content"></section>
      </main>
    </div>
    <div id="toast" class="toast"></div>
  `;

  document.querySelector("#logoutBtn").onclick = () => signOut(auth);
  document.querySelector("#homeLink").onclick = event => {
    event.preventDefault();
    showProjects();
  };
  document.querySelector("#projectsNav").onclick = showProjects;
  document.querySelector("#newProjectNav").onclick = createProjectDialog;

  showProjects();
}

async function loadProjects() {
  const q = query(
    collection(db, "projects"),
    where("ownerId", "==", currentUser.uid)
  );

  const result = await getDocs(q);
  projects = result.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}

async function showProjects() {
  const content = document.querySelector("#content");
  content.innerHTML = `
    <div class="page-heading">
      <div>
        <div class="eyebrow">YOUR DIGITAL WORKSPACE</div>
        <h1>Мои проекты<span class="green-dot">.</span></h1>
        <p>Создавай, редактируй и сохраняй свои идеи.</p>
      </div>
      <button class="primary-btn compact" id="createProjectBtn">＋ Новый проект</button>
    </div>
    <div class="stats-grid">
      <div class="stat-card"><span>PROJECTS</span><strong id="projectCount">—</strong><small>Твои проекты</small></div>
      <div class="stat-card"><span>ACCOUNT</span><strong>ACTIVE</strong><small>Аккаунт подключён</small></div>
      <div class="stat-card"><span>ENVIRONMENT</span><strong>READY</strong><small>Firebase connected</small></div>
    </div>
    <div class="section-heading"><h2>Все проекты</h2><span>WORKSPACE / FILES</span></div>
    <div class="project-grid" id="projectGrid"><div class="empty-state">Загрузка проектов...</div></div>
  `;

  document.querySelector("#createProjectBtn").onclick = createProjectDialog;

  try {
    await loadProjects();
    document.querySelector("#projectCount").textContent = projects.length;

    const grid = document.querySelector("#projectGrid");

    if (!projects.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">⌘</div>
          <h3>Пока здесь пусто</h3>
          <p>Создай свой первый проект и начни писать код.</p>
          <button class="primary-btn compact" id="firstProject">Создать проект</button>
        </div>
      `;
      document.querySelector("#firstProject").onclick = createProjectDialog;
      return;
    }

    grid.innerHTML = projects.map(project => `
      <article class="project-card">
        <div class="project-card-top"><span class="project-icon">⌘</span><span class="project-visibility">${project.isPublic ? "PUBLIC" : "PRIVATE"}</span></div>
        <h3>${escapeHTML(project.name)}</h3>
        <p>${escapeHTML(project.description || "Без описания")}</p>
        <div class="project-card-bottom">
          <span>HTML / CSS / JS</span>
          <button data-open="${project.id}">Открыть →</button>
        </div>
      </article>
    `).join("");

    grid.querySelectorAll("[data-open]").forEach(button => {
      button.onclick = () => openProject(button.dataset.open);
    });
  } catch (error) {
    gridError(error);
  }
}

function gridError(error) {
  const grid = document.querySelector("#projectGrid");
  if (grid) grid.innerHTML = `<div class="empty-state">Не удалось загрузить проекты: ${escapeHTML(error.message)}</div>`;
}

function createProjectDialog() {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = `
    <form class="modal" id="projectForm">
      <div class="modal-top"><span>NEW PROJECT</span><button type="button" id="closeModal">×</button></div>
      <h2>Создать проект</h2>
      <label>Название</label>
      <input id="projectName" maxlength="50" placeholder="My awesome website" required>
      <label>Описание</label>
      <textarea id="projectDescription" maxlength="250" placeholder="О чём этот проект?"></textarea>
      <label class="check-label"><input type="checkbox" id="projectPublic"> Сделать проект публичным</label>
      <button class="primary-btn" type="submit">Создать проект →</button>
    </form>
  `;
  document.body.append(modal);
  document.querySelector("#closeModal").onclick = () => modal.remove();

  document.querySelector("#projectForm").onsubmit = async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;

    try {
      const name = document.querySelector("#projectName").value.trim();
      const description = document.querySelector("#projectDescription").value.trim();
      const isPublic = document.querySelector("#projectPublic").checked;

      const created = await addDoc(collection(db, "projects"), {
        name,
        description,
        isPublic,
        ownerId: currentUser.uid,
        ownerName: currentUser.displayName || "Developer",
        files: starterFiles,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      modal.remove();
      showMessage("Проект создан!", "success");
      await openProject(created.id);
    } catch (error) {
      showMessage(readableError(error), "error");
      button.disabled = false;
    }
  };
}

async function openProject(projectId) {
  try {
    const project = projects.find(item => item.id === projectId);
    if (!project || project.ownerId !== currentUser.uid) {
      throw new Error("Проект не найден.");
    }

    activeProject = project;
    files = { ...starterFiles, ...(project.files || {}) };
    activeFile = Object.keys(files)[0] || "index.html";

    renderEditor();
  } catch (error) {
    showMessage(error.message, "error");
  }
}

function renderEditor() {
  const content = document.querySelector("#content");

  content.innerHTML = `
    <div class="editor-heading">
      <button class="back-btn" id="backBtn">← Проекты</button>
      <div class="editor-project-name">${escapeHTML(activeProject.name)}</div>
      <div class="editor-actions">
        <button class="secondary-btn" id="previewBtn">▶ Preview</button>
        <button class="primary-btn compact" id="saveBtn">Сохранить</button>
      </div>
    </div>

    <div class="editor-workspace">
      <aside class="file-sidebar">
        <div class="file-sidebar-title">EXPLORER <span>⌄</span></div>
        <div class="file-project-name">⌄ ${escapeHTML(activeProject.name)}</div>
        <div id="fileList"></div>
        <button class="add-file-btn" id="addFileBtn">＋ Добавить файл</button>
      </aside>

      <section class="code-panel">
        <div class="file-tabs" id="fileTabs"></div>
        <div class="editor-meta"><span>●</span> EDITOR <span id="fileType"></span></div>
        <textarea id="codeEditor" spellcheck="false" autocapitalize="off"></textarea>
        <div class="editor-status"><span>● READY</span><span id="lineCount">1 LINE</span><span>UTF-8</span></div>
      </section>
    </div>
    <div id="previewArea" class="preview-area hidden">
      <div class="preview-toolbar"><span>LIVE PREVIEW</span><button id="closePreview">Закрыть ×</button></div>
      <iframe id="previewFrame" sandbox="allow-scripts" title="Project preview"></iframe>
    </div>
  `;

  document.querySelector("#backBtn").onclick = showProjects;
  document.querySelector("#saveBtn").onclick = saveProject;
  document.querySelector("#previewBtn").onclick = showPreview;
  document.querySelector("#addFileBtn").onclick = addFile;
  document.querySelector("#closePreview").onclick = () => {
    document.querySelector("#previewArea").classList.add("hidden");
  };

  renderFileList();
  selectFile(activeFile);
}

function renderFileList() {
  const list = document.querySelector("#fileList");
  const tabs = document.querySelector("#fileTabs");

  list.innerHTML = Object.keys(files).map(name => `
    <button class="file-item ${name === activeFile ? "active" : ""}" data-file="${escapeHTML(name)}">◇ ${escapeHTML(name)}</button>
  `).join("");

  tabs.innerHTML = Object.keys(files).map(name => `
    <button class="file-tab ${name === activeFile ? "active" : ""}" data-tab="${escapeHTML(name)}">${escapeHTML(name)}</button>
  `).join("");

  list.querySelectorAll("[data-file]").forEach(button => {
    button.onclick = () => selectFile(button.dataset.file);
  });
  tabs.querySelectorAll("[data-tab]").forEach(button => {
    button.onclick = () => selectFile(button.dataset.tab);
  });
}

function selectFile(name) {
  if (!(name in files)) return;

  const editorElement = document.querySelector("#codeEditor");
  if (editorElement && activeFile) {
    files[activeFile] = editorElement.value;
  }

  activeFile = name;
  editorElement.value = files[name] || "";
  document.querySelector("#fileType").textContent = name.split(".").pop().toUpperCase();
  renderFileList();
  updateLineCount();
}

function updateLineCount() {
  const editorElement = document.querySelector("#codeEditor");
  if (!editorElement) return;
  const count = editorElement.value.split("\n").length;
  document.querySelector("#lineCount").textContent = `${count} LINES`;
}

function addFile() {
  const name = prompt("Название файла (например, about.html):");
  if (!name) return;

  const safeName = name.trim();
  if (!/^[a-zA-Z0-9_.-]{1,60}$/.test(safeName) || safeName.includes("..")) {
    showMessage("Недопустимое имя файла.", "error");
    return;
  }
  if (files[safeName]) {
    showMessage("Такой файл уже существует.", "error");
    return;
  }

  files[activeFile] = document.querySelector("#codeEditor").value;
  files[safeName] = "";
  selectFile(safeName);
  showMessage("Файл добавлен.", "success");
}

async function saveProject() {
  const button = document.querySelector("#saveBtn");
  button.disabled = true;
  button.textContent = "Сохранение...";

  try {
    files[activeFile] = document.querySelector("#codeEditor").value;

    await import("./firebase.js").then(async module => {
      const { updateDoc } = await import("firebase/firestore");
      await updateDoc(doc(db, "projects", activeProject.id), {
        files,
        updatedAt: serverTimestamp()
      });
    });

    activeProject.files = { ...files };
    showMessage("Проект сохранён!", "success");
  } catch (error) {
    showMessage(readableError(error), "error");
  } finally {
    button.disabled = false;
    button.textContent = "Сохранить";
  }
}

function showPreview() {
  files[activeFile] = document.querySelector("#codeEditor").value;

  const html = files["index.html"] || "<h1>Добавь index.html</h1>";
  const css = files["style.css"] || "";
  const js = files["script.js"] || "";

  const previewDocument = `
    <!doctype html>
    <html>
    <head><meta charset="UTF-8"><style>${css.replace(/<\/style/gi, "<\\/style")}</style></head>
    <body>
      ${html.replace(/<link[^>]*href=["']style\.css["'][^>]*>/gi, "")
        .replace(/<script[^>]*src=["']script\.js["'][^>]*><\/script>/gi, "")}
      <script>${js.replace(/<\/script/gi, "<\\/script")}<\/script>
    </body>
    </html>
  `;

  const frame = document.querySelector("#previewFrame");
  frame.srcdoc = previewDocument;
  document.querySelector("#previewArea").classList.remove("hidden");
}

async function saveImage(file) {
  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Выбери файл изображения.");
  }

  if (file.size > 300 * 1024) {
    throw new Error("Для первой версии размер картинки ограничен 300 КБ.");
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const imageId = crypto.randomUUID();
  await set(ref(realtimeDB, `userImages/${currentUser.uid}/${imageId}`), {
    data: dataUrl,
    name: file.name,
    contentType: file.type
  });

  return imageId;
}

async function loadImage(imageId) {
  const snapshot = await get(
    ref(realtimeDB, `userImages/${currentUser.uid}/${imageId}`)
  );

  if (!snapshot.exists()) throw new Error("Изображение не найдено.");
  return snapshot.val().data;
}

async function deleteImage(imageId) {
  await remove(ref(realtimeDB, `userImages/${currentUser.uid}/${imageId}`));
}

window.MorseCloud = {
  saveImage,
  loadImage,
  deleteImage
};

onAuthStateChanged(auth, user => {
  currentUser = user;

  if (user) {
    dashboard();
  } else {
    projects = [];
    activeProject = null;
    authScreen();
  }
});
