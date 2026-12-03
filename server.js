require("dotenv").config();

const express = require("express");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DB_HOST = process.env.DB_HOST;
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_NAME = process.env.DB_NAME || "defaultdb";
const DB_USER = process.env.DB_USER;
const DB_PASSWORD = process.env.DB_PASSWORD;
const DB_SSL = process.env.DB_SSL !== "false";
const JWT_SECRET = process.env.JWT_SECRET;
const production = process.env.NODE_ENV === "production";

if (!DB_HOST || !DB_USER || !DB_PASSWORD) {
  throw new Error("Configure DB_HOST, DB_USER e DB_PASSWORD no arquivo .env.");
}
if (!Number.isInteger(DB_PORT) || DB_PORT < 1 || DB_PORT > 65535) {
  throw new Error("DB_PORT inválida no arquivo .env.");
}
if (!JWT_SECRET) throw new Error("JWT_SECRET não foi definida no arquivo .env.");

const pool = mysql.createPool({
  host: DB_HOST,
  port: DB_PORT,
  database: DB_NAME,
  user: DB_USER,
  password: DB_PASSWORD,
  ssl: DB_SSL ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
  connectTimeout: 15000,
  decimalNumbers: true
});

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

function exigirAdmin(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ mensagem: "Faça login para continuar." });
    req.admin = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ mensagem: "Sessão inválida ou expirada." });
  }
}

function validarProduto(dados = {}) {
  const nome = typeof dados.nome === "string" ? dados.nome.trim() : "";
  const categoria = typeof dados.categoria === "string" ? dados.categoria.trim() : "";
  const descricao = typeof dados.descricao === "string" ? dados.descricao.trim() : "";
  const imagem = typeof dados.imagem === "string" ? dados.imagem.trim() : "";
  const preco = Number(dados.preco);

  if (!nome || !categoria || !Number.isFinite(preco) || preco < 0) return null;
  if (imagem && !/^(https?:\/\/|\/)/i.test(imagem)) return null;

  return { nome, categoria, descricao, imagem, preco, ativo: dados.ativo !== false };
}

app.get("/api/status", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ online: true, banco: "conectado" });
  } catch (erro) {
    console.error("MySQL:", erro.message);
    res.status(503).json({ online: true, banco: "erro", mensagem: erro.message });
  }
});

app.post("/api/admin/login", async (req, res) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
    const senha = typeof req.body?.senha === "string" ? req.body.senha : "";
    if (!email || !senha) return res.status(400).json({ mensagem: "Informe e-mail e senha." });

    const [admins] = await pool.execute(
      "SELECT id, nome, email, senha_hash FROM admins WHERE LOWER(email) = LOWER(?) AND ativo = 1 LIMIT 1",
      [email]
    );
    const admin = admins[0];

    if (!admin || !(await bcrypt.compare(senha, admin.senha_hash))) {
      return res.status(401).json({ mensagem: "E-mail ou senha inválidos." });
    }

    const token = jwt.sign({ id: admin.id }, JWT_SECRET, { expiresIn: "8h" });
    res.cookie("token", token, {
      httpOnly: true,
      secure: production,
      sameSite: "lax",
      maxAge: 8 * 60 * 60 * 1000,
      path: "/"
    });

    res.json({ admin: { id: admin.id, nome: admin.nome, email: admin.email } });
  } catch (erro) {
    console.error("Erro no login:", erro.message);
    res.status(503).json({ mensagem: "Não foi possível acessar o banco de dados. Confira a conexão com o MySQL." });
  }
});

app.post("/api/admin/logout", (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    path: "/"
  });
  res.json({ sucesso: true });
});

app.get("/api/admin/me", exigirAdmin, async (req, res) => {
  try {
    const [admins] = await pool.execute(
      "SELECT id, nome, email FROM admins WHERE id = ? AND ativo = 1",
      [req.admin.id]
    );
    if (!admins.length) return res.status(401).json({ mensagem: "Administrador não encontrado ou inativo." });
    res.json({ admin: admins[0] });
  } catch (erro) {
    console.error("Verificação do administrador:", erro.message);
    res.status(503).json({ mensagem: "Não foi possível consultar o administrador." });
  }
});

app.get("/api/produtos", async (req, res) => {
  try {
    const [produtos] = await pool.execute(
      "SELECT id, nome, categoria, descricao, preco, imagem FROM produtos WHERE ativo = 1 ORDER BY nome"
    );
    res.json(produtos);
  } catch (erro) {
    console.error("Catálogo:", erro.message);
    res.status(503).json({ mensagem: "Não foi possível carregar os produtos." });
  }
});

app.get("/api/admin/produtos", exigirAdmin, async (req, res) => {
  try {
    const [produtos] = await pool.execute(
      "SELECT id, nome, categoria, descricao, preco, imagem, ativo FROM produtos ORDER BY nome"
    );
    res.json(produtos);
  } catch (erro) {
    console.error("Lista administrativa:", erro.message);
    res.status(503).json({ mensagem: "Não foi possível carregar os produtos." });
  }
});

app.post("/api/produtos", exigirAdmin, async (req, res) => {
  const produto = validarProduto(req.body);
  if (!produto) return res.status(400).json({ mensagem: "Confira nome, categoria e preço." });

  try {
    const [resultado] = await pool.execute(
      "INSERT INTO produtos (nome, categoria, descricao, preco, imagem, ativo) VALUES (?, ?, ?, ?, ?, ?)",
      [produto.nome, produto.categoria, produto.descricao, produto.preco, produto.imagem, produto.ativo ? 1 : 0]
    );
    const [criados] = await pool.execute("SELECT * FROM produtos WHERE id = ?", [resultado.insertId]);
    res.status(201).json(criados[0]);
  } catch (erro) {
    console.error("Cadastro de produto:", erro.message);
    res.status(503).json({ mensagem: "Não foi possível salvar o produto no banco." });
  }
});

app.put("/api/produtos/:id", exigirAdmin, async (req, res) => {
  const produto = validarProduto(req.body);
  if (!produto) return res.status(400).json({ mensagem: "Confira nome, categoria e preço." });

  try {
    const [resultado] = await pool.execute(
      "UPDATE produtos SET nome = ?, categoria = ?, descricao = ?, preco = ?, imagem = ?, ativo = ?, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?",
      [produto.nome, produto.categoria, produto.descricao, produto.preco, produto.imagem, produto.ativo ? 1 : 0, req.params.id]
    );
    if (!resultado.affectedRows) return res.status(404).json({ mensagem: "Produto não encontrado." });
    const [atualizados] = await pool.execute("SELECT * FROM produtos WHERE id = ?", [req.params.id]);
    res.json(atualizados[0]);
  } catch (erro) {
    console.error("Edição de produto:", erro.message);
    res.status(503).json({ mensagem: "Não foi possível atualizar o produto." });
  }
});

app.delete("/api/produtos/:id", exigirAdmin, async (req, res) => {
  try {
    const [resultado] = await pool.execute("DELETE FROM produtos WHERE id = ?", [req.params.id]);
    if (!resultado.affectedRows) return res.status(404).json({ mensagem: "Produto não encontrado." });
    res.json({ sucesso: true });
  } catch (erro) {
    console.error("Exclusão de produto:", erro.message);
    res.status(503).json({ mensagem: "Não foi possível excluir o produto." });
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

async function inicializarBanco() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      nome VARCHAR(120) NOT NULL,
      email VARCHAR(180) NOT NULL UNIQUE,
      senha_hash VARCHAR(255) NOT NULL,
      ativo TINYINT(1) NOT NULL DEFAULT 1,
      criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const nome = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim();
  const senha = process.env.ADMIN_PASSWORD;

  if (!nome || !email || !senha) {
    console.warn("Tabelas criadas. Configure ADMIN_NAME, ADMIN_EMAIL e ADMIN_PASSWORD no .env para cadastrar o primeiro administrador.");
    return;
  }

  const [existentes] = await pool.execute(
    "SELECT id FROM admins WHERE LOWER(email) = LOWER(?) LIMIT 1",
    [email]
  );

  if (existentes.length) {
    console.log("Administrador inicial já cadastrado; nenhum dado foi alterado.");
    return;
  }

  const senhaHash = await bcrypt.hash(senha, 10);
  await pool.execute(
    "INSERT INTO admins (nome, email, senha_hash, ativo) VALUES (?, ?, ?, 1)",
    [nome, email, senhaHash]
  );
  console.log("Administrador inicial cadastrado com sucesso.");
}

if (require.main === module) {
  async function iniciarServidor() {
    try {
      await inicializarBanco();
      await pool.query("SELECT 1");
      console.log("MySQL conectado.");
      app.listen(PORT, "0.0.0.0", () => {
        console.log(`Servidor iniciado na porta ${PORT}.`);
      });
    } catch (erro) {
      console.error("Não foi possível iniciar o servidor:", erro.message);
      process.exit(1);
    }
  }

  iniciarServidor();
}

module.exports = app;
