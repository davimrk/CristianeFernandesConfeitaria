"use strict";

const dados = window.CARDAPIO;
const moeda = (valor) => Number(valor).toLocaleString("pt-BR", {
  style: "currency",
  currency: "BRL"
});

function preencherTabela(id, itens, campos) {
  const corpo = document.querySelector(`#${id} tbody`);
  corpo.replaceChildren();

  itens.forEach((item) => {
    const linha = document.createElement("tr");

    campos.forEach(([campo, preco]) => {
      const celula = document.createElement("td");
      celula.textContent = preco ? moeda(item[campo]) : item[campo];
      linha.append(celula);
    });

    corpo.append(linha);
  });
}

function mostrarOpcoes(titulo, classe, itens) {
  const card = document.createElement("article");
  card.className = `card-opcao ${classe}`;

  const nome = document.createElement("h3");
  nome.textContent = titulo;

  const lista = document.createElement("ul");
  itens.forEach((item) => {
    const linha = document.createElement("li");
    linha.textContent = item;
    lista.append(linha);
  });

  card.append(nome, lista);
  document.getElementById("grade-opcoes").append(card);
}

if (dados) {
  preencherTabela("tabela-redondos", dados.doce.redondo, [
    ["tamanho"], ["fatias"], ["branca", true], ["chocolate", true]
  ]);

  preencherTabela("tabela-retangulares", dados.doce.retangular, [
    ["tamanho"], ["fatias"], ["branca", true], ["chocolate", true]
  ]);

  preencherTabela("tabela-salgados", dados.salgado, [
    ["tamanho"], ["fatias"], ["preco", true]
  ]);

  [
    ["Recheios tradicionais", "recheios", dados.recheios],
    ["Adicionais cobrados à parte", "acrescimos", dados.adicionaisCobrados],
    ["Coberturas cobradas à parte", "coberturas", dados.coberturasCobradas],
    ["Adicionais inclusos", "adicionais-inclusos", dados.adicionaisInclusos],
    ["Coberturas inclusas", "coberturas-inclusas", dados.coberturasInclusas]
  ].forEach(([titulo, classe, itens]) => mostrarOpcoes(titulo, classe, itens));
}
