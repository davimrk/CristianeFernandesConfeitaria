"use strict";

const formLogin = document.getElementById("form-login");

formLogin.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  const mensagem = document.getElementById("mensagem");
  const botao = formLogin.querySelector("button");
  const email = document.getElementById("email").value.trim();
  const senha = document.getElementById("senha").value;

  mensagem.textContent = "Verificando acesso...";
  botao.disabled = true;

  try {
    const resposta = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha }),
      signal: AbortSignal.timeout(15000)
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new Error(dados.mensagem || "Não foi possível entrar.");
    }

    location.href = "/painel-admin";
  } catch (erro) {
    mensagem.textContent = erro.name === "TimeoutError"
      ? "O servidor demorou para responder. Verifique a conexão com o banco de dados."
      : erro.message;
  } finally {
    botao.disabled = false;
  }
});
