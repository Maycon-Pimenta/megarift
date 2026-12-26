// Mostra se o servidor do jogo está online, tentando abrir uma conexão com ele.
// O endereço fica em data-endereco, no elemento #servidor do index.html.
(() => {
  const aviso = document.getElementById('servidor');
  if (!aviso) return;
  const contador = document.getElementById('jogadores');
  const INTERVALO = 10000, LIMITE = 5000;
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;

  // Neste PC usa o endereço do index.html. No link do túnel, /servidor no próprio link.
  // No link fixo, o servidor.json, que o "2 - Abrir para internet" mantém atualizado.
  async function endereco() {
    let e = aviso.dataset.endereco;
    if (!LOCAL.test(location.hostname) && LOCAL.test(URL.parse(e)?.hostname ?? '')) {
      if (/\.(trycloudflare\.com|localhost)$/.test(location.hostname)) {
        e = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/servidor`;
      } else {
        try {
          e = (await (await fetch(`servidor.json?t=${Date.now()}`)).json()).endereco ?? '';
        } catch {
          e = '';
        }
      }
    }
    // O jogo (em jogar/) lê daqui o endereço em que deve se conectar.
    localStorage.setItem('servidor', e);
    return e;
  }

  // Responde null se estiver offline, ou { jogadores } se estiver online.
  function verificar(url) {
    return new Promise((resolver) => {
      let ws;
      try {
        ws = new WebSocket(url);
        ws.binaryType = 'arraybuffer';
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
        const texto = typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data);
        const achou = texto.match(/MMO:(\d+)/);
        if (achou) fim({ jogadores: Number(achou[1]) });
      };
      ws.onerror = ws.onclose = () => fim(null);
    });
  }

  async function conferir() {
    const resposta = await verificar(await endereco());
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

  // ---------- Botão Jogar: só entra se o servidor estiver online ----------
  const jogar = document.querySelector('.jogar');
  const janela = document.createElement('dialog');
  janela.className = 'janela';
  janela.setAttribute('aria-labelledby', 'janela-titulo');
  janela.innerHTML = `
    <h2 id="janela-titulo">Servidor offline</h2>
    <button type="button" class="fechar" aria-label="Fechar">&times;</button>
    <p role="status"></p>
    <button type="button" class="tentar" autofocus>Tentar novamente</button>`;
  document.body.append(janela);
  const texto = janela.querySelector('p');
  const tentar = janela.querySelector('.tentar');
  janela.querySelector('.fechar').onclick = () => janela.close();

  function entrar() {
    sessionStorage.setItem('veio-do-site', '1');
    location.href = jogar.href;
  }

  function avisar() {
    texto.textContent = 'Atualmente o servidor não está online. Tente novamente mais tarde.';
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
    texto.textContent = 'Verificando o servidor...';
    const online = await conferir();
    tentar.disabled = false;
    if (!janela.open) return;
    if (online) entrar();
    else texto.textContent = 'O servidor continua offline. Tente novamente mais tarde.';
  };
})();
