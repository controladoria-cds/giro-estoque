// Telas do painel: Visão geral e Itens (abas da barra superior). Só alterna a visibilidade
// por CSS (.shell[data-view]); os dados e filtros são os mesmos nas duas.
export function createViews(ui) {
  const { el } = ui;
  const tabs = el('#view-tabs');
  function setView(view) {
    el('.shell').dataset.view = view;
    for (const tab of tabs.querySelectorAll('[data-view]')) {
      if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    // A cena 3D só existe com a aba aberta (libera a placa de vídeo nas outras).
    if (view === '3d') ui.render3d();
    else ui.release3d();
  }
  tabs.addEventListener('click', event => {
    const tab = event.target.closest('[data-view]');
    if (tab) setView(tab.dataset.view);
  });
  setView('overview');
  return { setView };
}
