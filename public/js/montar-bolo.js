"use strict";

const dados = window.CARDAPIO;
const $ = (id) => document.getElementById(id);
const moeda = (valor) => Number(valor).toLocaleString("pt-BR", {
  style: "currency",
  currency: "BRL"
});

function preencherSelect(id, itens, rotulo = (item) => item) {
  $(id).replaceChildren(...itens.map((item, indice) => {
    const opcao = document.createElement("option");
    opcao.value = indice;
    opcao.textContent = rotulo(item);
    return opcao;
  }));
}

function preencherChecks(id, itens, prefixo) {
  $(id).replaceChildren(...itens.map((item, indice) => {
    const label = document.createElement("label");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.id = `${prefixo}-${indice}`;
    check.value = item;
    label.append(check, document.createTextNode(item));
    return label;
  }));
}

function marcados(id) {
  return [...$(id).querySelectorAll("input:checked")].map((item) => item.value);
}

if (dados) {
  preencherChecks("selecionar-recheios", dados.recheios, "recheio");
  preencherChecks("selecionar-adicionais", [...dados.adicionaisInclusos, ...dados.adicionaisCobrados], "adicional");
  preencherChecks("selecionar-opcionais", dados.salgadoOpcionais, "opcional");
  preencherSelect("cobertura-doce", [...dados.coberturasInclusas, ...dados.coberturasCobradas]);
  preencherSelect("cobertura-salgado", dados.salgadoCoberturas);
  preencherSelect("tamanho-salgado", dados.salgado, (item) => `${item.tamanho} — ${item.fatias} fatias`);

  function atualizarTamanhos() {
    const formato = $("formato").value;
    preencherSelect("tamanho-doce", dados.doce[formato], (item) => `${item.tamanho} — ${item.fatias} fatias`);
  }

  function montarBolo() {
    const quantidade = Number($("quantidade").value);
    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 99) return null;

    const observacao = $("observacoes").value.trim();

    if ($("tipo").value === "salgado") {
      const base = dados.salgado[Number($("tamanho-salgado").value)];
      const cobertura = $("cobertura-salgado").value;
      const opcionais = marcados("selecionar-opcionais");

      return {
        descricao: `Bolo salgado de frango • ${base.tamanho} • ${base.fatias} fatias`,
        detalhes: [
          `Cobertura: ${cobertura}`,
          ...(opcionais.length ? [`Opcionais: ${opcionais.join(", ")}`] : []),
          ...(observacao ? [`Obs.: ${observacao}`] : [])
        ],
        quantidade,
        unitario: base.preco,
        consulta: false
      };
    }

    const formato = $("formato").value;
    const massa = $("massa").value;
    const base = dados.doce[formato][Number($("tamanho-doce").value)];
    const recheios = marcados("selecionar-recheios");
    const adicionais = marcados("selecionar-adicionais");
    const coberturas = [...dados.coberturasInclusas, ...dados.coberturasCobradas];
    const cobertura = coberturas[Number($("cobertura-doce").value)];
    const topper = $("topper").checked;
    const semLactose = $("sem-lactose").checked;

    const adicionaisSobConsulta = adicionais.filter((item) =>
      dados.adicionaisCobrados.includes(item) &&
      !(item.startsWith("Pedaços de chocolate") && base.fatias <= 20)
    );
    const coberturaSobConsulta = dados.coberturasCobradas.includes(cobertura);
    const precoBase = base[massa] * (semLactose ? 1 + dados.adicionalSemLactose : 1);

    return {
      descricao: `Bolo doce ${formato} • ${base.tamanho} • ${base.fatias} fatias • massa ${massa}`,
      detalhes: [
        `Recheios: ${recheios.length ? recheios.join(", ") : "a combinar"}`,
        `Cobertura: ${cobertura}${coberturaSobConsulta ? " (sob consulta)" : ""}`,
        ...(adicionais.length ? [`Adicionais: ${adicionais.join(", ")}${adicionaisSobConsulta.length ? " (sob consulta)" : ""}`] : []),
        ...(semLactose ? ["Sem lactose (+35%)"] : []),
        ...(topper ? ["Topper / papel de arroz (+ R$ 10,00)"] : []),
        ...(observacao ? [`Obs.: ${observacao}`] : [])
      ],
      quantidade,
      unitario: precoBase + (topper ? dados.topper : 0),
      consulta: coberturaSobConsulta || adicionaisSobConsulta.length > 0
    };
  }

  function atualizarResumo() {
    const item = montarBolo();
    $("resumo-descricao").textContent = item
      ? `${item.descricao} • ${item.quantidade} unidade(s)`
      : "Informe uma quantidade de 1 a 99.";
    $("resumo-valor").textContent = item ? moeda(item.unitario * item.quantidade) : "—";
    $("resumo-consulta").hidden = !item || !item.consulta;
  }

  const carrinho = [];

  function renderizarCarrinho() {
    const area = $("itens-carrinho");
    area.replaceChildren();

    if (!carrinho.length) {
      const vazio = document.createElement("p");
      vazio.className = "carrinho-vazio";
      vazio.textContent = "Nenhum bolo adicionado ainda.";
      area.append(vazio);
    }

    carrinho.forEach((item, indice) => {
      const artigo = document.createElement("article");
      artigo.className = "item-carrinho";

      const titulo = document.createElement("h4");
      titulo.textContent = `${item.quantidade}× ${item.descricao}`;
      artigo.append(titulo);

      item.detalhes.forEach((texto) => {
        const paragrafo = document.createElement("p");
        paragrafo.textContent = texto;
        artigo.append(paragrafo);
      });

      if (item.consulta) {
        const aviso = document.createElement("p");
        aviso.textContent = "Há opções com valores sob consulta.";
        artigo.append(aviso);
      }

      const rodape = document.createElement("div");
      rodape.className = "rodape-item";

      const valor = document.createElement("strong");
      valor.textContent = moeda(item.unitario * item.quantidade);

      const remover = document.createElement("button");
      remover.type = "button";
      remover.className = "botao-texto";
      remover.textContent = "Remover";
      remover.addEventListener("click", () => {
        carrinho.splice(indice, 1);
        renderizarCarrinho();
      });

      rodape.append(valor, remover);
      artigo.append(rodape);
      area.append(artigo);
    });

    $("total-carrinho").textContent = moeda(
      carrinho.reduce((total, item) => total + item.unitario * item.quantidade, 0)
    );
    $("carrinho-consulta").hidden = !carrinho.some((item) => item.consulta);
  }

  function atualizarTipo() {
    const doce = $("tipo").value === "doce";
    $("campos-doce").hidden = !doce;
    $("opcoes-doces").hidden = !doce;
    $("campos-salgado").hidden = doce;
    $("opcoes-salgadas").hidden = doce;
    atualizarResumo();
  }

  $("formato").addEventListener("change", () => {
    atualizarTamanhos();
    atualizarResumo();
  });
  $("tipo").addEventListener("change", atualizarTipo);
  $("form-pedido").addEventListener("input", atualizarResumo);
  $("form-pedido").addEventListener("change", atualizarResumo);

  $("form-pedido").addEventListener("submit", (evento) => {
    evento.preventDefault();
    const item = montarBolo();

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
}
