// Coluna de feedback: mostra os textos, recebe votos e textos novos.
// O endereço do servidor fica em data-endereco, no elemento #feedback do index.html.
(() => {
  const painel = document.getElementById('feedback');
  if (!painel || location.pathname === '/editar') return; // no editor, a coluna serve para remover
  const endereco = painel.dataset.endereco;
  const form = painel.querySelector('form');
  const aviso = painel.querySelector('.fb-aviso');
  const lista = painel.querySelector('.fb-lista');
  const MOSTRAR = 5;
  // O servidor responde em português; aqui estão os mesmos recados em inglês.
  const ERROS_EM_INGLES = {
    'Calma! Espere um minuto e tente de novo.': 'Slow down! Wait a minute and try again.',
    'Escreva um pouco mais.': 'Please write a little more.',
    'Você já enviou 3 hoje. Volte amanhã!': 'You already sent 3 today. Come back tomorrow!',
    'O mural está cheio. Tente outro dia.': 'The board is full. Try another day.',
    'Esse feedback não existe mais.': 'This feedback no longer exists.',
  };
  let quantos = MOSTRAR;
  let itens = [];

  function criar(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto !== undefined) el.textContent = texto; // nunca como HTML: o texto vem de qualquer pessoa
    return el;
  }

  async function pedir(caminho, dados) {
    let r;
    try {
      // Enviado como texto simples para o navegador não precisar perguntar antes a cada voto.
      r = await fetch(new URL(caminho, endereco), {
        signal: AbortSignal.timeout(8000),
        ...(dados && { method: 'POST', body: JSON.stringify(dados) }),
      });
    } catch {
      throw new Error(T('Não consegui falar com o servidor. Tente de novo.', 'Could not reach the server. Please try again.'));
    }
    const resposta = await r.json().catch(() => ({}));
    if (!r.ok) {
      const semResposta = 'It did not work. Please try again later.';
      throw new Error(T(resposta.erro ?? 'Não deu certo. Tente mais tarde.', ERROS_EM_INGLES[resposta.erro] ?? semResposta));
    }
    return resposta;
  }

  function botaoVoto(item, valor, simbolo, nome) {
    const total = valor === 1 ? item.mais : item.menos;
    const b = criar('button', 'fb-voto', `${simbolo} ${total}`);
    b.type = 'button';
    b.setAttribute('aria-pressed', item.meu === valor);
    b.setAttribute('aria-label', `${nome}: ${total}`);
    b.title = nome;
    b.onclick = async () => {
      const linha = b.parentElement;
      linha.querySelectorAll('button').forEach((x) => { x.disabled = true; });
      try {
        // Clicar de novo no mesmo voto tira o voto.
        const novo = await pedir('voto', { id: item.id, valor: item.meu === valor ? 0 : valor });
        // Um aviso ao vivo pode ter trocado a lista enquanto isso: procura o feedback de novo.
        const atual = itens.find((x) => x.id === item.id);
        if (atual) Object.assign(atual, novo);
        aviso.textContent = '';
      } catch (e) {
        aviso.textContent = e.message;
      }
      const livre = document.activeElement === document.body || lista.contains(document.activeElement);
      desenhar();
      if (livre) lista.querySelector(`[data-id="${item.id}"]`)?.querySelectorAll('.fb-voto')[valor === 1 ? 0 : 1].focus({ preventScroll: true });
    };
    return b;
  }

  function votos(item) {
    const linha = criar('div', 'fb-votos');
    linha.append(botaoVoto(item, 1, '▲', T('Gostei', 'Like')), botaoVoto(item, -1, '▼', T('Não gostei', 'Dislike')));
    return linha;
  }

  function desenhar() {
    lista.replaceChildren(...itens.slice(0, quantos).map((item) => {
      const caixa = criar('div', 'fb-item');
      caixa.dataset.id = item.id;
      caixa.append(criar('p', 'fb-texto', item.texto), criar('p', 'fb-nome', `${T('por', 'by')} ${item.nome === 'Anônimo' ? T('Anônimo', 'Anonymous') : item.nome}`), votos(item));
      if (item.resposta) {
        const resposta = criar('div', 'fb-resposta');
        resposta.append(criar('b', '', T('Resposta do MegaRift', 'Reply from MegaRift')), criar('p', 'fb-texto', item.resposta));
        caixa.append(resposta);
      }
      return caixa;
    }));
    if (!itens.length) lista.append(criar('p', 'fb-vazio', T('Nenhum feedback ainda. Mande o primeiro!', 'No feedback yet. Send the first one!')));
    if (itens.length > quantos) {
      const mais = criar('button', 'fb-mais', T('Mostrar mais', 'Show more'));
      mais.type = 'button';
      mais.onclick = () => { quantos += 10; desenhar(); };
      lista.append(mais);
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const enviar = form.querySelector('button');
    enviar.disabled = true;
    aviso.textContent = T('Enviando...', 'Sending...');
    try {
      await pedir('', { nome: form.nome.value, texto: form.texto.value });
      form.texto.value = '';
      aviso.textContent = T('Enviado! Obrigado pela sugestão.', 'Sent! Thanks for your suggestion.');
    } catch (erro) {
      aviso.textContent = erro.message;
    }
    enviar.disabled = false;
  });

  // Redesenhar tira o foco do botão em que a pessoa estava: devolve.
  function redesenhar() {
    const foco = lista.contains(document.activeElement) && document.activeElement.closest('.fb-voto');
    const id = foco && foco.closest('.fb-item').dataset.id;
    const qual = foco && [...foco.parentElement.children].indexOf(foco);
    desenhar();
    if (foco) lista.querySelector(`[data-id="${id}"]`)?.querySelectorAll('.fb-voto')[qual].focus({ preventScroll: true });
  }

  // ---------- Tempo real: o servidor avisa quando algo muda ----------
  let espera = 3000;
  function conectar() {
    const ws = new WebSocket(endereco.replace(/^http/, 'ws'));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'lista') {
        espera = 3000;
        // Só a primeira lista traz os meus votos; nas outras, uso os que já conheço.
        const meus = new Map(itens.map((item) => [item.id, item.meu]));
        itens = m.completa ? m.lista : m.lista.map((item) => ({ ...item, meu: meus.get(item.id) ?? 0 }));
        redesenhar();
      } else if (m.t === 'voto') {
        const item = itens.find((x) => x.id === m.id);
        if (!item || (item.mais === m.mais && item.menos === m.menos)) return;
        // Só troca os números: mudar a ordem agora faria alguém clicar no feedback errado.
        item.mais = m.mais;
        item.menos = m.menos;
        redesenhar();
      }
    };
    ws.onclose = () => {
      if (!itens.length) lista.replaceChildren(criar('p', 'fb-vazio', T('Não foi possível carregar os feedbacks agora.', 'Could not load the feedback right now.')));
      // Tenta de novo cada vez mais devagar, e não todo mundo ao mesmo tempo.
      setTimeout(conectar, espera * (1 + Math.random()));
      espera = Math.min(espera * 2, 120000);
    };
  }
  conectar();
})();
