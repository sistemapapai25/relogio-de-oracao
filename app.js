const CONFIG = {
  supabaseUrl: "https://fdaouqztfkjhgeekfytd.supabase.co/rest/v1/",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZkYW91cXp0ZmtqaGdlZWtmeXRkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY4MjYzMDIsImV4cCI6MjA5MjQwMjMwMn0.Mew4kOT0Vm3zeKTXXRJMtKw7_dXoyM58oRunwvQKC0A",
};
 
function sanitizeSupabaseUrl(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url) return url;
  return url.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
}
 
const EVENT = {
  title: "Escala de 24 Horas de Oração",
  start: new Date(2026, 3, 23, 18, 0, 0),
  end: new Date(2026, 3, 24, 18, 0, 0),
  slotMinutes: 30,
};
 
const el = {
  grid: document.getElementById("grid"),
  statusbar: document.getElementById("statusbar"),
  statTotalTurnos: document.getElementById("stat-total-turnos"),
  statLivres: document.getElementById("stat-livres"),
  statOcupados: document.getElementById("stat-ocupados"),
  statTotalPessoas: document.getElementById("stat-total-pessoas"),
  search: document.getElementById("search"),
  filter: document.getElementById("filter"),
  btnCopyLink: document.getElementById("btn-copy-link"),
  btnCopy: document.getElementById("btn-copy"),
  btnAdmin: document.getElementById("btn-admin"),
  modalBackdrop: document.getElementById("modal-backdrop"),
  modalTitle: document.getElementById("modal-title"),
  modalClose: document.getElementById("modal-close"),
  btnCancelar: document.getElementById("btn-cancelar"),
  btnConfirmar: document.getElementById("btn-confirmar"),
  formInscricao: document.getElementById("form-inscricao"),
  nome: document.getElementById("nome"),
  nomeHelp: document.getElementById("nome-help"),
  adminBackdrop: document.getElementById("admin-backdrop"),
  adminClose: document.getElementById("admin-close"),
  formAdminLogin: document.getElementById("form-admin-login"),
  adminEmail: document.getElementById("admin-email"),
  adminPass: document.getElementById("admin-pass"),
  btnAdminLogout: document.getElementById("btn-admin-logout"),
  adminState: document.getElementById("admin-state"),
  btnReset: document.getElementById("btn-reset"),
};
 
function normalizeName(input) {
  return input.trim().replace(/\s+/g, " ");
}
 
function pad2(n) {
  return String(n).padStart(2, "0");
}
 
function formatDateBRFromYYYYMMDD(yyyyMmDd) {
  const [y, m, d] = yyyyMmDd.split("-").map((v) => Number(v));
  return `${pad2(d)}/${pad2(m)}/${y}`;
}
 
function formatDayMonthFromYYYYMMDD(yyyyMmDd) {
  const [, m, d] = yyyyMmDd.split("-").map((v) => Number(v));
  return `${pad2(d)}/${pad2(m)}`;
}
 
function formatTimeHHMM(timeValue) {
  if (!timeValue) return "";
  const [h, m] = String(timeValue).split(":");
  return `${h}:${m}`;
}
 
function toYYYYMMDDLocal(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
 
function toHHMMSSLocal(date) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:00`;
}
 
function slotCount() {
  return Math.round((EVENT.end.getTime() - EVENT.start.getTime()) / (EVENT.slotMinutes * 60_000));
}
 
function buildTurnosSeed() {
  const total = slotCount();
  const out = [];
  for (let i = 0; i < total; i += 1) {
    const start = new Date(EVENT.start.getTime() + i * EVENT.slotMinutes * 60_000);
    const end = new Date(start.getTime() + EVENT.slotMinutes * 60_000);
    out.push({
      data: toYYYYMMDDLocal(start),
      hora_inicio: toHHMMSSLocal(start),
      hora_fim: toHHMMSSLocal(end),
    });
  }
  return out;
}
 
function debounce(fn, waitMs) {
  let t = 0;
  return (...args) => {
    window.clearTimeout(t);
    t = window.setTimeout(() => fn(...args), waitMs);
  };
}
 
function showStatus(message) {
  el.statusbar.textContent = message || "";
}
 
function openModal(turno) {
  state.activeTurnoId = turno.id;
  el.modalTitle.textContent = `Entrar: ${formatDateBRFromYYYYMMDD(turno.data)} • ${formatTimeHHMM(turno.hora_inicio)} às ${formatTimeHHMM(turno.hora_fim)}`;
  el.nome.value = "";
  el.nomeHelp.textContent = "";
  el.modalBackdrop.classList.remove("hidden");
  window.setTimeout(() => el.nome.focus(), 0);
}
 
function closeModal() {
  state.activeTurnoId = null;
  el.modalBackdrop.classList.add("hidden");
}
 
function openAdmin() {
  el.adminBackdrop.classList.remove("hidden");
  refreshAdminState();
}
 
function closeAdmin() {
  el.adminBackdrop.classList.add("hidden");
}
 
function safeText(s) {
  const span = document.createElement("span");
  span.textContent = s;
  return span.textContent;
}
 
const state = {
  supabase: null,
  loading: false,
  turnos: [],
  inscricoesByTurnoId: new Map(),
  activeTurnoId: null,
  filter: "all",
  search: "",
  isAdmin: false,
  adminUserEmail: null,
  channel: null,
  channelTurnos: null,
};
 
function getFilteredTurnos() {
  const q = state.search.trim().toLowerCase();
  return state.turnos.filter((t) => {
    const names = state.inscricoesByTurnoId.get(t.id) || [];
    const isBusy = names.length > 0;
    if (state.filter === "free" && isBusy) return false;
    if (state.filter === "busy" && !isBusy) return false;
    if (!q) return true;
    return names.some((n) => n.nome.toLowerCase().includes(q));
  });
}
 
function renderStats() {
  const totalTurnos = state.turnos.length;
  let livres = 0;
  let ocupados = 0;
  let totalPessoas = 0;
 
  for (const t of state.turnos) {
    const names = state.inscricoesByTurnoId.get(t.id) || [];
    totalPessoas += names.length;
    if (names.length === 0) livres += 1;
    else ocupados += 1;
  }
 
  el.statTotalTurnos.textContent = String(totalTurnos);
  el.statLivres.textContent = String(livres);
  el.statOcupados.textContent = String(ocupados);
  el.statTotalPessoas.textContent = String(totalPessoas);
}
 
function buildCard(turno) {
  const names = state.inscricoesByTurnoId.get(turno.id) || [];
  const isBusy = names.length > 0;
 
  const card = document.createElement("div");
  card.className = "card";
 
  const top = document.createElement("div");
  top.className = "card__top";
 
  const left = document.createElement("div");
  const date = document.createElement("div");
  date.className = "card__date";
  date.textContent = formatDateBRFromYYYYMMDD(turno.data);
  const time = document.createElement("div");
  time.className = "card__time";
  time.textContent = `${formatTimeHHMM(turno.hora_inicio)} às ${formatTimeHHMM(turno.hora_fim)}`;
  left.appendChild(date);
  left.appendChild(time);
 
  const badge = document.createElement("div");
  badge.className = `badge ${isBusy ? "badge--busy" : "badge--free"}`;
  badge.textContent = isBusy ? "OCUPADO" : "LIVRE";
 
  top.appendChild(left);
  top.appendChild(badge);
 
  const list = document.createElement("ul");
  list.className = "names";
 
  if (names.length === 0) {
    const li = document.createElement("li");
    li.className = "name";
    const span = document.createElement("span");
    span.className = "name__text";
    span.textContent = "Nenhum nome neste horário.";
    li.appendChild(span);
    list.appendChild(li);
  } else {
    for (const n of names) {
      const li = document.createElement("li");
      li.className = "name";
      const span = document.createElement("span");
      span.className = "name__text";
      span.textContent = n.nome;
      li.appendChild(span);
      if (state.isAdmin) {
        const btn = document.createElement("button");
        btn.className = "btn btn--small btn--danger";
        btn.type = "button";
        btn.textContent = "Remover";
        btn.addEventListener("click", async () => {
          await removeInscricao(turno.id, n.id);
        });
        li.appendChild(btn);
      }
      list.appendChild(li);
    }
  }
 
  const footer = document.createElement("div");
  footer.className = "card__footer";
 
  const btnJoin = document.createElement("button");
  btnJoin.className = "btn btn--primary";
  btnJoin.type = "button";
  btnJoin.textContent = "Entrar neste horário";
  btnJoin.addEventListener("click", () => openModal(turno));
 
  footer.appendChild(btnJoin);
 
  if (state.isAdmin) {
    const adminRow = document.createElement("div");
    adminRow.style.display = "flex";
    adminRow.style.gap = "10px";
 
    const btnClear = document.createElement("button");
    btnClear.className = "btn btn--small btn--ghost";
    btnClear.type = "button";
    btnClear.textContent = "Limpar";
    btnClear.addEventListener("click", async () => {
      const ok = window.confirm("Limpar todos os nomes deste horário?");
      if (!ok) return;
      await clearTurno(turno.id);
    });
 
    adminRow.appendChild(btnClear);
    footer.appendChild(adminRow);
  }
 
  card.appendChild(top);
  card.appendChild(list);
  card.appendChild(footer);
  return card;
}
 
function renderGrid() {
  const items = getFilteredTurnos();
  el.grid.innerHTML = "";
  for (const t of items) el.grid.appendChild(buildCard(t));
  renderStats();
}
 
async function refreshAdminState() {
  const {
    data: { user },
  } = await state.supabase.auth.getUser();
  state.isAdmin = Boolean(user);
  state.adminUserEmail = user?.email || null;
  el.btnAdmin.textContent = state.isAdmin ? "Admin (logado)" : "Admin";
  el.adminState.textContent = state.isAdmin ? `Logado como: ${state.adminUserEmail}` : "Faça login para administrar (remoção, limpeza e redefinição).";
  el.btnAdminLogout.disabled = !state.isAdmin;
  renderGrid();
}
 
async function loadData() {
  state.loading = true;
  el.grid.setAttribute("aria-busy", "true");
  showStatus("Carregando escala…");
 
  const { data, error } = await state.supabase
    .from("turnos")
    .select("id,data,hora_inicio,hora_fim,created_at,inscricoes(id,nome,created_at)")
    .order("data", { ascending: true })
    .order("hora_inicio", { ascending: true });
 
  if (error) {
    showStatus(`Erro ao carregar: ${safeText(error.message)}`);
    state.turnos = [];
    state.inscricoesByTurnoId = new Map();
    renderGrid();
    state.loading = false;
    el.grid.setAttribute("aria-busy", "false");
    return;
  }
 
  state.turnos = (data || []).map((t) => ({
    id: t.id,
    data: t.data,
    hora_inicio: t.hora_inicio,
    hora_fim: t.hora_fim,
  }));
  const map = new Map();
  for (const t of data || []) {
    const list = (t.inscricoes || [])
      .slice()
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .map((i) => ({ id: i.id, nome: i.nome }));
    map.set(t.id, list);
  }
  state.inscricoesByTurnoId = map;
  renderGrid();
 
  if (state.turnos.length === 0) showStatus("Nenhum turno encontrado no banco. Rode o SQL de seed para criar os 48 turnos.");
  else showStatus("Pronto. Atualiza em tempo real.");
 
  state.loading = false;
  el.grid.setAttribute("aria-busy", "false");
}
 
async function insertInscricao(turnoId, nome) {
  const normalized = normalizeName(nome);
  if (normalized.length < 3) {
    el.nomeHelp.textContent = "Digite seu nome completo.";
    return;
  }
  el.nomeHelp.textContent = "";
 
  try {
    showStatus("Salvando sua inscrição…");
    const { error } = await state.supabase.from("inscricoes").insert({ turno_id: turnoId, nome: normalized });
    if (!error) {
      closeModal();
      showStatus("Inscrição confirmada. Que Deus te abençoe.");
      return;
    }
 
    if (String(error.code) === "23505") {
      el.nomeHelp.textContent = "Este nome já está cadastrado neste horário.";
      showStatus("Este nome já está cadastrado neste horário.");
      return;
    }
    el.nomeHelp.textContent = `Erro: ${safeText(error.message)}`;
    showStatus(`Erro ao salvar: ${safeText(error.message)}`);
  } catch (err) {
    const msg = String(err?.message || err || "Erro desconhecido");
    el.nomeHelp.textContent = "Não foi possível salvar. Verifique sua conexão e rode o site por um endereço http (ex.: npm run dev).";
    showStatus(`Falha de conexão (possível CORS): ${safeText(msg)}`);
  }
}
 
function removeInscricaoFromState(turnoId, inscricaoId) {
  const list = state.inscricoesByTurnoId.get(turnoId) || [];
  const next = list.filter((x) => x.id !== inscricaoId);
  state.inscricoesByTurnoId.set(turnoId, next);
}
 
async function removeInscricao(turnoId, inscricaoId) {
  if (!state.isAdmin) return;
  const { error } = await state.supabase.from("inscricoes").delete().eq("id", inscricaoId);
  if (error) {
    showStatus(`Erro ao remover: ${safeText(error.message)}`);
    return;
  }
  removeInscricaoFromState(turnoId, inscricaoId);
  renderGrid();
  showStatus("Nome removido.");
}
 
async function clearTurno(turnoId) {
  if (!state.isAdmin) return;
  const { error } = await state.supabase.from("inscricoes").delete().eq("turno_id", turnoId);
  if (error) {
    showStatus(`Erro ao limpar: ${safeText(error.message)}`);
    return;
  }
  state.inscricoesByTurnoId.set(turnoId, []);
  renderGrid();
  showStatus("Horário limpo.");
}
 
async function resetScale() {
  if (!state.isAdmin) {
    showStatus("Entre como admin para redefinir a escala.");
    return;
  }
  const ok = window.confirm("Isso vai apagar todas as inscrições e recriar os 48 turnos. Continuar?");
  if (!ok) return;
 
  showStatus("Redefinindo…");
  const a = await state.supabase.from("inscricoes").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  if (a.error) {
    showStatus(`Erro ao limpar inscrições: ${safeText(a.error.message)}`);
    return;
  }
 
  const b = await state.supabase.from("turnos").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  if (b.error) {
    showStatus(`Erro ao limpar turnos: ${safeText(b.error.message)}`);
    return;
  }
 
  const seed = buildTurnosSeed();
  const c = await state.supabase.from("turnos").insert(seed);
  if (c.error) {
    showStatus(`Erro ao recriar turnos: ${safeText(c.error.message)}`);
    return;
  }
 
  await loadData();
  showStatus("Escala redefinida.");
}
 
function getShareUrl() {
  const url = new URL(window.location.href);
  url.hash = "";
  return url.toString();
}

function buildWhatsappText() {
  const shareUrl = getShareUrl();
  const lines = [];
  lines.push(`ESCALA - 24 HORAS DE ORAÇÃO`);
  lines.push(`Link para inscrição: ${shareUrl}`);
  lines.push("");
 
  const byDate = new Map();
  for (const t of state.turnos) {
    if (!byDate.has(t.data)) byDate.set(t.data, []);
    byDate.get(t.data).push(t);
  }
 
  const dates = Array.from(byDate.keys()).sort();
  for (const d of dates) {
    lines.push(formatDayMonthFromYYYYMMDD(d));
    for (const t of byDate.get(d)) {
      const names = state.inscricoesByTurnoId.get(t.id) || [];
      const base = `${formatTimeHHMM(t.hora_inicio)} às ${formatTimeHHMM(t.hora_fim)} - `;
      if (names.length === 0) lines.push(`${base}Livre`);
      else lines.push(`${base}Ocupado por: ${names.map((n) => n.nome).join(", ")}`);
    }
    lines.push("");
  }
 
  return lines.join("\n").trim();
}
 
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showStatus("Texto copiado. Cole no WhatsApp.");
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand("copy");
      showStatus("Texto copiado. Cole no WhatsApp.");
    } catch {
      showStatus("Não foi possível copiar automaticamente. Selecione e copie manualmente.");
      window.prompt("Copie o texto abaixo:", text);
    } finally {
      document.body.removeChild(ta);
    }
  }
}
 
function setupRealtime() {
  if (state.channel) state.supabase.removeChannel(state.channel);
  if (state.channelTurnos) state.supabase.removeChannel(state.channelTurnos);
 
  state.channel = state.supabase
    .channel("realtime-inscricoes")
    .on("postgres_changes", { event: "*", schema: "public", table: "inscricoes" }, async (payload) => {
      if (payload.eventType === "INSERT") {
        const row = payload.new;
        const turnoId = row.turno_id;
        const list = state.inscricoesByTurnoId.get(turnoId) || [];
        if (!list.some((x) => x.id === row.id)) {
          list.push({ id: row.id, nome: row.nome });
          state.inscricoesByTurnoId.set(turnoId, list);
          renderGrid();
        }
        return;
      }
      if (payload.eventType === "DELETE") {
        const row = payload.old;
        const turnoId = row.turno_id;
        if (!turnoId) {
          await loadData();
          return;
        }
        const list = state.inscricoesByTurnoId.get(turnoId) || [];
        const next = list.filter((x) => x.id !== row.id);
        state.inscricoesByTurnoId.set(turnoId, next);
        renderGrid();
        return;
      }
      await loadData();
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") showStatus("Pronto. Atualiza em tempo real.");
    });
 
  state.channelTurnos = state.supabase
    .channel("realtime-turnos")
    .on("postgres_changes", { event: "*", schema: "public", table: "turnos" }, async () => {
      await loadData();
    })
    .subscribe();
}
 
async function adminLogin(email, password) {
  const { error } = await state.supabase.auth.signInWithPassword({ email, password });
  if (error) {
    showStatus(`Erro no login admin: ${safeText(error.message)}`);
    return;
  }
  showStatus("Admin logado.");
  await refreshAdminState();
}
 
async function adminLogout() {
  await state.supabase.auth.signOut();
  showStatus("Admin saiu.");
  await refreshAdminState();
}
 
function init() {
  const supabaseUrl = sanitizeSupabaseUrl(CONFIG.supabaseUrl);
  const missing = [supabaseUrl, CONFIG.supabaseAnonKey].some((v) => !v || v.includes("COLE_AQUI"));
  if (missing) {
    el.grid.setAttribute("aria-busy", "false");
    el.grid.innerHTML =
      '<div class="card" style="grid-column: 1 / -1"><div class="card__date">Configuração necessária</div><div class="card__time">Edite o arquivo app.js e cole sua SUPABASE_URL e SUPABASE_ANON_KEY.</div></div>';
    showStatus("Configure o Supabase para começar.");
    return;
  }
 
  if (window.location.protocol === "file:") {
    showStatus("Abra este projeto por http (ex.: npm run dev). Abrir via arquivo (file://) pode bloquear o Supabase.");
  }
 
  state.supabase = window.supabase.createClient(supabaseUrl, CONFIG.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
 
  el.filter.addEventListener("change", () => {
    state.filter = el.filter.value;
    renderGrid();
  });
  el.search.addEventListener(
    "input",
    debounce(() => {
      state.search = el.search.value;
      renderGrid();
    }, 150),
  );
 
  el.btnCopyLink?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(getShareUrl());
      showStatus("Link copiado. Cole no WhatsApp.");
    } catch {
      await copyText(getShareUrl());
    }
  });

  el.btnCopy.addEventListener("click", async () => {
    const text = buildWhatsappText();
    await copyText(text);
  });
 
  el.btnAdmin.addEventListener("click", openAdmin);
  el.adminClose.addEventListener("click", closeAdmin);
  el.adminBackdrop.addEventListener("click", (e) => {
    if (e.target === el.adminBackdrop) closeAdmin();
  });
 
  el.modalClose.addEventListener("click", closeModal);
  el.btnCancelar.addEventListener("click", closeModal);
  el.modalBackdrop.addEventListener("click", (e) => {
    if (e.target === el.modalBackdrop) closeModal();
  });
 
  el.formInscricao.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.activeTurnoId) return;
    const prev = el.btnConfirmar.disabled;
    el.btnConfirmar.disabled = true;
    try {
      await insertInscricao(state.activeTurnoId, el.nome.value);
    } finally {
      el.btnConfirmar.disabled = prev;
    }
  });
 
  el.formAdminLogin.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = el.adminEmail.value.trim();
    const password = el.adminPass.value;
    if (!email || !password) {
      showStatus("Preencha e-mail e senha do admin.");
      return;
    }
    await adminLogin(email, password);
  });
 
  el.btnAdminLogout.addEventListener("click", adminLogout);
  el.btnReset.addEventListener("click", resetScale);
 
  state.supabase.auth.onAuthStateChange(async () => {
    await refreshAdminState();
  });
 
  refreshAdminState().then(() => {
    loadData().then(() => setupRealtime());
  });
}
 
init();
