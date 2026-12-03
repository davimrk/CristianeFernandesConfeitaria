require("dotenv").config();

const express = require("express");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken"); //1
const cookieParser = require("cookie-parser");
const path = require("path");

const app = express();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true"
    ? { rejectUnauthorized: false }
    : undefined,
  connectionTimeoutMillis: 10000,
  query_timeout: 12000
});

app.use(express.json());
app.use(cookieParser());

function exigirAdmin(req, res, next) {
  try {
    req.admin = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ erro: "Não autorizado." });
  }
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

app.get("/api/status", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.json({ online: true, banco: "conectado" });
    } catch (erro) {
        console.error("Erro no banco:", erro);
        res.status(500).json({
            online: true,
            banco: "erro",
            mensagem: erro.message
        });
    }
});

app.get("/api/admin/login", (req, res) => res.redirect("/admin-login.html"));

app.post("/api/admin/login", async (req, res) => {
  try {
    const { email, senha } = req.body || {};

    if (!email?.trim() || !senha) {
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

    const token = jwt.sign(
      { id: admin.id },
      process.env.JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 8 * 60 * 60 * 1000
    });

    res.json({
      admin: {
        id: admin.id,
        nome: admin.nome,
        email: admin.email
      }
    });

  } catch (erro) {
    console.error(erro);
    res.status(500).json({ mensagem: "Erro ao realizar login." });
  }
});

app.post("/api/admin/logout", (req, res) => {
    res.clearCookie("token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
    });

    res.json({ sucesso: true });
});

app.get("/api/admin/me", exigirAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT id, nome, email FROM admins WHERE id = $1 AND ativo = TRUE",
      [req.admin.id]
    );
    if (!rows.length) return res.status(401).json({ mensagem: "Não autorizado." });
    res.json({ admin: rows[0] });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ mensagem: "Não foi possível verificar o acesso." });
  }
});

app.get("/api/produtos", exigirAdmin, async (req, res) => {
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
