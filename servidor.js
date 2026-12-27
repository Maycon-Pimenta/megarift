// Mostra se o servidor de salas está online e quantas pessoas estão jogando.
// O endereço fica em data-endereco, no elemento #servidor do index.html.
(() => {
  const aviso = document.getElementById('servidor');
  if (!aviso) return;
  const contador = document.getElementById('jogadores');
  const INTERVALO = 30000, LIMITE = 5000;
  const endereco = aviso.dataset.endereco;
  // O jogo (em jogar/) lê daqui o endereço do servidor de salas.
  localStorage.setItem('servidor', endereco);

  // Responde null se estiver offline, ou { jogadores } se estiver online.
  function verificar(url) {
    return new Promise((resolver) => {
      let ws;
      try {
        ws = new WebSocket(url);
      } catch {
        return resolver(null);
      }
      const fim = (resposta) => {
        clearTimeout(prazo);
        ws.onmessage = ws.onopen = ws.onerror = ws.onclose = null;
        ws.close();
        resolver(resposta);
      };
      let prazo = setTimeout(() => fim(null), LIMITE);
      ws.onopen = () => {
        // Conectou: está online. Espera só mais um pouco pelo número de jogadores.
        clearTimeout(prazo);
        prazo = setTimeout(() => fim({ jogadores: null }), 1500);
      };
      ws.onmessage = (e) => {
        try {
          const m = JSON.parse(e.data);
          if (m.t === 'salas') fim({ jogadores: Number(m.jogadores) });
        } catch { /* não é a lista de salas */ }
      };
      ws.onerror = ws.onclose = () => fim(null);
    });
  }

  async function conferir() {
    const resposta = await verificar(endereco);
    const online = resposta !== null;
    if (contador) contador.textContent = online ? resposta.jogadores ?? '?' : 0;
    const estado = online ? 'online' : 'offline';
    if (aviso.dataset.estado !== estado) {
      aviso.dataset.estado = estado;
      aviso.textContent = online ? 'Online' : 'Offline';
    }
    return online;
  }

  async function atualizar() {
    if (!document.hidden) await conferir();
    setTimeout(atualizar, INTERVALO);
  }
  atualizar();
  // Voltou para esta aba: confere na hora, sem esperar o próximo intervalo.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) conferir(); });

  // ---------- Botão Jogar: só entra se o servidor estiver online ----------
  const jogar = document.querySelector('.jogar');
  const janela = document.createElement('dialog');
  janela.className = 'janela';
  janela.setAttribute('aria-labelledby', 'janela-titulo');
  janela.innerHTML = `
    <h2 id="janela-titulo">${T('Servidor offline', 'Server offline')}</h2>
    <button type="button" class="fechar" aria-label="${T('Fechar', 'Close')}">&times;</button>
    <p role="status"></p>
    <button type="button" class="tentar" autofocus>${T('Tentar novamente', 'Try again')}</button>`;
  document.body.append(janela);
  const texto = janela.querySelector('p');
  const tentar = janela.querySelector('.tentar');
  janela.querySelector('.fechar').onclick = () => janela.close();

  function entrar() {
    sessionStorage.setItem('veio-do-site', '1');
    location.href = jogar.href;
  }

  function avisar() {
    texto.textContent = T('Atualmente o servidor não está online. Tente novamente mais tarde.', 'The server is not online right now. Please try again later.');
    if (!janela.open) janela.showModal();
  }

  jogar.addEventListener('click', async (e) => {
    if (jogar.isContentEditable) return; // modo de edição
    e.preventDefault();
    // Se já constava offline, avisa na hora, mas confere: ele pode ter acabado de ligar.
    const avisou = aviso.dataset.estado === 'offline';
    if (avisou) avisar();
    const online = await conferir();
    if (!online) { if (!avisou) avisar(); }
    else if (!avisou || janela.open) entrar();
  });

  tentar.onclick = async () => {
    tentar.disabled = true;
    texto.textContent = T('Verificando o servidor...', 'Checking the server...');
    const online = await conferir();
    tentar.disabled = false;
    if (!janela.open) return;
    if (online) entrar();
    else texto.textContent = T('O servidor continua offline. Tente novamente mais tarde.', 'The server is still offline. Please try again later.');
  };
})();
