"use strict";

(() => {
  const d = window.CARDAPIO;
  if (!d) return;

  const $ = (id) => document.getElementById(id);
  const dinheiro = (valor) => valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  const criar = (tag, texto, classe) => {
    const elemento = document.createElement(tag);
    if (texto !== undefined) elemento.textContent = texto;
    if (classe) elemento.className = classe;
    return elemento;
  };

  const preencherSelect = (id, valores, rotulo = (valor) => valor) => {
    const select = $(id);
    select.replaceChildren(...valores.map((valor, indice) => {
      const option = criar("option", rotulo(valor));
      option.value = String(indice);
      return option;
    }));
  };

  const preencherChecks = (id, valores, prefixo) => {
    const area = $(id);
    valores.forEach((nome, indice) => {
      const label = criar("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = nome;
      input.id = `${prefixo}-${indice}`;
      label.append(input, document.createTextNode(nome));
      area.append(label);
    });
  };

  const marcados = (id) => Array.from(
    $(id).querySelectorAll("input:checked"),
    (input) => input.value,
  );

  preencherChecks("selecionar-recheios", d.recheios, "recheio");
  preencherChecks(
    "selecionar-adicionais",
    [...d.adicionaisInclusos, ...d.adicionaisCobrados],
    "adicional",
  );
  preencherChecks("selecionar-opcionais", d.salgadoOpcionais, "opcional");

  preencherSelect("cobertura-doce", [
    ...d.coberturasInclusas,
    ...d.coberturasCobradas,
  ]);
  preencherSelect("cobertura-salgado", d.salgadoCoberturas);
  preencherSelect(
    "tamanho-salgado",
    d.salgado,
    (bolo) => `${bolo.tamanho} — ${bolo.fatias} fatias`,
  );

  const atualizarTamanhos = () => {
    const formato = $("formato").value;
    preencherSelect(
      "tamanho-doce",
      d.doce[formato],
      (bolo) => `${bolo.tamanho} — ${bolo.fatias} fatias`,
    );
  };

  const montar = () => {
    const tipo = $("tipo").value;
    const quantidade = Number($("quantidade").value);

    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 99) {
      return null;
    }

    const observacoes = $("observacoes").value.trim();

    if (tipo === "salgado") {
      const base = d.salgado[Number($("tamanho-salgado").value)];
      const cobertura = d.salgadoCoberturas[Number($("cobertura-salgado").value)];
      const opcionais = marcados("selecionar-opcionais");

      return {
        descricao: `Bolo salgado de frango • ${base.tamanho} • ${base.fatias} fatias`,
        detalhes: [
          `Cobertura: ${cobertura}`,
          ...(opcionais.length ? [`Opcionais: ${opcionais.join(", ")}`] : []),
          ...(observacoes ? [`Obs.: ${observacoes}`] : []),
        ],
        quantidade,
        unitario: base.preco,
        consulta: false,
      };
    }

    const formato = $("formato").value;
    const massa = $("massa").value;
    const base = d.doce[formato][Number($("tamanho-doce").value)];
    const recheios = marcados("selecionar-recheios");
    const adicionais = marcados("selecionar-adicionais");
    const cobertura = [...d.coberturasInclusas, ...d.coberturasCobradas][
      Number($("cobertura-doce").value)
    ];
    const comTopper = $("topper").checked;
    const semLactose = $("sem-lactose").checked;

    const adicionaisCobrados = adicionais.filter((valor) => {
      const chocolateIncluso = valor.startsWith("Pedaços de chocolate") && base.fatias <= 20;
      return d.adicionaisCobrados.includes(valor) && !chocolateIncluso;
    });

    const coberturaCobrada = d.coberturasCobradas.includes(cobertura);
    const consulta = coberturaCobrada || adicionaisCobrados.length > 0;
    const precoBase = base[massa] * (semLactose ? 1 + d.adicionalSemLactose : 1);
    const precoUnitario = precoBase + (comTopper ? d.topper : 0);

    return {
      descricao: `Bolo doce ${formato} • ${base.tamanho} • ${base.fatias} fatias • massa ${massa}`,
      detalhes: [
        `Recheios: ${recheios.length ? recheios.join(", ") : "a combinar"}`,
        `Cobertura: ${cobertura}${coberturaCobrada ? " (sob consulta)" : ""}`,
        ...(adicionais.length ? [
          `Adicionais: ${adicionais.join(", ")}${adicionaisCobrados.length ? " (há valores sob consulta)" : ""}`,
        ] : []),
        ...(semLactose ? ["Sem lactose (+35%)"] : []),
        ...(comTopper ? ["Topper / papel de arroz (+ R$ 10,00)"] : []),
        ...(observacoes ? [`Obs.: ${observacoes}`] : []),
      ],
      quantidade,
      unitario: precoUnitario,
      consulta,
    };
  };

  const atualizarResumo = () => {
    const item = montar();
    if (!item) {
      $("resumo-descricao").textContent = "Informe uma quantidade de 1 a 99.";
      $("resumo-valor").textContent = "—";
      $("resumo-consulta").hidden = true;
      return;
    }

    $("resumo-descricao").textContent = `${item.descricao} • ${item.quantidade} unidade(s)`;
    $("resumo-valor").textContent = dinheiro(item.unitario * item.quantidade);
    $("resumo-consulta").hidden = !item.consulta;
  };

  const carrinho = [];

  const renderizarCarrinho = () => {
    const area = $("itens-carrinho");
    area.replaceChildren();

    if (!carrinho.length) {
      area.append(criar("p", "Nenhum bolo adicionado ainda.", "carrinho-vazio"));
    }

    carrinho.forEach((item, indice) => {
      const artigo = criar("article", undefined, "item-carrinho");
      artigo.append(criar("h4", `${item.quantidade}× ${item.descricao}`));
      item.detalhes.forEach((detalhe) => artigo.append(criar("p", detalhe)));

      if (item.consulta) {
        artigo.append(criar("p", "Há opções com valores sob consulta."));
      }

      const rodape = criar("div", undefined, "rodape-item");
      rodape.append(criar("strong", dinheiro(item.unitario * item.quantidade)));

      const botao = criar("button", "Remover", "botao-texto");
      botao.type = "button";
      botao.addEventListener("click", () => {
        carrinho.splice(indice, 1);
        renderizarCarrinho();
      });

      rodape.append(botao);
      artigo.append(rodape);
      area.append(artigo);
    });

    const total = carrinho.reduce(
      (acumulador, item) => acumulador + item.unitario * item.quantidade,
      0,
    );

    $("total-carrinho").textContent = dinheiro(total);
    $("carrinho-consulta").hidden = !carrinho.some((item) => item.consulta);
  };

  const atualizarTipo = () => {
    const doce = $("tipo").value === "doce";
    $("campos-doce").hidden = !doce;
    $("campos-salgado").hidden = doce;
    $("opcoes-doces").hidden = !doce;
    $("opcoes-salgadas").hidden = doce;
    atualizarResumo();
  };

  $("formato").addEventListener("change", () => {
    atualizarTamanhos();
    atualizarResumo();
  });

  $("tipo").addEventListener("change", atualizarTipo);
  $("form-pedido").addEventListener("input", atualizarResumo);
  $("form-pedido").addEventListener("change", atualizarResumo);

  $("form-pedido").addEventListener("submit", (event) => {
    event.preventDefault();
    const item = montar();

    if (!item) {
      $("erro-pedido").textContent = "Informe uma quantidade válida de 1 a 99.";
      return;
    }

    carrinho.push(item);
    renderizarCarrinho();
    $("erro-pedido").textContent = "Bolo adicionado ao carrinho!";
  });

  $("limpar-carrinho").addEventListener("click", () => {
    carrinho.length = 0;
    renderizarCarrinho();
  });

  atualizarTamanhos();
  atualizarTipo();
  renderizarCarrinho();
})();