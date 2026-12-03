require("dotenv").config();

const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const path = require("path");

const {
  consultar,
  listarProdutos,
  buscarProduto,
  cadastrarProduto,
  atualizarProduto,
  excluirProduto,
  buscarAdminEmail,
  buscarAdminId,
  testarConexao,
} = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const production = process.env.NODE_ENV === "production";

if (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_PASSWORD) {
  throw new Error("Configure DB_HOST, DB_USER e DB_PASSWORD no arquivo .env.");
}
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET não foi definida no arquivo .env.");
}

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

async function exigirAdmin(req, res, next) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");

  try {
    const token = req.cookies?.token;

    if (!token) {
      if (req.path === "/painel-admin") {
        return res.redirect("/admin-login.html");
      }
      return res.status(401).json({ mensagem: "Faça login para continuar." });
    }

    const sessao = jwt.verify(token, JWT_SECRET);
    const admin = await buscarAdminId(sessao.id);

    if (!admin || !admin.ativo) {
      res.clearCookie("token", {
        httpOnly: true,
        secure: production,
        sameSite: "lax",
        path: "/",
      });

      if (req.path === "/painel-admin") {
        return res.redirect("/admin-login.html");
      }
      return res.status(401).json({
        mensagem: "Acesso administrativo não autorizado. Faça login novamente.",
      });
    }

    req.admin = { id: admin.id, nome: admin.nome, email: admin.email };
    next();
  } catch {
    res.clearCookie("token", {
      httpOnly: true,
      secure: production,
      sameSite: "lax",
      path: "/",
    });

    if (req.path === "/painel-admin") {
      return res.redirect("/admin-login.html");
    }
    return res.status(401).json({ mensagem: "Sessão inválida ou expirada." });
  }
}

function validarProduto(dados = {}) {
  const nome = typeof dados.nome === "string" ? dados.nome.trim() : "";
  const categoria =
    typeof dados.categoria === "string" ? dados.categoria.trim() : "";
  const descricao =
    typeof dados.descricao === "string" ? dados.descricao.trim() : "";
  const imagem = typeof dados.imagem === "string" ? dados.imagem.trim() : "";
  const preco = Number(dados.preco);

  if (!nome || !categoria || !Number.isFinite(preco) || preco < 0) {
    return null;
  }

  if (imagem && !/^(https?:\/\/|\/)/i.test(imagem)) {
    return null;
  }

  return {
    nome,
    categoria,
    descricao,
    imagem,
    preco,
    ativo: dados.ativo !== false,
  };
}

app.get("/api/status", async (req, res) => {
  try {
    await testarConexao();
    res.json({ online: true, banco: "conectado" });
  } catch (erro) {
    console.error("MySQL:", erro.message);
    res.status(503).json({
      online: true,
      banco: "erro",
      mensagem: erro.message,
    });
  }
});

app.post("/api/admin/login", async (req, res) => {
  try {
    const email =
      typeof req.body?.email === "string" ? req.body.email.trim() : "";
    const senha = typeof req.body?.senha === "string" ? req.body.senha : "";

    if (!email || !senha) {
      return res.status(400).json({ mensagem: "Informe e-mail e senha." });
    }

    const admin = await buscarAdminEmail(email);

    if (!admin || !(await bcrypt.compare(senha, admin.senha_hash))) {
      return res.status(401).json({ mensagem: "E-mail ou senha inválidos." });
    }

    const token = jwt.sign({ id: admin.id }, JWT_SECRET, { expiresIn: "8h" });

    res.cookie("token", token, {
      httpOnly: true,
      secure: production,
      sameSite: "lax",
      maxAge: 8 * 60 * 60 * 1000,
      path: "/",
    });

    res.json({
      admin: {
        id: admin.id,
        nome: admin.nome,
        email: admin.email,
      },
    });
  } catch (erro) {
    console.error("Erro no login:", erro.message);
    res.status(503).json({
      mensagem:
        "Não foi possível acessar o banco de dados. Confira a conexão com o MySQL.",
    });
  }
});

app.post("/api/admin/logout", (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    path: "/",
  });

  res.json({ sucesso: true });
});

app.get("/api/admin/me", exigirAdmin, async (req, res) => {
  try {
    const admin = await buscarAdminId(req.admin.id);

    if (!admin || !admin.ativo) {
      return res.status(401).json({
        mensagem: "Administrador não encontrado ou inativo.",
      });
    }

    res.json({
      admin: {
        id: admin.id,
        nome: admin.nome,
        email: admin.email,
      },
    });
  } catch (erro) {
    console.error("Verificação do administrador:", erro.message);
    res.status(503).json({
      mensagem: "Não foi possível consultar o administrador.",
    });
  }
});

app.get("/api/produtos", async (req, res) => {
  try {
    res.json(await listarProdutos(true));
  } catch (erro) {
    console.error("Catálogo:", erro.message);
    res.status(503).json({
      mensagem: "Não foi possível carregar os produtos.",
    });
  }
});

app.get("/api/admin/produtos", exigirAdmin, async (req, res) => {
  try {
    res.json(await listarProdutos(false));
  } catch (erro) {
    console.error("Lista administrativa:", erro.message);
    res.status(503).json({
      mensagem: "Não foi possível carregar os produtos.",
    });
  }
});

app.post("/api/produtos", exigirAdmin, async (req, res) => {
  const produto = validarProduto(req.body);

  if (!produto) {
    return res.status(400).json({
      mensagem: "Confira nome, categoria e preço.",
    });
  }

  try {
    const id = await cadastrarProduto(produto);
    res.status(201).json(await buscarProduto(id));
  } catch (erro) {
    console.error("Cadastro de produto:", erro.message);
    res.status(503).json({
      mensagem: "Não foi possível salvar o produto no banco.",
    });
  }
});

app.put("/api/produtos/:id", exigirAdmin, async (req, res) => {
  const produto = validarProduto(req.body);

  if (!produto) {
    return res.status(400).json({
      mensagem: "Confira nome, categoria e preço.",
    });
  }

  try {
    const alterados = await atualizarProduto(req.params.id, produto);

    if (!alterados) {
      return res.status(404).json({ mensagem: "Produto não encontrado." });
    }

    res.json(await buscarProduto(req.params.id));
  } catch (erro) {
    console.error("Edição de produto:", erro.message);
    res.status(503).json({
      mensagem: "Não foi possível atualizar o produto.",
    });
  }
});

app.delete("/api/produtos/:id", exigirAdmin, async (req, res) => {
  try {
    const excluidos = await excluirProduto(req.params.id);

    if (!excluidos) {
      return res.status(404).json({ mensagem: "Produto não encontrado." });
    }

    res.json({ sucesso: true });
  } catch (erro) {
    console.error("Exclusão de produto:", erro.message);
    res.status(503).json({
      mensagem: "Não foi possível excluir o produto.",
    });
  }
});

app.get("/admin-assets/:arquivo", exigirAdmin, (req, res) => {
  if (!["admin.css", "admin.js"].includes(req.params.arquivo)) {
    return res.sendStatus(404);
  }

  res.sendFile(path.join(__dirname, "private", req.params.arquivo));
});

app.get("/painel-admin", exigirAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, "private", "painelAdmin.html"));
});

app.use("/public", express.static(path.join(__dirname, "public")));
app.use("/imagens", express.static(path.join(__dirname, "imagens")));
app.use("/carrossel", express.static(path.join(__dirname, "carrossel")));
app.use(express.static(path.join(__dirname, "public")));

async function inicializarBanco() {
  console.log(".22")
  await consultar(`
        CREATE TABLE IF NOT EXISTS admins (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(120) NOT NULL,
            email VARCHAR(180) NOT NULL UNIQUE,
            senha_hash VARCHAR(255) NOT NULL,
            ativo TINYINT(1) NOT NULL DEFAULT 1,
            criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) 
    `);
    console.log("...")

  await consultar(`
        CREATE TABLE IF NOT EXISTS produtos (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(160) NOT NULL,
            categoria VARCHAR(100) NOT NULL,
            descricao TEXT,
            preco DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
            imagem TEXT,
            ativo TINYINT(1) NOT NULL DEFAULT 1,
            criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `);
    console.log("111")

  const nome = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim();
  const senha = process.env.ADMIN_PASSWORD;

  if (!nome || !email || !senha) {
    console.warn(
      "Tabelas criadas. Configure ADMIN_NAME, ADMIN_EMAIL e ADMIN_PASSWORD no .env para cadastrar o primeiro administrador.",
    );
    return;
  }

  const existentes = await consultar(
    "SELECT id FROM admins WHERE LOWER(email) = LOWER(?) LIMIT 1",
    [email],
  );

  if (existentes.length) {
    console.log(
      "Administrador inicial já cadastrado; nenhum dado foi alterado.",
    );
    return;
  }

  const senhaHash = await bcrypt.hash(senha, 10);

  await consultar(
    "INSERT INTO admins (nome, email, senha_hash, ativo) VALUES (?, ?, ?, 1)",
    [nome, email, senhaHash],
  );

  console.log("Administrador inicial cadastrado com sucesso.");
}

if (require.main === module) {
  async function iniciarServidor() {
    try {
      console.log("Conectando ao MySQL...");

      await inicializarBanco();
      console.log("Banco inciasdasd")
      await testarConexao();

      console.log("MySQL conectado.");

      app.listen(PORT, "0.0.0.0", () => {
        console.log(`Servidor iniciado na porta ${PORT}.`);
      });

    } catch (erro) {
      console.error("Não foi possível iniciar o servidor:", erro);
      process.exit(1);
    }
  }

  iniciarServidor();
}

module.exports = app;