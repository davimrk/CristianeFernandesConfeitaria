"use strict";

const $ = (id) => document.getElementById(id);
const form = $("form-produto");
let produtos = [];

async function requisicao(url, opcoes = {}) {
  const resposta = await fetch(url, opcoes);
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.mensagem || "Ocorreu um erro.");
  return dados;
}

function dinheiro(valor) {
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function celula(linha, texto) {
  const td = document.createElement("td");
  td.textContent = texto;
  linha.append(td);
  return td;
}

function criarBotao(texto, acao) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "acao-tabela";
  botao.textContent = texto;
  botao.addEventListener("click", acao);
  return botao;
}

function criarLinha(produto, resumo = false) {
  const linha = document.createElement("tr");
  const nome = document.createElement("strong");
  nome.textContent = produto.nome;
  const colunaNome = document.createElement("td");
  colunaNome.append(nome);
  linha.append(colunaNome);
  celula(linha, produto.categoria);
  celula(linha, dinheiro(produto.preco));

  const situacao = celula(linha, produto.ativo ? "Ativo" : "Inativo");
  situacao.className = produto.ativo ? "status-cell ativo" : "status-cell inativo";

  if (!resumo) {
    const acoes = document.createElement("td");
    acoes.append(
      criarBotao("Editar", () => editarProduto(produto)),
      criarBotao(produto.ativo ? "Ocultar" : "Ativar", () => alterarStatus(produto))
    );
    acoes.append(criarBotao("Excluir", () => excluirProduto(produto)));
    linha.append(acoes);
  }
  return linha;
}

function atualizarResumo() {
  $("total-produtos").textContent = produtos.length;
  $("total-ativos").textContent = produtos.filter((p) => p.ativo).length;
  $("total-inativos").textContent = produtos.filter((p) => !p.ativo).length;
}

function mostrarTabela(id, lista, resumo = false) {
  const corpo = $(id);
  corpo.replaceChildren();

  if (!lista.length) {
    const linha = document.createElement("tr");
    const coluna = document.createElement("td");
    coluna.colSpan = resumo ? 4 : 5;
    coluna.className = "table-loading";
    coluna.textContent = "Nenhum produto cadastrado.";
    linha.append(coluna);
    corpo.append(linha);
    return;
  }

  lista.forEach((produto) => corpo.append(criarLinha(produto, resumo)));
}

async function carregarProdutos() {
  try {
    produtos = await requisicao("/api/admin/produtos");
    atualizarResumo();
    mostrarTabela("tabela-inicio", produtos.filter((p) => p.ativo), true);
    mostrarTabela("tabela-produtos", produtos);
  } catch (erro) {
    $("mensagem").textContent = erro.message;
  }
}

function limparFormulario() {
  form.reset();
  $("produto-id").value = "";
  $("titulo-formulario").textContent = "Adicionar produto";
  $("salvar-produto").textContent = "Cadastrar produto";
  $("cancelar-edicao").hidden = true;
  $("ativo").checked = true;
}

function editarProduto(produto) {
  $("produto-id").value = produto.id;
  $("nome").value = produto.nome;
  $("categoria").value = produto.categoria;
  $("preco").value = produto.preco;
  $("imagem").value = produto.imagem || "";
  $("descricao").value = produto.descricao || "";
  $("ativo").checked = produto.ativo;
  $("titulo-formulario").textContent = "Editar produto";
  $("salvar-produto").textContent = "Salvar alterações";
  $("cancelar-edicao").hidden = false;
  document.querySelector('[data-pagina="produtos"]').click();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function alterarStatus(produto) {
  try {
    await requisicao(`/api/produtos/${produto.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...produto, ativo: !produto.ativo })
    });
    await carregarProdutos();
  } catch (erro) {
    $("mensagem").textContent = erro.message;
  }
}

async function excluirProduto(produto) {
  if (!confirm(`Excluir "${produto.nome}" permanentemente?`)) return;
  try {
    await requisicao(`/api/produtos/${produto.id}`, { method: "DELETE" });
    await carregarProdutos();
  } catch (erro) {
    $("mensagem").textContent = erro.message;
  }
}

document.querySelectorAll("[data-pagina]").forEach((botao) => {
  botao.addEventListener("click", () => {
    document.querySelectorAll(".pagina").forEach((pagina) => {
      pagina.classList.toggle("active", pagina.id === botao.dataset.pagina);
    });
    document.querySelectorAll(".menu-link").forEach((link) => {
      link.classList.toggle("active", link === botao);
    });
  });
});

form.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const id = $("produto-id").value;
  const produto = {
    nome: $("nome").value,
    categoria: $("categoria").value,
    preco: $("preco").value,
    imagem: $("imagem").value,
    descricao: $("descricao").value,
    ativo: $("ativo").checked
  };

  try {
    await requisicao(id ? `/api/produtos/${id}` : "/api/produtos", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(produto)
    });
    $("mensagem").textContent = id ? "Produto atualizado." : "Produto cadastrado.";
    limparFormulario();
    await carregarProdutos();
  } catch (erro) {
    $("mensagem").textContent = erro.message;
  }
});

$("cancelar-edicao").addEventListener("click", limparFormulario);
$("sair-admin").addEventListener("click", async (evento) => {
  evento.preventDefault();
  await fetch("/api/admin/logout", { method: "POST" });
  location.href = "/admin-login.html";
});

requisicao("/api/admin/me")
  .then(({ admin }) => { $("nome-admin").textContent = admin.nome; })
  .catch(() => { location.href = "/admin-login.html"; });

carregarProdutos();
