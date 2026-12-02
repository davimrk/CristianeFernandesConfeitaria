const express = require("express");
const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const path = require("path");

const app = express();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined
});

if (!process.env.DATABASE_URL || !process.env.SESSION_SECRET) {
  throw new Error("Configure DATABASE_URL e SESSION_SECRET.");
}

app.set("trust proxy", 1);
app.use(express.json());
app.use(session({
  store: new PgSession({ pool, tableName: "sessoes", createTableIfMissing: true }),
  name: "confeitaria.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 8 * 60 * 60 * 1000
  }
}));

function exigirAdmin(req, res, next) {
  if (req.session.admin) return next();
  if (req.path.startsWith("/api/")) {
    return res.status(401).json({ mensagem: "Faça login como administrador." });
  }
  res.redirect("/admin-login.html");
}

function validarProduto(dados) {
  const nome = typeof dados.nome === "string" ? dados.nome.trim() : "";
  const categoria = typeof dados.categoria === "string" ? dados.categoria.trim() : "";
  const descricao = typeof dados.descricao === "string" ? dados.descricao.trim() : "";
  const imagem = typeof dados.imagem === "string" ? dados.imagem.trim() : "";
  const preco = Number(dados.preco);
  const imagemValida = !imagem || /^(https?:\/\/|\/)/i.test(imagem);

  if (!nome || !categoria || !Number.isFinite(preco) || preco < 0 || !imagemValida) {
    return null;
  }

  return { nome, categoria, descricao, imagem, preco, ativo: dados.ativo !== false };
}

app.get("/api/status", (req, res) => res.json({ online: true }));

app.post("/api/admin/login", async (req, res) => {
  try {
    const { email, senha } = req.body || {};
    if (typeof email !== "string" || typeof senha !== "string" || !email.trim() || !senha) {
      return res.status(400).json({ mensagem: "Informe e-mail e senha." });
    }

    const resultado = await pool.query(
      "SELECT id, nome, email, senha_hash FROM admins WHERE lower(email) = lower($1) AND ativo = TRUE",
      [email.trim()]
    );
    const admin = resultado.rows[0];

    if (!admin || !(await bcrypt.compare(senha, admin.senha_hash))) {
      return res.status(401).json({ mensagem: "E-mail ou senha inválidos." });
    }

    req.session.regenerate((erro) => {
      if (erro) return res.status(500).json({ mensagem: "Não foi possível iniciar a sessão." });
      req.session.admin = { id: admin.id, nome: admin.nome, email: admin.email };
      req.session.save((erroSalvar) => {
        if (erroSalvar) return res.status(500).json({ mensagem: "Não foi possível salvar a sessão." });
        res.json({ admin: req.session.admin });
      });
    });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ mensagem: "Erro ao realizar login." });
  }
});

app.post("/api/admin/logout", (req, res) => {
  req.session.destroy((erro) => {
    if (erro) return res.status(500).json({ mensagem: "Não foi possível sair." });
    res.clearCookie("confeitaria.sid");
    res.json({ mensagem: "Sessão encerrada." });
  });
});

app.get("/api/admin/me", exigirAdmin, (req, res) => {
  res.json({ admin: req.session.admin });
});

app.get("/api/produtos", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT id, nome, categoria, descricao, preco, imagem FROM produtos WHERE ativo = TRUE ORDER BY nome"
    );
    res.json(rows);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ mensagem: "Não foi possível carregar os produtos." });
  }
});

app.get("/api/admin/produtos", exigirAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT id, nome, categoria, descricao, preco, imagem, ativo FROM produtos ORDER BY nome"
    );
    res.json(rows);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ mensagem: "Não foi possível carregar os produtos." });
  }
});

app.post("/api/produtos", exigirAdmin, async (req, res) => {
  const produto = validarProduto(req.body || {});
  if (!produto) return res.status(400).json({ mensagem: "Confira os dados do produto." });

  try {
    const { rows } = await pool.query(
      "INSERT INTO produtos (nome, categoria, descricao, preco, imagem, ativo) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *",
      [produto.nome, produto.categoria, produto.descricao, produto.preco, produto.imagem, produto.ativo]
    );
    res.status(201).json(rows[0]);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ mensagem: "Não foi possível cadastrar o produto." });
  }
});

app.put("/api/produtos/:id", exigirAdmin, async (req, res) => {
  const produto = validarProduto(req.body || {});
  if (!produto) return res.status(400).json({ mensagem: "Confira os dados do produto." });

  try {
    const { rows } = await pool.query(
      "UPDATE produtos SET nome = $1, categoria = $2, descricao = $3, preco = $4, imagem = $5, ativo = $6, atualizado_em = NOW() WHERE id = $7 RETURNING *",
      [produto.nome, produto.categoria, produto.descricao, produto.preco, produto.imagem, produto.ativo, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ mensagem: "Produto não encontrado." });
    res.json(rows[0]);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ mensagem: "Não foi possível atualizar o produto." });
  }
});

app.delete("/api/produtos/:id", exigirAdmin, async (req, res) => {
  try {
    const resultado = await pool.query("DELETE FROM produtos WHERE id = $1", [req.params.id]);
    if (!resultado.rowCount) return res.status(404).json({ mensagem: "Produto não encontrado." });
    res.json({ mensagem: "Produto excluído." });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ mensagem: "Não foi possível excluir o produto." });
  }
});

app.get("/admin-assets/:arquivo", exigirAdmin, (req, res) => {
  if (!["admin.css", "admin.js"].includes(req.params.arquivo)) return res.sendStatus(404);
  res.sendFile(path.join(__dirname, "private", req.params.arquivo));
});

app.get("/painel-admin", exigirAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, "private", "painelAdmin.html"));
});

app.use("/public", express.static(path.join(__dirname, "public")));
app.use("/imagens", express.static(path.join(__dirname, "imagens")));
app.use("/carrossel", express.static(path.join(__dirname, "carrossel")));
app.use(express.static(path.join(__dirname, "public")));

if (require.main === module) {
  app.listen(process.env.PORT || 3000, () => console.log("Confeitaria online."));
}

module.exports = app;
