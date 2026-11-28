import OBR from "@owlbear-rodeo/sdk";
import "./style.css";

const EXT = "com.suamesa.controle-iniciativa";
const KEY = `${EXT}/estado`;
const app = document.querySelector("#app");

let state = { combatants: [], current: 0, round: 1, active: false };
let ready = false;

app.innerHTML = `
  <header>
    <div>
      <div class="eyebrow">FERRAMENTA DE COMBATE</div>
      <h1>Iniciativa</h1>
    </div>
    <div class="round" id="round">Rodada 1</div>
  </header>

  <section class="strip-wrap">
    <div class="section-label">ORDEM DE COMBATE</div>
    <div id="strip" class="strip"><div class="empty">Adicione combatentes para começar.</div></div>
  </section>

  <section class="turn-controls">
    <button id="previous" class="btn secondary">← Anterior</button>
    <button id="next" class="btn primary">Próximo turno →</button>
  </section>

  <section class="panel">
    <div class="section-label">ADICIONAR COMBATENTE</div>
    <form id="add-form">
      <label>Nome
        <input id="name" maxlength="40" placeholder="Ex.: Droltta Tzuentes" required>
      </label>
      <div class="two">
        <label>Iniciativa
          <input id="initiative" type="number" placeholder="Ex.: 18" required>
        </label>
        <label>URL do retrato (opcional)
          <input id="portrait" type="url" placeholder="https://...">
        </label>
      </div>
      <button class="btn add" type="submit">＋ Adicionar à iniciativa</button>
    </form>
    <p class="hint">Dica: use um link direto para a imagem, terminado em .png, .jpg ou .webp.</p>
  </section>

  <section class="panel roster-panel">
    <div class="roster-head">
      <div class="section-label">COMBATENTES</div>
      <button id="reset" class="text-btn">Encerrar combate</button>
    </div>
    <div id="roster"></div>
  </section>
  <footer><span id="status">Aguardando Owlbear Rodeo…</span><span>Controle de Iniciativa • PT-BR</span></footer>
`;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function sortState() {
  state.combatants.sort((a,b) => Number(b.initiative) - Number(a.initiative));
  if (!state.combatants.length) state.current = 0;
  else state.current = Math.max(0, Math.min(state.current, state.combatants.length - 1));
}

async function save() {
  if (OBR.isAvailable && ready) {
    try { await OBR.room.setMetadata({ [KEY]: state }); } catch (e) { console.error(e); $("status").textContent = "Não foi possível sincronizar."; }
  }
  render();
}

function render() {
  sortState();
  $("round").textContent = `Rodada ${state.round}`;
  $("strip").innerHTML = state.combatants.length ? state.combatants.map((c,i) => `
    <div class="fighter ${i === state.current && state.active ? "current" : ""}" title="${esc(c.name)} — iniciativa ${esc(c.initiative)}">
      <div class="portrait">${c.portrait ? `<img src="${esc(c.portrait)}" alt="">` : `<span>${esc(c.name.slice(0,1).toUpperCase())}</span>`}</div>
      <div class="fighter-name">${esc(c.name)}</div>
      <div class="score">${esc(c.initiative)}</div>
      ${i === state.current && state.active ? `<div class="turn-tag">AGORA</div>` : ""}
    </div>`).join("") : `<div class="empty">Adicione combatentes para começar.</div>`;

  $("roster").innerHTML = state.combatants.length ? state.combatants.map((c,i) => `
    <div class="roster-row ${i === state.current && state.active ? "selected" : ""}">
      <div class="mini">${c.portrait ? `<img src="${esc(c.portrait)}" alt="">` : esc(c.name.slice(0,1).toUpperCase())}</div>
      <div class="row-name"><strong>${esc(c.name)}</strong><small>Iniciativa ${esc(c.initiative)}</small></div>
      <button class="icon-btn edit" data-edit="${i}" title="Editar iniciativa">✎</button>
      <button class="icon-btn delete" data-delete="${i}" title="Remover">×</button>
    </div>`).join("") : `<div class="empty small-empty">Nenhum combatente cadastrado.</div>`;

  $("previous").disabled = !state.combatants.length;
  $("next").disabled = !state.combatants.length;
  $("reset").disabled = !state.combatants.length;
}

$("add-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("name").value.trim();
  const initiative = Number($("initiative").value);
  const portrait = $("portrait").value.trim();
  if (!name || !Number.isFinite(initiative)) return;
  state.combatants.push({ id: crypto.randomUUID(), name, initiative, portrait });
  sortState();
  if (!state.active) state.current = 0;
  state.active = true;
  $("add-form").reset();
  await save();
});

$("next").addEventListener("click", async () => {
  if (!state.combatants.length) return;
  state.active = true;
  state.current++;
  if (state.current >= state.combatants.length) {
    state.current = 0;
    state.round++;
  }
  await save();
});

$("previous").addEventListener("click", async () => {
  if (!state.combatants.length) return;
  state.active = true;
  state.current--;
  if (state.current < 0) {
    state.current = state.combatants.length - 1;
    state.round = Math.max(1, state.round - 1);
  }
  await save();
});

$("roster").addEventListener("click", async (e) => {
  const del = e.target.closest("[data-delete]");
  const edit = e.target.closest("[data-edit]");
  if (del) {
    const i = Number(del.dataset.delete);
    state.combatants.splice(i,1);
    if (i < state.current) state.current--;
    if (state.current >= state.combatants.length) state.current = 0;
    if (!state.combatants.length) { state.round = 1; state.active = false; }
    await save();
  }
  if (edit) {
    const i = Number(edit.dataset.edit);
    const value = prompt(`Nova iniciativa para ${state.combatants[i].name}:`, state.combatants[i].initiative);
    if (value !== null && value.trim() !== "" && Number.isFinite(Number(value))) {
      const currentId = state.combatants[state.current]?.id;
      state.combatants[i].initiative = Number(value);
      state.combatants.sort((a,b) => Number(b.initiative) - Number(a.initiative));
      state.current = Math.max(0, state.combatants.findIndex(c => c.id === currentId));
      await save();
    }
  }
});

$("reset").addEventListener("click", async () => {
  if (!confirm("Encerrar o combate e limpar todos os combatentes?")) return;
  state = { combatants: [], current: 0, round: 1, active: false };
  await save();
});

async function setupOwlbear() {
  if (!OBR.isAvailable) {
    $("status").textContent = "Prévia local — abra pelo Owlbear para sincronizar.";
    render();
    return;
  }
  OBR.onReady(async () => {
    ready = true;
    try {
      const metadata = await OBR.room.getMetadata();
      if (metadata[KEY]) state = metadata[KEY];
      OBR.room.onMetadataChange((next) => {
        if (next[KEY]) {
          state = next[KEY];
          render();
        }
      });
      // Adiciona a opção "Adicionar à iniciativa" ao menu de contexto dos tokens.
      OBR.contextMenu.create({
        id: `${EXT}/adicionar-token`,
        icons: [{
          icon: "/icon.svg",
          label: "Adicionar à iniciativa",
          filter: { every: [{ key: "layer", value: "CHARACTER" }] }
        }],
        async onClick(context) {
          for (const item of context.items) {
            if (state.combatants.some(c => c.id === item.id)) continue;
            state.combatants.push({
              id: item.id,
              name: item.name || "Combatente",
              initiative: 0,
              portrait: item.image?.url || item.image?.address || ""
            });
          }
          sortState();
          if (!state.active) { state.current = 0; state.active = true; }
          await save();
          $("status").textContent = "Token adicionado. Edite a iniciativa na lista.";
        }
      });
      $("status").textContent = "Conectado à sala — alterações sincronizadas.";
      render();
    } catch (e) {
      console.error(e);
      $("status").textContent = "Erro ao conectar com a sala.";
    }
  });
}

setupOwlbear();
render();
