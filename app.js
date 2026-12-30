document.addEventListener("DOMContentLoaded", () => {
    injectLayout();
    initMineParallax();
    loadServerStatus();
    restoreSession();
});

function injectLayout() {
    const currentPage = window.location.pathname.split("/").pop() || "index.html";

    // Верхняя полоска + Шапка в стиле Joly.Bell
    const headerHtml = `
        <div class="top-strip">ЕСТЬ ТОЛЬКО ВЫЖИВАНИЕ И ПОБЕДА. ОСТАЛЬНОЕ — СТАТИСТИКА.</div>
        <header class="navbar">
            <div style="display:flex; align-items:center; gap:12px;">
                <button class="burger-btn" onclick="toggleMobileMenu()" aria-label="Меню">☰</button>
                <nav class="nav-left" id="mainNav">
                    <a href="guides.html" class="nav-link ${currentPage === 'guides.html' ? 'active' : ''}">Полезная информация</a>
                    <a href="launcher.html" class="nav-link ${currentPage === 'launcher.html' ? 'active' : ''}">Установщик</a>
                    <a href="map.html" class="nav-link ${currentPage === 'map.html' ? 'active' : ''}">Карта</a>
                </nav>
            </div>

            <a href="index.html" class="brand-center" title="На главную">
                <div class="brand-box" id="brandName">${SERVER_NAME}</div>
                <div class="brand-sub">${SERVER_SUBTITLE}</div>
            </a>

            <div class="nav-right">
                <div class="coins-badge" onclick="openProfileDrawer()" title="Баланс монет и пополнение">
                    <span>🪙</span>
                    <span id="headerCoins">0</span>
                </div>
                <button class="profile-btn" onclick="openProfileDrawer()" title="Личный кабинет">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                        <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                </button>
            </div>
        </header>

        <!-- Выезжающая панель Профиля, Статистики и Магазина комплектов -->
        <div class="drawer-backdrop" id="drawerBackdrop" onclick="closeProfileDrawer()"></div>
        <aside class="profile-drawer" id="profileDrawer">
            <div class="drawer-header">
                <h3 style="letter-spacing:1.5px; text-transform:uppercase;">Личный кабинет</h3>
                <button class="drawer-close" onclick="closeProfileDrawer()">✕</button>
            </div>
            <div id="drawerContent"></div>
        </aside>
    `;

    document.body.insertAdjacentHTML("afterbegin", headerHtml);
    document.title = `${SERVER_NAME} — ${SERVER_SUBTITLE}`;
}

function toggleMobileMenu() {
    document.getElementById("mainNav").classList.toggle("mobile-open");
}

function openProfileDrawer() {
    document.getElementById("drawerBackdrop").classList.add("open");
    document.getElementById("profileDrawer").classList.add("open");
    renderProfileDrawer();
}

function closeProfileDrawer() {
    document.getElementById("drawerBackdrop").classList.remove("open");
    document.getElementById("profileDrawer").classList.remove("open");
}

// ==================== ПЛАВНЫЙ СПУСК В ШАХТУ ПРИ СКРОЛЛЕ ====================
function initMineParallax() {
    const bg = document.getElementById("mineDepthBg");
    const indicator = document.getElementById("depthIndicator");
    if (!bg) return;

    const layers = [
        { pct: 0.0,  rgb: "22,36,24",  label: "Y: +72 // ПОВЕРХНОСТЬ (ДЁРН И НЕБО)" },
        { pct: 0.25, rgb: "34,37,42",  label: "Y: +32 // КАМЕННЫЙ СЛОЙ (ЖЕЛЕЗО И УГОЛЬ)" },
        { pct: 0.55, rgb: "22,23,28",  label: "Y: -16 // ГЛУБИННЫЙ СЛАНЕЦ (ЗОЛОТО И РЕДСТОУН)" },
        { pct: 0.82, rgb: "14,26,34",  label: "Y: -54 // АЛМАЗНЫЙ ГОРИЗОНТ" },
        { pct: 1.0,  rgb: "9,9,11",    label: "Y: -64 // БЕДРОК // ГЛУБИНА" }
    ];

    function updateDepth() {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));

        let lower = layers[0], upper = layers[layers.length - 1];
        for (let i = 0; i < layers.length - 1; i++) {
            if (progress >= layers[i].pct && progress <= layers[i + 1].pct) {
                lower = layers[i];
                upper = layers[i + 1];
                break;
            }
        }

        const c1 = lower.rgb.split(",").map(Number);
        const c2 = upper.rgb.split(",").map(Number);
        const span = Math.max(0.001, upper.pct - lower.pct);
        const t = (progress - lower.pct) / span;
        const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
        const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
        const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);

        bg.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
        if (indicator) indicator.textContent = lower.label;
    }


    window.addEventListener("scroll", updateDepth, { passive: true });
    updateDepth();
}
// ==================== СОСТОЯНИЕ ИГРОКА И API СЕРВЕРА ====================
let serverState = { era: 1, online: 0, kits: [] };
let userSession = null;

async function loadServerStatus() {
    try {
        const res = await fetch(`${API_URL}/api/status`);
        const data = await res.json();
        if (data.ok) {
            serverState = data;
            const eraEl = document.getElementById("heroEraBadge");
            if (eraEl) eraEl.textContent = `СТАДИЯ МИРА: ${data.era} // ОНЛАЙН: ${data.online}`;
            renderProfileDrawer();
        }
    } catch (e) {
        // Сервер оффлайн или запускается локально без поднятого сервера
    }
}

async function restoreSession() {
    const saved = localStorage.getItem("eracore_session");
    if (!saved) return;
    try {
        const creds = JSON.parse(saved);
        await performLogin(creds.user, creds.pass, true);
    } catch (e) {}
}

async function performLogin(user, pass, silent = false) {
    try {
        const res = await fetch(`${API_URL}/api/login`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: `user=${encodeURIComponent(user)}&pass=${encodeURIComponent(pass)}`
        });
        const data = await res.json();
        if (data.ok) {
            userSession = { ...data, pass };
            localStorage.setItem("eracore_session", JSON.stringify({ user, pass }));
            document.getElementById("headerCoins").textContent = data.coins;
            renderProfileDrawer();
            return true;
        } else if (!silent) {
            alert(data.msg || "Ошибка входа");
        }
    } catch (e) {
        if (!silent) alert("Сервер временно недоступен. Проверьте IP в config.js или статус сервера.");
    }
    return false;
}

function logoutUser() {
    userSession = null;
    localStorage.removeItem("eracore_session");
    document.getElementById("headerCoins").textContent = "0";
    renderProfileDrawer();
}

async function buyKitFromWeb(kitId) {
    if (!userSession) return;
    try {
        const res = await fetch(`${API_URL}/api/buy_kit`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: `user=${encodeURIComponent(userSession.user)}&pass=${encodeURIComponent(userSession.pass)}&kitId=${encodeURIComponent(kitId)}`
        });
        const data = await res.json();
        alert(data.msg || "Запрос выполнен");
        await performLogin(userSession.user, userSession.pass, true);
    } catch (e) {
        alert("Ошибка соединения с игровым сервером");
    }
}

function renderProfileDrawer() {
    const box = document.getElementById("drawerContent");
    if (!box) return;

    if (!userSession) {
        box.innerHTML = `
            <p style="font-size:13px; color:#9ca3af; line-height:1.6; margin-bottom:18px;">
                Войдите под своим игровым ником и паролем, который вы указали при регистрации в игре (<code style="color:#fff;">/register</code>).
            </p>
            <input type="text" id="loginUser" class="input-field" placeholder="Ваш игровой ник">
            <input type="password" id="loginPass" class="input-field" placeholder="Ваш пароль">
            <button class="btn-primary" style="width:100%;" onclick="handleLoginSubmit()">Войти в кабинет</button>
        `;
        return;
    }

    const skinSrc = userSession.skin || userSession.user;
    const avatarUrl = skinSrc.startsWith("http")
        ? "https://mc-heads.net" + "/avatar/" + encodeURIComponent(userSession.user) + "/48"
        : "https://mc-heads.net" + "/avatar/" + encodeURIComponent(skinSrc) + "/48";

    const kd = userSession.deaths === 0 ? userSession.kills : (userSession.kills / userSession.deaths).toFixed(2);
    const hours = Math.floor(userSession.playSeconds / 3600);
    const mins = Math.floor((userSession.playSeconds % 3600) / 60);

    let kitsHtml = "";
    if (serverState.kits && serverState.kits.length > 0) {
        kitsHtml = serverState.kits.map(k => {
            const locked = k.remMs !== 0;
            return `
                <div class="kit-card">
                    <h4>${k.name}</h4>
                    <p>${k.desc}</p>
                    <div class="kit-footer">
                        <span style="font-family:'JetBrains Mono',monospace; font-size:11px; color:${locked ? '#ef4444' : '#10b981'};">
                            ${k.status}
                        </span>
                        <button class="${locked ? 'btn-outline' : 'btn-primary'}" style="padding:7px 14px; font-size:11px;"
                                ${locked ? 'disabled style="opacity:0.45; cursor:not-allowed; padding:7px 14px; font-size:11px;"' : ''}
                                onclick="buyKitFromWeb('${k.id}')">
                            ${k.price} 🪙
                        </button>
                    </div>
                </div>
            `;
        }).join("");
    } else {
        kitsHtml = `<p style="font-size:12px; color:#9ca3af;">Загрузите статус сервера для отображения комплектов...</p>`;
    }

    box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
            <div>
                <div style="font-size:11px; color:#9ca3af; text-transform:uppercase;">Боец</div>
                <div style="font-size:18px; font-weight:900;">${userSession.user}</div>
            </div>
            <button class="btn-outline" style="padding:6px 12px; font-size:11px;" onclick="logoutUser()">Выйти</button>
        </div>

        <div style="background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.35); padding:14px; display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
            <div>
                <div style="font-size:11px; color:#f59e0b; text-transform:uppercase;">Ваш баланс</div>
                <div style="font-family:'JetBrains Mono',monospace; font-size:20px; font-weight:700;">${userSession.coins} монет</div>
            </div>
            <a href="${PAYMENT_URL}" target="_blank" class="btn-primary" style="padding:9px 14px; font-size:11px;">Пополнить</a>
        </div>

        <div style="background:#141419; border:1px solid rgba(255,255,255,0.12); padding:12px; margin-bottom:16px;">
            <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
                <img src="${avatarUrl}" width="42" height="42" style="border:1px solid rgba(255,255,255,0.2); image-rendering:pixelated;" alt="Skin">
                <div>
                    <div style="font-size:11px; color:#9ca3af; text-transform:uppercase;">Внешность персонажа</div>
                    <div style="font-size:12px; color:#fff; word-break:break-all;">${skinSrc}</div>
                </div>
            </div>
            <div style="display:flex; gap:6px;">
                <input type="text" id="skinInput" class="input-field" style="margin-bottom:0; padding:8px 10px; font-size:12px;" placeholder="Ник или ссылка на .png">
                <button class="btn-primary" style="padding:8px 14px; font-size:11px; white-space:nowrap;" onclick="applySkinFromWeb()">Скин</button>
            </div>
        </div>

        <div class="stat-grid">
            <div class="stat-box"><span>Убийств</span><strong>${userSession.kills}</strong></div>
            <div class="stat-box"><span>Смертей (K/D ${kd})</span><strong>${userSession.deaths}</strong></div>
            <div class="stat-box"><span>Заражённых</span><strong>${userSession.mobKills}</strong></div>
            <div class="stat-box"><span>В игре</span><strong>${hours}ч ${mins}м</strong></div>
        </div>

        <h4 style="font-size:12px; letter-spacing:1.5px; text-transform:uppercase; margin:20px 0 12px; color:#9ca3af;">
            Комплекты (5-часовая задержка стадий)
        </h4>
        ${kitsHtml}
    `;

}

function handleLoginSubmit() {
    const u = document.getElementById("loginUser").value.trim();
    const p = document.getElementById("loginPass").value;
    if (u && p) performLogin(u, p, false);
}
async function applySkinFromWeb() {
    if (!userSession) return;
    const skinVal = document.getElementById("skinInput").value.trim();
    if (!skinVal) {
        alert("Введите ник лицензионного аккаунта или прямую ссылку на PNG-файл скина!");
        return;
    }
    try {
        const res = await fetch(`${API_URL}/api/set_skin`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: `user=${encodeURIComponent(userSession.user)}&pass=${encodeURIComponent(userSession.pass)}&skin=${encodeURIComponent(skinVal)}`
        });
        const data = await res.json();
        alert(data.msg || "Скин обновлён!");
        if (data.ok) {
            userSession.skin = skinVal;
            renderProfileDrawer();
        }
    } catch (e) {
        alert("Ошибка соединения с сервером");
    }
}
