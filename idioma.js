// Português e inglês. O texto em inglês de cada parte fica em data-en, no index.html.
// Quem nunca escolheu vê o idioma do navegador. O jogo (em jogar/) usa a mesma escolha.
(() => {
  const pedido = new URLSearchParams(location.search).get('lang'); // link direto: ?lang=en
  if (pedido === 'pt' || pedido === 'en') localStorage.setItem('idioma', pedido);
  const editor = location.pathname === '/editar'; // o editor cuida dos dois idiomas
  const atual = (localStorage.getItem('idioma') || navigator.language).slice(0, 2);
  const ingles = !editor && atual !== 'pt';

  // Usado pelos outros arquivos: T('texto em português', 'text in English')
  window.T = (portugues, emIngles) => (ingles ? emIngles : portugues);
  document.documentElement.lang = T('pt-BR', 'en');

  for (const botao of document.querySelectorAll('.idiomas button')) {
    botao.setAttribute('aria-pressed', botao.value === T('pt', 'en'));
    botao.onclick = () => {
      if (botao.value === T('pt', 'en')) return;
      localStorage.setItem('idioma', botao.value);
      location.replace(location.pathname); // sem ?lang=, que mandaria mais que o botão
    };
  }
  if (!ingles) return;

  // Sem tradução, o texto continua em português.
  for (const el of document.querySelectorAll('[data-en]')) if (el.dataset.en) el.textContent = el.dataset.en;
  for (const el of document.querySelectorAll('[data-en-rotulo]')) {
    el.setAttribute('aria-label', el.dataset.enRotulo);
    if (el.placeholder) el.placeholder = el.dataset.enPlaceholder ?? el.dataset.enRotulo;
  }
  for (const data of document.querySelectorAll('#diario time')) {
    const dia = new Date(`${data.getAttribute('datetime')}T12:00`);
    data.firstChild.textContent = `${dia.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })} `;
    const autor = data.querySelector('.autor');
    if (autor) autor.firstChild.textContent = 'by ';
  }
})();
