const mysql = require("mysql2/promise");

const DB_SSL = process.env.DB_SSL === "true";

if (DB_SSL && !process.env.DB_CA) {
    throw new Error("DB_CA não foi definida no arquivo .env.");
}

const db = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "defaultdb",
    ssl: DB_SSL
        ? {
            ca: process.env.DB_CA.replace(/\\n/g, "\n"),
            rejectUnauthorized: true
        }
        : undefined,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
    connectTimeout: 15000,
    decimalNumbers: true
});

async function consultar(sql, valores = []) {
    const [dados] = await db.execute(sql, valores);
    return dados;
}

async function listarProdutos(apenasAtivos = false) {
    const sql = apenasAtivos
        ? "SELECT id, nome, categoria, descricao, preco, imagem FROM produtos WHERE ativo = 1 ORDER BY nome"
        : "SELECT id, nome, categoria, descricao, preco, imagem, ativo FROM produtos ORDER BY nome";

    return consultar(sql);
}

async function buscarProduto(id) {
    const dados = await consultar(
        "SELECT * FROM produtos WHERE id = ?",
        [id]
    );
    return dados[0];
}

async function cadastrarProduto(produto) {
    const resultado = await consultar(
        "INSERT INTO produtos (nome, categoria, descricao, preco, imagem, ativo) VALUES (?, ?, ?, ?, ?, ?)",
        [produto.nome, produto.categoria, produto.descricao, produto.preco, produto.imagem, produto.ativo ? 1 : 0]
    );
    return resultado.insertId;
}

async function atualizarProduto(id, produto) {
    const resultado = await consultar(
        "UPDATE produtos SET nome = ?, categoria = ?, descricao = ?, preco = ?, imagem = ?, ativo = ?, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?",
        [produto.nome, produto.categoria, produto.descricao, produto.preco, produto.imagem, produto.ativo ? 1 : 0, id]
    );
    return resultado.affectedRows;
}

async function excluirProduto(id) {
    const resultado = await consultar(
        "DELETE FROM produtos WHERE id = ?",
        [id]
    );
    return resultado.affectedRows;
}

async function buscarAdminEmail(email) {
    const dados = await consultar(
        "SELECT id, nome, email, senha_hash FROM admins WHERE LOWER(email) = LOWER(?) AND ativo = 1 LIMIT 1",
        [email]
    );
    return dados[0];
}

async function buscarAdminId(id) {
    const dados = await consultar(
        "SELECT id, nome, email, ativo FROM admins WHERE id = ?",
        [id]
    );
    return dados[0];
}

async function testarConexao() {
    await consultar("SELECT 1");
    return true;
}

module.exports = {
    db,
    consultar,
    listarProdutos,
    buscarProduto,
    cadastrarProduto,
    atualizarProduto,
    excluirProduto,
    buscarAdminEmail,
    buscarAdminId,
    testarConexao
};
