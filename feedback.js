// Coluna de feedback: mostra os textos aprovados, recebe votos e textos novos.
// O endereço do servidor fica em data-endereco, no elemento #feedback do index.html.
(() => {
  const painel = document.getElementById('feedback');
  if (!painel || location.pathname === '/editar') return; // no editor, a coluna é de aprovação
  const endereco = painel.dataset.endereco;
  const form = painel.querySelector('form');
  const aviso = painel.querySelector('.fb-aviso');
  const lista = painel.querySelector('.fb-lista');
  const MOSTRAR = 5;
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
      throw new Error('Não consegui falar com o servidor. Tente de novo.');
    }
    const resposta = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(resposta.erro ?? 'Não deu certo. Tente mais tarde.');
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
        Object.assign(item, await pedir('voto', { id: item.id, valor: item.meu === valor ? 0 : valor }));
        aviso.textContent = '';
      } catch (e) {
        aviso.textContent = e.message;
      }
      const nova = votos(item);
      linha.replaceWith(nova);
      nova.children[valor === 1 ? 0 : 1].focus();
    };
    return b;
  }

  function votos(item) {
    const linha = criar('div', 'fb-votos');
    linha.append(botaoVoto(item, 1, '▲', 'Gostei'), botaoVoto(item, -1, '▼', 'Não gostei'));
    return linha;
  }

  function desenhar() {
    lista.replaceChildren(...itens.slice(0, quantos).map((item) => {
      const caixa = criar('div', 'fb-item');
      caixa.append(criar('p', 'fb-texto', item.texto), criar('p', 'fb-nome', `por ${item.nome}`), votos(item));
      return caixa;
    }));
    if (!itens.length) lista.append(criar('p', 'fb-vazio', 'Nenhum feedback ainda. Mande o primeiro!'));
    if (itens.length > quantos) {
      const mais = criar('button', 'fb-mais', 'Mostrar mais');
      mais.type = 'button';
      mais.onclick = () => { quantos += 10; desenhar(); };
      lista.append(mais);
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const enviar = form.querySelector('button');
    enviar.disabled = true;
    aviso.textContent = 'Enviando...';
    try {
      await pedir('', { nome: form.nome.value, texto: form.texto.value });
      form.texto.value = '';
      aviso.textContent = 'Recebido! Ele aparece aqui depois de aprovado.';
    } catch (erro) {
      aviso.textContent = erro.message;
    }
    enviar.disabled = false;
  });

  pedir('').then((r) => { itens = r.lista; desenhar(); }, () => {
    lista.replaceChildren(criar('p', 'fb-vazio', 'Não foi possível carregar os feedbacks agora.'));
  });
})();
