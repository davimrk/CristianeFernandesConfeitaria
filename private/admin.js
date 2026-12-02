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
      <tr><td><strong>${produto.nome}</strong></td><td>${produto.categoria}</td><td>R$ ${Number(produto.preco).toFixed(2).replace(".", ",")}</td><td><span class="status confirmado">Disponível</span></td></tr>
    `).join("");
  } catch (erro) {
    total.textContent = "—";
    inicio.innerHTML = '<tr><td colspan="2" class="table-loading">Não foi possível carregar o catálogo.</td></tr>';
    tabela.innerHTML = '<tr><td colspan="4" class="table-loading">Verifique se o servidor está funcionando.</td></tr>';
  }
}

document.getElementById("sair-admin").addEventListener("click", async (evento) => { evento.preventDefault(); await fetch("/api/admin/logout", { method: "POST" }); window.location.href = "/admin-login.html"; });

fetch("/api/admin/me").then(r => { if (!r.ok) window.location.href = "/admin-login.html"; return r.json(); }).then(d => { const nome = document.querySelector(".admin-profile strong"); if (nome && d.admin) nome.textContent = d.admin.nome; });

document.getElementById("form-produto").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const mensagem = document.getElementById("mensagem");
  const botao = evento.currentTarget.querySelector("button[type=submit]");
  botao.disabled = true;
  try {
    const resposta = await fetch("/api/produtos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome: document.getElementById("nome").value, categoria: document.getElementById("categoria").value, preco: document.getElementById("preco").value }) });
    const dados = await resposta.json();
    if (!resposta.ok) throw new Error(dados.mensagem || "Não foi possível cadastrar.");
    mensagem.textContent = "Produto cadastrado com sucesso.";
    mensagem.style.color = "#64804e";
    evento.currentTarget.reset();
    carregarProdutos();
  } catch (erro) { mensagem.textContent = erro.message; mensagem.style.color = "#a34f3f"; }
  finally { botao.disabled = false; }
});

carregarProdutos();