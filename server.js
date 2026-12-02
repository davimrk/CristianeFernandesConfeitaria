const express = require("express");
const path = require("path");
const session = require("express-session");
const pg = require("pg");
const PgSession = require("connect-pg-simple")(session);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const publicDir = path.join(__dirname, "public");
const privateDir = path.join(__dirname, "private");

if (!process.env.SESSION_SECRET) {
  throw new Error("Defina SESSION_SECRET nas variáveis de ambiente.");
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined
});

app.set("trust proxy", 1);
app.use(express.json());
app.use(session({
  store: new PgSession({
    pool,
    tableName: "sessoes",
    createTableIfMissing: true
  }),
  name: "confeitaria.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 8
  }
}));

function exigirAdmin(req, res, next) {
  if (!req.session.admin) {
    if (req.path.startsWith("/api/")) {
      return res.status(401).json({ mensagem: "Acesso restrito. Faça login como administrador." });
    }
    return res.redirect("/admin-login.html");
  }
  next();
}

app.get("/api/status", (req, res) => {
  res.json({ online: true, mensagem: "Servidor da confeitaria funcionando!" });
});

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

    if (!resultado.rowCount) {
      return res.status(401).json({ mensagem: "E-mail ou senha inválidos." });
    }

    const bcrypt = require("bcryptjs");
    const admin = resultado.rows[0];
    const senhaValida = await bcrypt.compare(senha, admin.senha_hash);

    if (!senhaValida) {
      return res.status(401).json({ mensagem: "E-mail ou senha inválidos." });
    }

    req.session.regenerate((erro) => {
      if (erro) return res.status(500).json({ mensagem: "Não foi possível iniciar a sessão." });
      req.session.admin = { id: admin.id, nome: admin.nome, email: admin.email };
      req.session.save((erroSalvar) => {
        if (erroSalvar) return res.status(500).json({ mensagem: "Não foi possível salvar a sessão." });
        res.json({ mensagem: "Login realizado.", admin: req.session.admin });
      });
    });
  } catch (erro) {
    console.error("Erro no login administrativo:", erro);
    res.status(500).json({ mensagem: "Erro interno ao realizar login." });
  }
});

app.post("/api/admin/logout", (req, res) => {
  req.session.destroy((erro) => {
    if (erro) return res.status(500).json({ mensagem: "Não foi possível encerrar a sessão." });
    res.clearCookie("confeitaria.sid");
    res.json({ mensagem: "Sessão encerrada." });
  });
});

app.get("/api/admin/me", exigirAdmin, (req, res) => {
  res.json({ admin: req.session.admin });
});

app.get("/api/produtos", async (req, res) => {
  try {
    const resultado = await pool.query(
      "SELECT id, nome, categoria, preco, descricao FROM produtos WHERE ativo = TRUE ORDER BY nome"
    );
    res.json(resultado.rows);
  } catch (erro) {
    console.error("Erro ao listar produtos:", erro);
    res.status(500).json({ mensagem: "Não foi possível carregar os produtos." });
  }
});

app.post("/api/produtos", exigirAdmin, async (req, res) => {
  try {
    const { nome, categoria, preco } = req.body || {};
    const valor = Number(preco);

    if (typeof nome !== "string" || !nome.trim() ||
        typeof categoria !== "string" || !categoria.trim() ||
        !Number.isFinite(valor) || valor < 0) {
      return res.status(400).json({ mensagem: "Informe nome, categoria e preço válido." });
    }

    const resultado = await pool.query(
      "INSERT INTO produtos (nome, categoria, preco) VALUES ($1, $2, $3) RETURNING id, nome, categoria, preco",
      [nome.trim(), categoria.trim(), valor]
    );
    res.status(201).json(resultado.rows[0]);
  } catch (erro) {
    console.error("Erro ao cadastrar produto:", erro);
    res.status(500).json({ mensagem: "Não foi possível cadastrar o produto." });
  }
});

app.get("/admin-assets/admin.css", exigirAdmin, (req, res) => {
  res.sendFile(path.join(privateDir, "admin.css"));
});

app.get("/admin-assets/admin.js", exigirAdmin, (req, res) => {
  res.sendFile(path.join(privateDir, "admin.js"));
});

app.get("/painel-admin", exigirAdmin, (req, res) => {
  res.sendFile(path.join(privateDir, "painelAdmin.html"));
});

app.use("/public", express.static(publicDir));
app.use("/imagens", express.static(path.join(__dirname, "imagens")));
app.use("/carrossel", express.static(path.join(__dirname, "carrossel")));
app.use("/graficos", express.static(path.join(publicDir, "graficos")));
app.use(express.static(publicDir));

app.listen(PORT, () => {
  console.log(`Confeitaria aberta na porta ${PORT}`);
});

module.exports = app;
