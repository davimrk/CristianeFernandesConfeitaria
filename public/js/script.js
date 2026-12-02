"use strict";

const formContato = document.getElementById("form-contato");
const botaoCopiar = document.getElementById("CopiarMensagem");

if (formContato && botaoCopiar) {
  botaoCopiar.addEventListener("click", async () => {
    if (!formContato.reportValidity()) return;

    const ids = ["nome", "telefone", "email", "mensagem"];
    const valores = ids.map((id) => document.getElementById(id).value.trim());
    const texto = `Nome: ${valores[0]}\nTelefone: ${valores[1]}\nE-mail: ${valores[2]}\nMensagem: ${valores[3]}`;
    const status = document.getElementById("form-status");

    try {
      await navigator.clipboard.writeText(texto);
      status.textContent = "Mensagem copiada! Cole-a na conversa do WhatsApp.";
    } catch {
      status.textContent = "Não foi possível copiar. Selecione e copie a mensagem manualmente.";
    }
  });
}

const imagens = Array.from({ length: 8 }, (_, i) =>
  `carrossel/slide-${String(i + 1).padStart(2, "0")}.jpg`
);
let imagemAtual = 0;
const imagemCarrossel = document.getElementById("imagem");

function mostrarImagem() {
  if (imagemCarrossel) imagemCarrossel.src = imagens[imagemAtual];
}

window.avancar = () => {
  imagemAtual = (imagemAtual + 1) % imagens.length;
  mostrarImagem();
};

window.voltar = () => {
  imagemAtual = (imagemAtual - 1 + imagens.length) % imagens.length;
  mostrarImagem();
};

if (imagemCarrossel) setInterval(window.avancar, 3000);

window.abrirModal = (id) => {
  const modal = document.getElementById(id);
  if (modal) modal.style.display = "block";
};

window.fecharModal = (id) => {
  const modal = document.getElementById(id);
  if (modal) modal.style.display = "none";
};
