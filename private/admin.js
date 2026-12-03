"use strict";

const $ = (id) => document.getElementById(id);
const form = $("form-produto");
let produtos = [];

async function requisicao(url, opcoes = {}) {
  const resposta = await fetch(url, { credentials: "same-origin", ...opcoes });
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.mensagem || "Não foi possível concluir a operação.");
  return dados;
}

function mostrarPagina(id) {
  document.querySelectorAll(".pagina").forEach((pagina) => {
    pagina.classList.toggle("active", pagina.id === id);
  });
  document.querySelectorAll("[data-pagina]").forEach((botao) => {
    botao.classList.toggle("active", botao.dataset.pagina === id);
  });
}

document.querySelectorAll("[data-pagina]").forEach((botao) => {
  botao.addEventListener("click", () => mostrarPagina(botao.dataset.pagina));
});

function formatarPreco(valor) {
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function botao(texto, acao) {
  const elemento = document.createElement("button");
  elemento.type = "button";
  elemento.className = "acao-tabela";
  elemento.textContent = texto;
  elemento.addEventListener("click", acao);
  return elemento;
}

function criarLinha(produto, resumo = false) {
  const linha = document.createElement("tr");

  for (const texto of [produto.nome, produto.categoria, formatarPreco(produto.preco), produto.ativo ? "Ativo" : "Inativo"]) {
    const celula = document.createElement("td");
    celula.textContent = texto;
    linha.append(celula);
  }

  if (!resumo) {
    const acoes = document.createElement("td");
    acoes.append(
      botao("Editar", () => editarProduto(produto)),
      botao(produto.ativo ? "Ocultar" : "Ativar", () => salvarStatus(produto)),
      botao("Excluir", () => excluirProduto(produto))
    );
    linha.append(acoes);
  }

  return linha;
}

function preencherTabela(id, lista, resumo = false) {
  const corpo = $(id);
  corpo.replaceChildren();

  if (!lista.length) {
    const linha = document.createElement("tr");
    const celula = document.createElement("td");
    celula.colSpan = resumo ? 4 : 5;
    celula.className = "table-loading";
    celula.textContent = "Nenhum produto cadastrado.";
    linha.append(celula);
    corpo.append(linha);
    return;
  }

  lista.forEach((produto) => corpo.append(criarLinha(produto, resumo)));
}

function atualizarResumo() {
  $("total-produtos").textContent = produtos.length;
  $("total-ativos").textContent = produtos.filter((p) => p.ativo).length;
  $("total-inativos").textContent = produtos.filter((p) => !p.ativo).length;
  preencherTabela("tabela-inicio", produtos.filter((p) => p.ativo).slice(0, 5), true);
  preencherTabela("tabela-produtos", produtos);
}

async function carregarProdutos() {
  produtos = await requisicao("/api/admin/produtos");
  atualizarResumo();
}

function limparFormulario() {
  form.reset();
  $("produto-id").value = "";
  $("ativo").checked = true;
  $("titulo-formulario").textContent = "Adicionar produto";
  $("salvar-produto").textContent = "Cadastrar produto";
  $("cancelar-edicao").hidden = true;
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
  $("mensagem").textContent = "";
  mostrarPagina("produtos");
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function salvarStatus(produto) {
  try {
    await requisicao(`/api/produtos/${produto.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...produto, ativo: !produto.ativo })
    });
    await carregarProdutos();
  } catch (erro) {
    alert(erro.message);
  }
}

async function excluirProduto(produto) {
  if (!confirm(`Excluir o produto "${produto.nome}"?`)) return;
  try {
    await requisicao(`/api/produtos/${produto.id}`, { method: "DELETE" });
    await carregarProdutos();
  } catch (erro) {
    alert(erro.message);
  }
}

form.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const id = $("produto-id").value;
  const botaoSalvar = $("salvar-produto");
  const mensagem = $("mensagem");
  botaoSalvar.disabled = true;
  mensagem.textContent = "Salvando...";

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
    limparFormulario();
    mensagem.textContent = "Produto salvo com sucesso.";
    await carregarProdutos();
  } catch (erro) {
    mensagem.textContent = erro.message;
  } finally {
    botaoSalvar.disabled = false;
  }
});

$("cancelar-edicao").addEventListener("click", limparFormulario);

$("sair-admin").addEventListener("click", async (evento) => {
  evento.preventDefault();
  try {
    await requisicao("/api/admin/logout", { method: "POST" });
  } finally {
    location.href = "/admin-login.html";
  }
});

async function iniciarPainel() {
  try {
    const dados = await requisicao("/api/admin/me");
    $("nome-admin").textContent = dados.admin.nome;
    await carregarProdutos();
  } catch {
    location.href = "/admin-login.html";
  }
}

iniciarPainel();
