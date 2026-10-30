const form = document.querySelector("#form-contato");
if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const nome = document.querySelector("#nome").value.trim();
    const telefone = document.querySelector("#telefone").value.trim();
    const email = document.querySelector("#email").value.trim();
    const mensagem = document.querySelector("#mensagem").value.trim();
    const texto = `Contato - Confeitaria Cristiane Fernandes\nNome: ${nome}\nTelefone: ${telefone}\nE-mail: ${email}\n\nMensagem:\n${mensagem}`;
    const status = document.querySelector("#form-status");
    try {
      await navigator.clipboard.writeText(texto);
      status.textContent =
        "Mensagem copiada! Agora você pode colá-la no canal de contato da confeitaria.";
    } catch (error) {
      status.textContent =
        "Não foi possível copiar automaticamente. Selecione e copie sua mensagem manualmente.";
    }
  });
}

// < ------------------------------------- Funcao de Filtrar ----------------------------------- >

const produtos = [
  {
    id: 1,
    nome: "Bolo Doce",
    categoria: "Bolos",
    preco: 65.0,
    descricao: "Bolo artesanal com brigadeiro.",
    imagem: "imagens/bolo.jpg",
  },

  {
    id: 2,
    nome: "Mousse",
    categoria: "Mousse",
    preco: 8.0,
    descricao: "Cupcake com cobertura especial.",
    imagem: "imagens/cupcake.jpg",
  },

  {
    id: 3,
    nome: "Bolo Salgado",
    categoria: "Bolos Salgados",
    preco: 12.0,
    descricao: "Experimente nosso delicioso b.",
    imagem: "imagens/brownie.jpg",
  },
];

function mostrarProdutos(lista) {
  const area = document.getElementById("produtos");
  area.innerHTML = lista
    .map(
      (produto) => `

    <div class="produto">
      <img src="${produto.imagem}">
      <h3>${produto.nome}</h3>
      <p>${produto.descricao}</p>
      <strong>
        R$ ${produto.preco.toFixed(2)}
      </strong>
      <button onclick="adicionarCarrinho(${produto.id})">
        Encomendar
      </button>
    </div>
  `,
    )
    .join("");
}

function filtrarProdutos(categoria) {
  const resultado =
    categoria === "Todos"
      ? produtos
      : produtos.filter((produto) => produto.categoria === categoria);

  mostrarProdutos(resultado);
}
// < ------------------ Funcao de filtrar ----------------------------- >

// < --------------------------------- Funcao de Whats // Funcao de copiar --------------------------- >

const botaoCopiar = document.getElementById("CopiarMensagem");
if (botaoCopiar) {
  botaoCopiar.addEventListener("click", () => {
    const form = document.getElementById("form-contato");
    if (!form.reportValidity()) return;

    const texto =
      `Nome: ${nome.value}\n` +
      `Telefone: ${telefone.value}\n` +
      `E-mail: ${email.value}\n` +
      `Mensagem: ${mensagem.value}`;

    navigator.clipboard.writeText(texto).then(() => {
      document.getElementById("form-status").textContent =
        'Mensagem copiada! Agora clique em "Enviar pelo WhatsApp" e cole. ';
    });
  });
}
// < ------------------------------------------ Funcao de Whats // Funcao de copiar --------------------------- >

// < ------------------------------- Funcao do carrossel ------------------------ >

var imagens = [
  "carrossel/slide-01.jpg",
  "carrossel/slide-02.jpg",
  "carrossel/slide-03.jpg",
  "carrossel/slide-04.jpg",
  "carrossel/slide-05.jpg",
  "carrossel/slide-06.jpg",
  "carrossel/slide-07.jpg",
  "carrossel/slide-08.jpg",
];

var atual = 0;

function mostrar() {
  document.getElementById("imagem").src = imagens[atual];
}

function avancar() {
  atual++;

  if (atual >= imagens.length) {
    atual = 0;
  }
  mostrar();
}

function voltar() {
  atual--;

  if (atual < 0) {
    atual = imagens.length - 1;
  }
  mostrar();
}

setInterval(avancar, 3000);

// <  ------------------------------- Funcao do carrossel ------------------------ >



// < ----------------------------- Funçao modal Pagina de inicio -------------------------- > 

function abrirModal(idModal) {
    const modal = document.getElementById(idModal);
    if (modal) {
        modal.style.display = "block";
    }
}

function fecharModal(idModal) {
    const modal = document.getElementById(idModal);
    if (modal) {
        modal.style.display = "none";
    }
}

// < ----------------------------- Funçao modal Pagina de inicio -------------------------- > 