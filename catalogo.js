
"use strict";

(() => {

  const d = window.CARDAPIO;

  if (!d) return;

  const $ = (id) => document.getElementById(id);

  const dinheiro = (valor) => {
    return valor.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  };

  // CRIAR ELEMENTOS HTML

  const criar = (tag, texto, classe) => {
    const elemento = document.createElement(tag);

    if (texto !== undefined) {
      elemento.textContent = texto;
    }

    if (classe) {
      elemento.className = classe;
    }

    return elemento;
  };

  // PREENCHER SELECTS

  const preencherSelect = (
    id,
    valores,
    rotulo = (valor) => valor
  ) => {

    const select = $(id);

    select.replaceChildren(
      ...valores.map((valor, indice) => {

        const option = criar("option", rotulo(valor));

        option.value = String(indice);

        return option;
      })
    );
  };

  // PREENCHER CHECKBOXES

  const preencherChecks = (id, valores, prefixo) => {

    const area = $(id);

    valores.forEach((nome, indice) => {

      const label = criar("label");
      const input = document.createElement("input");

      input.type = "checkbox";
      input.value = nome;
      input.id = `${prefixo}-${indice}`;

      label.append(
        input,
        document.createTextNode(nome)
      );

      area.append(label);
    });
  };

  // RETORNAR CHECKBOXES MARCADOS

  const marcados = (id) => {
    return Array.from(
      $(id).querySelectorAll("input:checked"),
      (input) => input.value
    );
  };

  // PREENCHER TABELAS

  const preencherTabela = (id, linhas, campos) => {

    const tbody = $(id).querySelector("tbody");

    tbody.replaceChildren(
      ...linhas.map((linha) => {

        const tr = document.createElement("tr");

        campos.forEach((campo) => {

          const valor = campo.preco
            ? dinheiro(linha[campo.nome])
            : linha[campo.nome];

          tr.append(criar("td", valor));
        });

        return tr;
      })
    );
  };

  preencherTabela(
    "tabela-redondos",
    d.doce.redondo,
    [
      { nome: "tamanho" },
      { nome: "fatias" },
      { nome: "branca", preco: true },
      { nome: "chocolate", preco: true }
    ]
  );

  preencherTabela(
    "tabela-retangulares",
    d.doce.retangular,
    [
      { nome: "tamanho" },
      { nome: "fatias" },
      { nome: "branca", preco: true },
      { nome: "chocolate", preco: true }
    ]
  );

  preencherTabela(
    "tabela-salgados",
    d.salgado,
    [
      { nome: "tamanho" },
      { nome: "fatias" },
      { nome: "preco", preco: true }
    ]
  );

  // CARTÕES DE RECHEIOS E COBERTURAS

  const grupos = [
    {
      titulo: "Recheios tradicionais",
      classe: "recheios",
      itens: d.recheios
    },
    {
      titulo: "Adicionais cobrados à parte",
      classe: "acrescimos",
      itens: d.adicionaisCobrados
    },
    {
      titulo: "Coberturas cobradas à parte",
      classe: "coberturas",
      itens: d.coberturasCobradas
    },
    {
      titulo: "Adicionais inclusos",
      classe: "adicionais-inclusos",
      itens: d.adicionaisInclusos
    },
    {
      titulo: "Coberturas inclusas",
      classe: "coberturas-inclusas",
      itens: d.coberturasInclusas
    }
  ];

  for (const grupo of grupos) {

    const card = criar(
      "article",
      undefined,
      `card-opcao ${grupo.classe}`
    );

    card.append(criar("h3", grupo.titulo));

    const lista = document.createElement("ul");

    grupo.itens.forEach((texto) => {
      lista.append(criar("li", texto));
    });

    card.append(lista);

    $("grade-opcoes").append(card);
  }

  // PREENCHER FORMULÁRIO

  preencherChecks(
    "selecionar-recheios",
    d.recheios,
    "recheio"
  );

  preencherChecks(
    "selecionar-adicionais",
    [
      ...d.adicionaisInclusos,
      ...d.adicionaisCobrados
    ],
    "adicional"
  );

  preencherChecks(
    "selecionar-opcionais",
    d.salgadoOpcionais,
    "opcional"
  );

  preencherSelect(
    "cobertura-doce",
    [
      ...d.coberturasInclusas,
      ...d.coberturasCobradas
    ]
  );

  preencherSelect(
    "cobertura-salgado",
    d.salgadoCoberturas
  );

  preencherSelect(
    "tamanho-salgado",
    d.salgado,
    (bolo) => `${bolo.tamanho} — ${bolo.fatias} fatias`
  );

  // ALTERAR TAMANHOS CONFORME O FORMATO

  const atualizarTamanhos = () => {

    const formato = $("formato").value;

    preencherSelect(
      "tamanho-doce",
      d.doce[formato],
      (bolo) => `${bolo.tamanho} — ${bolo.fatias} fatias`
    );
  };

  // ALTERNAR BOLO DOCE E SALGADO

  const atualizarTipo = () => {

    const doce = $("tipo").value === "doce";

    $("campos-doce").hidden = !doce;
    $("campos-salgado").hidden = doce;

    atualizarResumo();
  };

  // MONTAR ITEM

  const montar = () => {

    const tipo = $("tipo").value;
    const quantidade = Number($("quantidade").value);

    if (
      !Number.isInteger(quantidade) ||
      quantidade < 1 ||
      quantidade > 99
    ) {
      return null;
    }

    const observacoes = $("observacoes").value.trim();

    // BOLO SALGADO

    if (tipo === "salgado") {

      const base = d.salgado[
        Number($("tamanho-salgado").value)
      ];

      const cobertura = d.salgadoCoberturas[
        Number($("cobertura-salgado").value)
      ];

      const opcionais = marcados("selecionar-opcionais");

      return {
        descricao:
          `Bolo salgado de frango • ${base.tamanho} • ${base.fatias} fatias`,

        detalhes: [
          `Cobertura: ${cobertura}`,

          ...(opcionais.length
            ? [`Opcionais: ${opcionais.join(", ")}`]
            : []),

          ...(observacoes
            ? [`Obs.: ${observacoes}`]
            : [])
        ],

        quantidade,
        unitario: base.preco,
        consulta: false
      };
    }

    // BOLO DOCE

    const formato = $("formato").value;
    const massa = $("massa").value;

    const base = d.doce[formato][
      Number($("tamanho-doce").value)
    ];

    const recheios = marcados("selecionar-recheios");
    const adicionais = marcados("selecionar-adicionais");

    const cobertura = [
      ...d.coberturasInclusas,
      ...d.coberturasCobradas
    ][Number($("cobertura-doce").value)];

    const comTopper = $("topper").checked;
    const semLactose = $("sem-lactose").checked;

    // ADICIONAIS SEM PREÇO INFORMADO

    const adicionaisCobrados = adicionais.filter((valor) => {

      const chocolateIncluso =
        valor.startsWith("Pedaços de chocolate") &&
        base.fatias <= 20;

      return (
        d.adicionaisCobrados.includes(valor) &&
        !chocolateIncluso
      );
    });

    const coberturaCobrada =
      d.coberturasCobradas.includes(cobertura);

    const consulta =
      coberturaCobrada ||
      adicionaisCobrados.length > 0;

    // CÁLCULO

    const precoBase = base[massa] * (
      semLactose
        ? 1 + d.adicionalSemLactose
        : 1
    );

    const precoUnitario =
      precoBase +
      (comTopper ? d.topper : 0);

    return {

      descricao:
        `Bolo doce ${formato} • ${base.tamanho} • ${base.fatias} fatias • massa ${massa}`,

      detalhes: [
        `Recheios: ${recheios.length
          ? recheios.join(", ")
          : "a combinar"}`,

        `Cobertura: ${cobertura}${coberturaCobrada
          ? " (sob consulta)"
          : ""}`,

        ...(adicionais.length
          ? [
              `Adicionais: ${adicionais.join(", ")}${
                adicionaisCobrados.length
                  ? " (há valores sob consulta)"
                  : ""
              }`
            ]
          : []),

        ...(semLactose
          ? ["Sem lactose (+35%)"]
          : []),

        ...(comTopper
          ? ["Topper / papel de arroz (+ R$ 10,00)"]
          : []),

        ...(observacoes
          ? [`Obs.: ${observacoes}`]
          : [])
      ],

      quantidade,
      unitario: precoUnitario,
      consulta
    };
  };

  // ATUALIZAR PRÉVIA DE PREÇO

  const atualizarResumo = () => {

    const item = montar();

    if (!item) {
      $("resumo-descricao").textContent =
        "Informe uma quantidade de 1 a 99.";

      $("resumo-valor").textContent = "—";
      $("resumo-consulta").hidden = true;

      return;
    }

    $("resumo-descricao").textContent =
      `${item.descricao} • ${item.quantidade} unidade(s)`;

    $("resumo-valor").textContent = dinheiro(
      item.unitario * item.quantidade
    );

    $("resumo-consulta").hidden = !item.consulta;
  };

  // CARRINHO

  const carrinho = [];

  const renderizarCarrinho = () => {

    const area = $("itens-carrinho");

    area.replaceChildren();

    if (!carrinho.length) {
      area.append(
        criar(
          "p",
          "Nenhum bolo adicionado ainda.",
          "carrinho-vazio"
        )
      );
    }

    carrinho.forEach((item, indice) => {

      const artigo = criar(
        "article",
        undefined,
        "item-carrinho"
      );

      artigo.append(
        criar(
          "h4",
          `${item.quantidade}× ${item.descricao}`
        )
      );

      item.detalhes.forEach((detalhe) => {
        artigo.append(criar("p", detalhe));
      });

      if (item.consulta) {
        artigo.append(
          criar("p", "Há opções com valores sob consulta.")
        );
      }

      const rodape = criar(
        "div",
        undefined,
        "rodape-item"
      );

      rodape.append(
        criar(
          "strong",
          dinheiro(item.unitario * item.quantidade)
        )
      );

      const botao = criar(
        "button",
        "Remover",
        "botao-texto"
      );

      botao.type = "button";

      botao.addEventListener("click", () => {
        carrinho.splice(indice, 1);
        renderizarCarrinho();
      });

      rodape.append(botao);
      artigo.append(rodape);

      area.append(artigo);
    });

    // TOTAL DO CARRINHO

    const total = carrinho.reduce((acumulador, item) => {
      return acumulador +
        item.unitario * item.quantidade;
    }, 0);

    $("total-carrinho").textContent = dinheiro(total);

    $("carrinho-consulta").hidden =
      !carrinho.some((item) => item.consulta);
  };

  // EVENTOS

  $("formato").addEventListener("change", () => {
    atualizarTamanhos();
    atualizarResumo();
  });

  $("tipo").addEventListener(
    "change",
    atualizarTipo
  );

  $("form-pedido").addEventListener(
    "input",
    atualizarResumo
  );

  $("form-pedido").addEventListener(
    "change",
    atualizarResumo
  );

  // ADICIONAR AO CARRINHO

  $("form-pedido").addEventListener("submit", (event) => {

    event.preventDefault();

    const item = montar();

    if (!item) {
      $("erro-pedido").textContent =
        "Informe uma quantidade válida de 1 a 99.";

      return;
    }

    carrinho.push(item);

    renderizarCarrinho();

    $("erro-pedido").textContent =
      "Bolo adicionado ao carrinho!";
  });

  // LIMPAR CARRINHO

  $("limpar-carrinho").addEventListener("click", () => {

    carrinho.length = 0;

    renderizarCarrinho();
  });

  // INICIALIZAÇÃO

  atualizarTamanhos();
  atualizarTipo();
  renderizarCarrinho();

})();
