"use strict";

const areaProdutos = document.getElementById("produtos-cadastrados");

async function mostrarProdutos() {
  try {
    const resposta = await fetch("/api/produtos");
    if (!resposta.ok) throw new Error();
    const produtos = await resposta.json();

    if (!produtos.length) {
      areaProdutos.textContent = "Nenhum produto disponível no momento.";
      return;
    }

    areaProdutos.replaceChildren(...produtos.map((produto) => {
      const card = document.createElement("article");
      card.className = "produto-catalogo";

      if (produto.imagem) {
        const imagem = document.createElement("img");
        imagem.src = produto.imagem;
        imagem.alt = produto.nome;
        imagem.loading = "lazy";
        card.append(imagem);
      }

      const nome = document.createElement("h3");
      nome.textContent = produto.nome;
      const descricao = document.createElement("p");
      descricao.textContent = produto.descricao || produto.categoria;
      const preco = document.createElement("strong");
      preco.textContent = Number(produto.preco).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
      });

      card.append(nome, descricao, preco);
      return card;
    }));
  } catch {
    areaProdutos.textContent = "Não foi possível carregar os produtos.";
  }
}

if (areaProdutos) mostrarProdutos();
