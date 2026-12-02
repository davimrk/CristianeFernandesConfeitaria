const botoesPagina = document.querySelectorAll("[data-pagina]");
const paginas = document.querySelectorAll(".pagina");

botoesPagina.forEach((botao) => {
  botao.addEventListener("click", () => {
    const destino = botao.dataset.pagina;

    paginas.forEach((pagina) => {
      pagina.classList.toggle("active", pagina.id === destino);
    });

    document.querySelectorAll(".menu-link").forEach((link) => {
      link.classList.toggle("active", link.dataset.pagina === destino);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

async function carregarProdutos() {
  const inicio = document.getElementById("tabela-inicio");
  const tabela = document.getElementById("tabela-produtos");
  const total = document.getElementById("total-produtos");

  try {
    const resposta = await fetch("/api/produtos");

    if (!resposta.ok) {
      throw new Error("Não foi possível carregar o catálogo.");
    }

    const produtos = await resposta.json();
    total.textContent = produtos.length;

    if (!produtos.length) {
      inicio.innerHTML = '<tr><td colspan="2" class="table-loading">Nenhum produto encontrado.</td></tr>';
      tabela.innerHTML = '<tr><td colspan="4" class="table-loading">Nenhum produto cadastrado.</td></tr>';
      return;
    }

    inicio.innerHTML = produtos.map((produto) => `
      <tr><td><strong>${produto.nome}</strong></td><td>${produto.categoria}</td></tr>
    `).join("");

    tabela.innerHTML = produtos.map((produto) => `
      <tr><td><strong>${produto.nome}</strong></td><td>${produto.categoria}</td><td>—</td><td><span class="status confirmado">Disponível</span></td></tr>
    `).join("");
  } catch (erro) {
    total.textContent = "—";
    inicio.innerHTML = '<tr><td colspan="2" class="table-loading">Não foi possível carregar o catálogo.</td></tr>';
    tabela.innerHTML = '<tr><td colspan="4" class="table-loading">Verifique se o servidor está funcionando.</td></tr>';
  }
}

document.getElementById("form-produto").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const mensagem = document.getElementById("mensagem");
  mensagem.textContent = "O formulário está pronto visualmente, mas a API atual ainda não possui cadastro de produtos.";
  mensagem.style.color = "#a87530";
});

carregarProdutos();