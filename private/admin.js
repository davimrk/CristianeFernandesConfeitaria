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
    const resposta = await fetch("/api/produtos");

    if (!resposta.ok) {
      throw new Error("Não foi possível carregar o catálogo.");
    }

    const produtos = await resposta.json();
    total.textContent = produtos.length;

    if (!produtos.length) {
      inicio.innerHTML =
        '<tr><td colspan="2" class="table-loading">Nenhum produto encontrado.</td></tr>';
      tabela.innerHTML =
        '<tr><td colspan="4" class="table-loading">Nenhum produto cadastrado.</td></tr>';
      return;
    }

    inicio.innerHTML = produtos
      .map(
        (produto) => `
      <tr><td><strong>${produto.nome}</strong></td><td>${produto.categoria}</td></tr>
    `,
      )
      .join("");

    tabela.innerHTML = produtos
      .map(
        (produto) => `
      <tr><td><strong>${produto.nome}</strong></td><td>${produto.categoria}</td><td>R$ ${Number(produto.preco).toFixed(2).replace(".", ",")}</td><td><span class="status confirmado">Disponível</span></td></tr>
    `,
      )
      .join("");
  } catch (erro) {
    total.textContent = "—";
    inicio.innerHTML =
      '<tr><td colspan="2" class="table-loading">Não foi possível carregar o catálogo.</td></tr>';
    tabela.innerHTML =
      '<tr><td colspan="4" class="table-loading">Verifique se o servidor está funcionando.</td></tr>';
  }
}

document
  .getElementById("sair-admin")
  .addEventListener("click", async (evento) => {
    evento.preventDefault();
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/admin-login.html";
  });

fetch("/api/admin/me")
  .then((resposta) => {
    if (!resposta.ok) window.location.href = "/admin-login.html";
    return resposta.json();
  })
  .then((d) => {
    const nome = document.querySelector(".admin-profile strong");
    if (nome && d.admin) nome.textContent = d.admin.nome;
  });

document.getElementById("form-produto").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const mensagem = document.getElementById("mensagem");
    const botao = evento.currentTarget.querySelector("button[type=submit]");
    botao.disabled = true;
    try {
      const resposta = await fetch("/api/produtos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: document.getElementById("nome").value,
          categoria: document.getElementById("categoria").value,
          preco: document.getElementById("preco").value,
        }),
      });
      const dados = await resposta.json();
      if (!resposta.ok)
        throw new Error(dados.mensagem || "Não foi possível cadastrar.");
      mensagem.textContent = "Produto cadastrado com sucesso.";
      mensagem.style.color = "#64804e";
      evento.currentTarget.reset();
      carregarProdutos();
    } catch (erro) {
      mensagem.textContent = erro.message;
      mensagem.style.color = "#a34f3f";
    } finally {
      botao.disabled = false;
    }
  });

carregarProdutos();
